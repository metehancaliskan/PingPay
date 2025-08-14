import { config } from "dotenv";
import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { cors } from "hono/cors";
import { paymentMiddleware, Network } from "x402-hono";
import { v4 as uuidv4 } from "uuid";
import { createFacilitatorConfig, facilitator } from "@coinbase/x402";
import { createClient } from "@supabase/supabase-js";
import { exact } from "x402/schemes";
import {
  PaymentPayload,
  PaymentRequirements,
  Price,
  Resource,
  settleResponseHeader,
} from "x402/types";
import { useFacilitator } from "x402/verify";
import { processPriceToAtomicAmount, findMatchingPaymentRequirements } from "x402/shared";

config();

// Initialize Supabase client
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY; // Use service role key for server-side
const supabase = supabaseUrl && supabaseServiceKey 
  ? createClient(supabaseUrl, supabaseServiceKey)
  : null;

if (!supabase) {
  console.warn("⚠️  Supabase not configured - purchase saving will be disabled");
}

const defaultPayTo = process.env.ADDRESS as `0x${string}`;
const network = "base"; // Using Base mainnet
const port = parseInt(process.env.PORT || "3001");
const x402Version = 1;

if (!defaultPayTo) {
  console.error("❌ Please set your wallet ADDRESS in the .env file");
  process.exit(1);
}

// Initialize payment verification
const { verify, settle } = useFacilitator( facilitator );

const app = new Hono();

// Enable CORS for frontend
app.use("/*", cors({
  origin: ["http://localhost:3000", "http://localhost:5173", "http://localhost:3001"],
  credentials: true,
}));

// Simple in-memory storage for sessions (use Redis/DB in production)
interface Session {
  id: string;
  createdAt: Date;
  expiresAt: Date;
  type: "onetime";
  used?: boolean;
}

const sessions = new Map<string, Session>();

/**
 * Creates payment requirements for a given price and network
 *
 * @param price - The price to be paid for the resource
 * @param network - The blockchain network to use for payment
 * @param resource - The resource being accessed
 * @param payTo - The wallet address to receive payment
 * @param description - Optional description of the payment
 * @returns An array of payment requirements
 */
function createExactPaymentRequirements(
  price: Price,
  network: Network,
  resource: Resource,
  payTo: `0x${string}`,
  description = "",
): PaymentRequirements {
  console.log("Network: ", network);
  const atomicAmountForAsset = processPriceToAtomicAmount(price, network);
  if ("error" in atomicAmountForAsset) {
    throw new Error(atomicAmountForAsset.error);
  }
  console.log("Atomic amount for asset: ", atomicAmountForAsset);
  const maxAmountRequiredAny = (atomicAmountForAsset as any).maxAmountRequired;
  const assetAny = (atomicAmountForAsset as any).asset;
  const maxAmountRequiredStr = String(maxAmountRequiredAny);
  // Add a small buffer (5%) to the max to accommodate client rounding/fees
  let bufferedMaxStr = maxAmountRequiredStr;
  try {
    const base = BigInt(maxAmountRequiredStr);
    const buffered = (base * 105n + 99n) / 100n; // ceil(1.05x)
    bufferedMaxStr = buffered.toString();
  } catch {}
  console.log("Max amount required (raw): ", maxAmountRequiredStr, "| with buffer:", bufferedMaxStr);



  return {
    scheme: "exact",
    network,
    // Preserve full precision and allow a small buffer to avoid client overshoot
    maxAmountRequired: bufferedMaxStr,
    resource,
    description,
    mimeType: "",
    payTo: payTo,
    maxTimeoutSeconds: 60,
    asset: assetAny.address,
    outputSchema: undefined,
    extra: {
      name: assetAny.eip712.name,
      version: assetAny.eip712.version,
    },
  };
}

/**
 * Verifies a payment and handles the response for Hono
 *
 * @param c - The Hono context object
 * @param paymentRequirements - The payment requirements to verify against
 * @returns A promise that resolves to null if payment is valid, Response object if invalid
 */
