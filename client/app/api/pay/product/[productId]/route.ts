import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { createClient as createSupabaseClient } from '@/utils/supabase/server';

// x402 imports to verify and settle payments
import { exact } from 'x402/schemes';
import { useFacilitator } from 'x402/verify';
import { facilitator } from '@coinbase/x402';
import { processPriceToAtomicAmount, findMatchingPaymentRequirements } from 'x402/shared';
import type { PaymentPayload, PaymentRequirements, Price, Resource } from 'x402/types';
import { settleResponseHeader } from 'x402/types';

const X402_VERSION = 1;
const NETWORK = 'base';

const { verify, settle } = useFacilitator(facilitator);

function createExactPaymentRequirements(
  price: Price,
  network: any,
  resource: Resource,
  payTo: `0x${string}`,
  description = ''
): PaymentRequirements {
  const atomicAmountForAsset = processPriceToAtomicAmount(price, network);
  if ((atomicAmountForAsset as any)?.error) {
    throw new Error((atomicAmountForAsset as any).error);
  }

  const maxAmountRequiredAny = (atomicAmountForAsset as any).maxAmountRequired;
  const assetAny = (atomicAmountForAsset as any).asset;
  const maxAmountRequiredStr = String(maxAmountRequiredAny);

  // Add a small buffer to avoid client rounding issues
  let bufferedMaxStr = maxAmountRequiredStr;
  try {
    const base = BigInt(maxAmountRequiredStr);
    const buffered = (base * BigInt(105) + BigInt(99)) / BigInt(100); // ceil(1.05x)
    bufferedMaxStr = buffered.toString();
  } catch {}

  return {
    scheme: 'exact',
    network,
    maxAmountRequired: bufferedMaxStr,
    resource,
    description,
    mimeType: '',
    payTo,
    maxTimeoutSeconds: 60,
    asset: (assetAny as any).address,
    outputSchema: undefined,
    extra: {
      name: (assetAny as any).eip712.name,
      version: (assetAny as any).eip712.version,
    },
  } as any;
}

