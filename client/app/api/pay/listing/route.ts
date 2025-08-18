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
const DEFAULT_PAY_TO = (process.env.ADDRESS || process.env.NEXT_PUBLIC_WALLET_ADDRESS) as `0x${string}` | undefined;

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
    asset: assetAny.address,
    outputSchema: undefined,
    extra: {
      name: assetAny.eip712.name,
      version: assetAny.eip712.version,
    },
  } as any;
}

async function verifyPayment(
  request: NextRequest,
  paymentRequirements: PaymentRequirements[]
): Promise<{ ok: true } | { ok: false; response: NextResponse }> {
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

  return { ok: true };
}

export async function POST(request: NextRequest) {
  try {
    if (!DEFAULT_PAY_TO) {
      return NextResponse.json({ success: false, error: 'Server payment address not configured' }, { status: 500 });
    }

    const supabase = await createSupabaseClient();

    // Validate body
    const body = await request.json().catch(() => ({}));
    const { title, description, price, seller_wallet, category, file_url, telegram_username } = body || {};

    if (!title || !description || price === undefined || !seller_wallet || !category || !file_url || !telegram_username) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Missing required fields. All fields (title, description, price, seller_wallet, category, file_url, telegram_username) are required.',
        },
        { status: 400 }
      );
    }

    const priceNum = parseFloat(String(price));
    if (Number.isNaN(priceNum) || priceNum < 0) {
      return NextResponse.json({ success: false, error: 'Price must be a valid positive number' }, { status: 400 });
    }

    if (!/^@?[a-zA-Z0-9_]{5,32}$/.test(String(telegram_username))) {
      return NextResponse.json({ success: false, error: 'Invalid Telegram username format' }, { status: 400 });
    }

    // Build payment requirements for $0.1 listing fee
    // x402 requires a valid absolute URL for the resource
    const resource = request.nextUrl.href as Resource;
    const paymentRequirements: PaymentRequirements[] = [
      createExactPaymentRequirements('$0.1', NETWORK as any, resource, DEFAULT_PAY_TO, 'Product listing'),
    ];

    // Verify payment
    const verification = await verifyPayment(request, paymentRequirements);
    if (!verification.ok) {
      return verification.response;
    }

    // Insert product
    const { data, error } = await supabase
      .from('products')
      .insert({
        title,
        description,
        price: priceNum,
        seller_wallet,
        category,
        file_url,
        telegram_username: String(telegram_username).startsWith('@') ? telegram_username : `@${telegram_username}`,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { success: false, error: 'Failed to save product to database', details: error.message },
        { status: 500 }
      );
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
          message: 'Product listed successfully!',
          product: { id: data.product_id, title: data.title, price: data.price, created_at: data.created_at },
          listingId: uuidv4(),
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
          message: 'Product listed successfully!',
          product: { id: data.product_id, title: data.title, price: data.price, created_at: data.created_at },
          listingId: uuidv4(),
        },
        { status: 200 }
      );
    }
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}