async function verifyPayment(
  c: any,
  paymentRequirements: PaymentRequirements[],
): Promise<any> {
  const payment = c.req.header("X-PAYMENT");
  if (!payment) {
    return c.json({
      x402Version,
      error: "X-PAYMENT header is required",
      accepts: paymentRequirements,
    }, 402);
  }

  let decodedPayment: PaymentPayload;
  try {
    decodedPayment = exact.evm.decodePayment(payment);
    decodedPayment.x402Version = x402Version;
    // Debug amounts to diagnose mismatches
    try {
      const requirement = paymentRequirements[0] as any;
      const authValue = (decodedPayment as any)?.payload?.authorization?.value;
      console.log(
        "🔎 Payment vs requirement:",
        {
          authorizationValue: authValue,
          maxAmountRequired: String(requirement?.maxAmountRequired ?? "n/a"),
          asset: requirement?.asset,
          network: requirement?.network,
        },
      );
    } catch {}
  } catch (error) {
    return c.json({
      x402Version,
      error: error || "Invalid or malformed payment header",
      accepts: paymentRequirements,
    }, 402);
  }

  try {
    const selectedPaymentRequirement =
      findMatchingPaymentRequirements(paymentRequirements, decodedPayment) ||
      paymentRequirements[0];
    const response = await verify(decodedPayment, selectedPaymentRequirement);
    if (!response.isValid) {
      return c.json({
        x402Version,
        error: response.invalidReason,
        accepts: paymentRequirements,
        payer: response.payer,
      }, 402);
    }
  } catch (error) {
    return c.json({
      x402Version,
      error,
      accepts: paymentRequirements,
    }, 402);
  }

  return null; // Payment is valid
}

// Configure x402 payment middleware for product listing
app.use(
  paymentMiddleware(
    defaultPayTo,
    {
      // Product listing payment
      "/api/pay/listing": {
        price: "$0.1",
        network,
      },
    },
    facilitator,
  ),
);



// Note: One-time payment is handled dynamically in the endpoint


// Paid endpoint - one-time access/payment (dynamic pricing and payTo)
app.post("/api/pay/onetime", async (c) => {
  // Parse request body to get dynamic payment and purchase information
  let buyerWallet = null;
  let productId = null;
  let price = "$0.10"; // Default price
  let payTo = defaultPayTo; // Default payTo address
  
  try {
    const body = await c.req.json();
    buyerWallet = body.buyer_wallet;
    productId = body.product_id;
    
    // Allow dynamic price and payTo from request
    if (body.price) {
      price = body.price;
    }
    if (body.pay_to) {
      payTo = body.pay_to as `0x${string}`;
    }

    console.log("Buraya girdi 3");
    
    console.log('🔍 Payment data received:', { buyerWallet, productId, price, payTo });
  } catch (error) {
    console.log('📝 Using default payment parameters');
  }

  // Create dynamic payment requirements
  const resource = `${c.req.url}` as Resource;
  const paymentRequirements = [
    createExactPaymentRequirements(
      price,
      network,
      resource,
      payTo,
      "One-time access payment"
    ),
  ];

  // Verify payment manually instead of using middleware
  const paymentError = await verifyPayment(c, paymentRequirements);
  if (paymentError !== null) {
    return paymentError; // Return the error response from verifyPayment
  }

  const sessionId = uuidv4();
  const now = new Date();
  
  const session: Session = {
    id: sessionId,
    createdAt: now,
    expiresAt: new Date(now.getTime() + 5 * 60 * 1000), // 5 minutes to use
    type: "onetime",
    used: false,
  };

  sessions.set(sessionId, session);

  // Save purchase to Supabase if purchase data is provided and Supabase is configured
  if (supabase && buyerWallet && productId) {
    try {
      console.log('💾 Saving purchase to Supabase database...');
      const { data, error } = await supabase
        .from('purchases')
        .insert({
          buyer_wallet: buyerWallet,
          product_id: productId,
          x402_tx_id: null, // Will be updated when you have actual transaction IDs
        })
        .select()
        .single();

      if (error) {
        console.error('❌ Failed to save purchase to database:', error);
        // Don't fail the payment, just log the error
      } else {
        console.log('✅ Purchase saved to database:', data);
      }
    } catch (dbError) {
      console.error('❌ Database error:', dbError);
      // Continue with payment success even if database save fails
    }
  }

  // Process payment settlement
  try {
    const payment = c.req.header("X-PAYMENT");
    const decodedPayment = exact.evm.decodePayment(payment!);
    const settleResponse = await settle(decodedPayment, paymentRequirements[0]);
    const responseHeader = settleResponseHeader(settleResponse);
    c.header("X-PAYMENT-RESPONSE", responseHeader);
    console.log("✅ Payment settled successfully");
  } catch (error) {
    console.error("❌ Payment settlement failed:", error);
    // Continue with success response even if settlement fails (can be retried)
  }

  return c.json({
    success: true,
    sessionId,
    message: "One-time access granted!",
    access: {
      id: sessionId,
      type: "onetime",
      createdAt: now.toISOString(),
    },
    purchase_saved: supabase && buyerWallet && productId ? true : false,
    payment: {
      price,
      payTo,
      network,
    },
  });
});