async function verifyPayment(
  request: NextRequest,
  paymentRequirements: PaymentRequirements[]
): Promise<{ ok: true; decoded: PaymentPayload } | { ok: false; response: NextResponse }> {
  const paymentHeader = request.headers.get('X-PAYMENT');
  if (!paymentHeader) {
    const res = NextResponse.json(
      { x402Version: X402_VERSION, error: 'X-PAYMENT header is required', accepts: paymentRequirements },
      { status: 402 }
    );
    res.headers.set('x-payment-required', JSON.stringify({ accepts: paymentRequirements, x402Version: X402_VERSION }));
    return { ok: false, response: res };
  }

  let decodedPayment: PaymentPayload;
  try {
    decodedPayment = exact.evm.decodePayment(paymentHeader);
    (decodedPayment as any).x402Version = X402_VERSION;
  } catch (error) {
    const res = NextResponse.json(
      { x402Version: X402_VERSION, error: error || 'Invalid or malformed payment header', accepts: paymentRequirements },
      { status: 402 }
    );
    res.headers.set('x-payment-required', JSON.stringify({ accepts: paymentRequirements, x402Version: X402_VERSION }));
    return { ok: false, response: res };
  }

  try {
    const selected =
      (findMatchingPaymentRequirements(paymentRequirements as any, decodedPayment as any) as any) ||
      (paymentRequirements[0] as any);
    const result = await verify(decodedPayment as any, selected);
    if (!result.isValid) {
      const res = NextResponse.json(
        { x402Version: X402_VERSION, error: result.invalidReason, accepts: paymentRequirements, payer: result.payer },
        { status: 402 }
      );
      res.headers.set('x-payment-required', JSON.stringify({ accepts: paymentRequirements, x402Version: X402_VERSION }));
      return { ok: false, response: res };
    }
  } catch (error) {
    const res = NextResponse.json(
      { x402Version: X402_VERSION, error, accepts: paymentRequirements },
      { status: 402 }
    );
    res.headers.set('x-payment-required', JSON.stringify({ accepts: paymentRequirements, x402Version: X402_VERSION }));
    return { ok: false, response: res };
  }

  return { ok: true, decoded: decodedPayment! };
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ productId: string }> }
) {
  try {
    const { productId } = await context.params;
    if (!productId) {
      return NextResponse.json({ success: false, error: 'Product ID is required' }, { status: 400 });
    }

    const supabase = await createSupabaseClient();

    // Fetch product from DB
    const { data: product, error: fetchError } = await supabase
      .from('products')
      .select('*')
      .eq('product_id', productId)
      .single();

    if (fetchError || !product) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }

    // Resolve payTo: body.pay_to -> product.seller_wallet -> DEFAULT_PAY_TO
    let buyerWallet: string | null = null;
    let payTo: `0x${string}` | undefined = product.seller_wallet as `0x${string}` | undefined;
    try {
      const body = await request.json();
      buyerWallet = body?.buyer_wallet || null;
      if (body?.pay_to) {
        payTo = body.pay_to as `0x${string}`;
      }
    } catch {}
    if (!payTo) {
      return NextResponse.json({ success: false, error: 'Server payment address not configured' }, { status: 500 });
    }

    // Create dynamic payment requirements based on product price
    const resource = request.nextUrl.href as Resource; // absolute URL required
    const productPrice = `$${product.price}` as Price;
    const paymentRequirements: PaymentRequirements[] = [
      createExactPaymentRequirements(productPrice, NETWORK as any, resource, payTo, `Purchase: ${product.title}`),
    ];

    // Verify payment
    const verification = await verifyPayment(request, paymentRequirements);
    if (!('ok' in verification) || verification.ok === false) {
      return verification.response;
    }

    // Create a 24-hour access session (not persisted)
    const sessionId = uuidv4();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    // Record purchase if buyer provided
    if (buyerWallet) {
      try {
        await supabase
          .from('purchases')
          .insert({ buyer_wallet: buyerWallet, product_id: productId, x402_tx_id: null });
      } catch {}
    }

    // Try to settle payment and attach response header
    try {
      const paymentHeader = request.headers.get('X-PAYMENT');
      const decoded = exact.evm.decodePayment(paymentHeader!);
      const settleResp = await settle(decoded as any, (paymentRequirements[0] as any));
      const responseHeader = settleResponseHeader(settleResp as any);
      const res = NextResponse.json(
        {
          success: true,
          sessionId,
          message: `Successfully purchased: ${product.title}`,
          product: {
            product_id: product.product_id,
            title: product.title,
            description: product.description,
            price: product.price,
            category: product.category,
            file_url: product.file_url,
            telegram_username: product.telegram_username,
            seller_wallet: product.seller_wallet,
          },
          access: {
            id: sessionId,
            type: 'onetime',
            createdAt: now.toISOString(),
            expiresAt: expiresAt.toISOString(),
          },
          purchase_saved: !!buyerWallet,
          payment: {
            price: productPrice,
            payTo,
            network: NETWORK,
          },
        },
        { status: 200 }
      );
      res.headers.set('X-PAYMENT-RESPONSE', responseHeader);
      return res;
    } catch (_e) {
      // Even if settlement fails, return success (can be retried)
      return NextResponse.json(
        {
          success: true,
          sessionId,
          message: `Successfully purchased: ${product.title}`,
          product: {
            product_id: product.product_id,
            title: product.title,
            description: product.description,
            price: product.price,
            category: product.category,
            file_url: product.file_url,
            telegram_username: product.telegram_username,
            seller_wallet: product.seller_wallet,
          },
          access: {
            id: sessionId,
            type: 'onetime',
            createdAt: now.toISOString(),
            expiresAt: expiresAt.toISOString(),
          },
          purchase_saved: !!buyerWallet,
          payment: {
            price: productPrice,
            payTo,
            network: NETWORK,
          },
        },
        { status: 200 }
      );
    }
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