// Paid endpoint - product listing ($0.10)
app.post("/api/pay/listing", async (c) => {
  try {
    // Parse request body to get product information
    const body = await c.req.json();
    const {
      title,
      description,
      price,
      seller_wallet,
      category,
      file_url,
      telegram_username
    } = body;

    // Validate required fields
    if (!title || !description || !price || !seller_wallet || !category || !file_url || !telegram_username) {
      return c.json({
        success: false,
        error: "Missing required fields. All fields (title, description, price, seller_wallet, category, file_url, telegram_username) are required."
      }, 400);
    }

    // Validate price is a number
    const priceNum = parseFloat(price);
    if (isNaN(priceNum) || priceNum < 0) {
      return c.json({
        success: false,
        error: "Price must be a valid positive number"
      }, 400);
    }

    // Validate Telegram username format
    if (!telegram_username.match(/^@?[a-zA-Z0-9_]{5,32}$/)) {
      return c.json({
        success: false,
        error: "Invalid Telegram username format"
      }, 400);
    }

    // Save product to Supabase if configured
    if (!supabase) {
      return c.json({
        success: false,
        error: "Database not configured"
      }, 503);
    }

    console.log('💾 Saving product to database...');
    
    const { data, error } = await supabase
      .from('products')
      .insert({
        title,
        description,
        price: priceNum,
        seller_wallet,
        category,
        file_url,
        telegram_username: telegram_username.startsWith('@') ? telegram_username : `@${telegram_username}`
      })
      .select()
      .single();

    if (error) {
      console.error('❌ Failed to save product to database:', error);
      return c.json({
        success: false,
        error: "Failed to save product to database",
        details: error.message
      }, 500);
    }

    console.log('✅ Product saved to database:', data);

    return c.json({
      success: true,
      message: "Product listed successfully!",
      product: {
        id: data.product_id,
        title: data.title,
        price: data.price,
        created_at: data.created_at
      },
      listingId: uuidv4() // Generate a listing session ID for tracking
    });

  } catch (error) {
    console.error('❌ Product listing error:', error);
    return c.json({
      success: false,
      error: "Internal server error",
      details: error instanceof Error ? error.message : 'Unknown error'
    }, 500);
  }
});

// New endpoint - Purchase product with dynamic pricing based on Supabase product data
app.post("/api/pay/product/:productId", async (c) => {
  try {
    const productId = c.req.param("productId");
    
    if (!productId) {
      return c.json({
        success: false,
        error: "Product ID is required"
      }, 400);
    }

    // Check if Supabase is configured
    if (!supabase) {
      return c.json({
        success: false,
        error: "Database not configured"
      }, 503);
    }

    console.log(`🔍 Fetching product ${productId} for payment...`);
    
    // Fetch product from Supabase
    const { data: product, error: fetchError } = await supabase
      .from('products')
      .select('*')
      .eq('product_id', productId)
      .single();

    if (fetchError || !product) {
      console.error('❌ Product not found:', fetchError);
      return c.json({
        success: false,
        error: "Product not found"
      }, 404);
    }

    console.log(`📦 Product found: ${product.title} - $${product.price}`);

    // Parse request body to get buyer information and optional custom payTo
    let buyerWallet = null;
    let payTo = defaultPayTo; // Default payTo address
    
    try {
      const body = await c.req.json();
      buyerWallet = body.buyer_wallet;
      
      // Allow custom payTo address (e.g., seller's wallet)
      if (body.pay_to) {
        payTo = body.pay_to as `0x${string}`;
      } else if (product.seller_wallet) {
        // Use seller's wallet as default payTo for product purchases
        payTo = product.seller_wallet as `0x${string}`;
      }
      
      console.log('💰 Payment setup:', { buyerWallet, payTo, productPrice: product.price });
    } catch (error) {
      console.log('📝 No additional payment data provided');
    }

    // Create dynamic payment requirements using product price
    const resource = `${c.req.url}` as Resource;
    const productPrice = `$${product.price}`; // Convert to string format expected by x402
    
    const paymentRequirements = [
      createExactPaymentRequirements(
        productPrice,
        network,
        resource,
        payTo,
        `Purchase: ${product.title}`
      ),
    ];

    // Verify payment manually
    const paymentError = await verifyPayment(c, paymentRequirements);
    if (paymentError !== null) {
      return paymentError; // Return the error response from verifyPayment
    }

    // Create session for product access
    const sessionId = uuidv4();
    const now = new Date();
    
    const session: Session = {
      id: sessionId,
      createdAt: now,
      expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000), // 24 hours access for product purchases
      type: "onetime",
      used: false,
    };

    sessions.set(sessionId, session);

    // Save purchase to Supabase if buyer wallet is provided
    if (buyerWallet) {
      try {
        console.log('💾 Saving purchase to Supabase database...');
        const { data: purchaseData, error: purchaseError } = await supabase
          .from('purchases')
          .insert({
            buyer_wallet: buyerWallet,
            product_id: productId,
            x402_tx_id: null, // Will be updated when you have actual transaction IDs
          })
          .select()
          .single();

        if (purchaseError) {
          console.error('❌ Failed to save purchase to database:', purchaseError);
          // Don't fail the payment, just log the error
        } else {
          console.log('✅ Purchase saved to database:', purchaseData);
        }
      } catch (dbError) {
        console.error('❌ Database error:', dbError);
        // Continue with payment success even if database save fails
      }
    }

    // Process payment settlement
    try {
      const payment = c.req.header("X-PAYMENT");
      const decodedPayment = exact.evm.decodePayment(payment!);
      const settleResponse = await settle(decodedPayment, paymentRequirements[0]);
      const responseHeader = settleResponseHeader(settleResponse);
      c.header("X-PAYMENT-RESPONSE", responseHeader);
      console.log("✅ Product payment settled successfully");
    } catch (error) {
      console.error("❌ Payment settlement failed:", error);
      // Continue with success response even if settlement fails (can be retried)
    }

    // Return success with product access details
    return c.json({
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
        type: "onetime",
        createdAt: now.toISOString(),
        expiresAt: session.expiresAt.toISOString(),
      },
      purchase_saved: buyerWallet ? true : false,
      payment: {
        price: productPrice,
        payTo,
        network,
      },
    });

  } catch (error) {
    console.error('❌ Product purchase error:', error);
    return c.json({
      success: false,
      error: "Internal server error",
      details: error instanceof Error ? error.message : 'Unknown error'
    }, 500);
  }
});

// Free endpoint - validate session
app.get("/api/session/:sessionId", (c) => {
  const sessionId = c.req.param("sessionId");
  const session = sessions.get(sessionId);

  if (!session) {
    return c.json({ valid: false, error: "Session not found" }, 404);
  }

  const now = new Date();
  const isExpired = now > session.expiresAt;
  const isUsed = session.type === "onetime" && session.used;

  if (isExpired || isUsed) {
    return c.json({ 
      valid: false, 
      error: isExpired ? "Session expired" : "One-time access already used",
      session: {
        id: session.id,
        type: session.type,
        createdAt: session.createdAt.toISOString(),
        expiresAt: session.expiresAt.toISOString(),
        used: session.used,
      }
    });
  }

  // Mark one-time sessions as used
  if (session.type === "onetime") {
    session.used = true;
    sessions.set(sessionId, session);
  }

  return c.json({
    valid: true,
    session: {
      id: session.id,
      type: session.type,
      createdAt: session.createdAt.toISOString(),
      expiresAt: session.expiresAt.toISOString(),
      remainingTime: session.expiresAt.getTime() - now.getTime(),
    },
  });
});

// Free endpoint - list active sessions (for demo purposes)
app.get("/api/sessions", (c) => {
  const activeSessions = Array.from(sessions.values())
    .filter(session => {
      const isExpired = new Date() > session.expiresAt;
      const isUsed = session.type === "onetime" && session.used;
      return !isExpired && !isUsed;
    })
    .map(session => ({
      id: session.id,
      type: session.type,
      createdAt: session.createdAt.toISOString(),
      expiresAt: session.expiresAt.toISOString(),
    }));

  return c.json({ sessions: activeSessions });
});

// Free endpoint - list all products (for marketplace browsing)
app.get("/api/products", async (c) => {
  try {
    if (!supabase) {
      return c.json({
        success: false,
        error: "Database not configured",
        products: []
      }, 503);
    }

    // Get query parameters for filtering/pagination
    const category = c.req.query("category");
    const limit = parseInt(c.req.query("limit") || "50");
    const offset = parseInt(c.req.query("offset") || "0");

    console.log(`🔍 Fetching products - category: ${category || 'all'}, limit: ${limit}, offset: ${offset}`);
    
    let query = supabase
      .from('products')
      .select('product_id, title, description, price, category, seller_wallet, telegram_username, created_at')
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    // Apply category filter if provided
    if (category) {
      query = query.eq('category', category);
    }

    const { data: products, error } = await query;

    if (error) {
      console.error('❌ Failed to fetch products:', error);
      return c.json({
        success: false,
        error: "Failed to retrieve products",
        products: []
      }, 500);
    }

    console.log(`✅ Found ${products?.length || 0} products`);
    
    return c.json({
      success: true,
      products: products || [],
      count: products?.length || 0,
      pagination: {
        limit,
        offset,
        hasMore: products?.length === limit
      }
    });

  } catch (error) {
    console.error('❌ Error fetching products:', error);
    return c.json({
      success: false,
      error: "Internal server error",
      products: [],
      details: error instanceof Error ? error.message : 'Unknown error'
    }, 500);
  }
});

// Free endpoint - get product details by ID (for browsing)
app.get("/api/product/:productId", async (c) => {
  try {
    const productId = c.req.param("productId");
    
    if (!productId) {
      return c.json({
        success: false,
        error: "Product ID is required"
      }, 400);
    }

    if (!supabase) {
      return c.json({
        success: false,
        error: "Database not configured"
      }, 503);
    }

    console.log(`🔍 Fetching product details for: ${productId}`);
    
    const { data: product, error } = await supabase
      .from('products')
      .select('product_id, title, description, price, category, seller_wallet, telegram_username, created_at')
      .eq('product_id', productId)
      .single();

    if (error || !product) {
      console.error('❌ Product not found:', error);
      return c.json({
        success: false,
        error: "Product not found"
      }, 404);
    }



    console.log(`✅ Product details retrieved: ${product.title}`);
    
    return c.json({
      success: true,
      product: {
        product_id: product.product_id,
        title: product.title,
        description: product.description,
        price: product.price,
        category: product.category,
        seller_wallet: product.seller_wallet,
        telegram_username: product.telegram_username,
        created_at: product.created_at,
      },
    });

  } catch (error) {
    console.error('❌ Error fetching product details:', error);
    return c.json({
      success: false,
      error: "Internal server error",
      details: error instanceof Error ? error.message : 'Unknown error'
    }, 500);
  }
});

// Free endpoint - get purchases for a wallet address
app.get("/api/purchases/:walletAddress", async (c) => {
  const walletAddress = c.req.param("walletAddress");
  
  if (!walletAddress) {
    return c.json({ error: "Wallet address is required" }, 400);
  }

  if (!supabase) {
    return c.json({ 
      error: "Database not configured",
      purchases: [],
      count: 0 
    }, 503);
  }

  try {
    console.log(`🔍 Fetching purchases for wallet: ${walletAddress}`);
    
    const { data, error } = await supabase
      .from('purchases')
      .select('*')
      .eq('buyer_wallet', walletAddress)
      .order('purchase_time', { ascending: false });

    if (error) {
      console.error('❌ Failed to fetch purchases:', error);
      return c.json({ 
        error: "Failed to retrieve purchases",
        purchases: [],
        count: 0 
      }, 500);
    }

    console.log(`✅ Found ${data?.length || 0} purchases`);
    
    return c.json({
      success: true,
      purchases: data || [],
      count: data?.length || 0,
    });

  } catch (dbError) {
    console.error('❌ Database error:', dbError);
    return c.json({ 
      error: "Database error",
      purchases: [],
      count: 0 
    }, 500);
  }
});

console.log(`
🚀 x402 Payment Template Server
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
💰 Default payment address: ${defaultPayTo}
🔗 Network: ${network}
🌐 Port: ${port}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📋 Payment Options:
   - One-Time Access: Dynamic pricing
   - Product Listing: $0.10
   - Product Purchase: Dynamic pricing (from Supabase)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🛠️  This is a template! Customize it for your app.
📚 Learn more: https://x402.org
💬 Get help: https://discord.gg/invite/cdp
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`);

serve({
  fetch: app.fetch,
  port,
}); 