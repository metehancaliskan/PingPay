import { config } from "dotenv";
import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { cors } from "hono/cors";
import { paymentMiddleware, Network } from "x402-hono";
import { v4 as uuidv4 } from "uuid";
import { facilitator } from "@coinbase/x402";
import { createClient } from "@supabase/supabase-js";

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

const payTo = process.env.ADDRESS as `0x${string}`;
const network = (process.env.NETWORK as Network) || "base";
const port = parseInt(process.env.PORT || "3001");

if (!payTo) {
  console.error("❌ Please set your wallet ADDRESS in the .env file");
  process.exit(1);
}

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

// Configure x402 payment middleware with two payment options
app.use(
  paymentMiddleware(
    payTo,
    {
      // One-time access/payment
      "/api/pay/onetime": {
        price: "$0.10",
        network,
      },
    },
    facilitator,
  ),
);

// Free endpoint - health check
app.get("/api/health", (c) => {
  return c.json({
    status: "ok",
    message: "Server is running",
    config: {
      network,
      payTo,
      facilitator,
    },
  });
});

// Free endpoint - get payment options
app.get("/api/payment-options", (c) => {
  return c.json({
    options: [
      {
        name: "24-Hour Access",
        endpoint: "/api/pay/session",
        price: "$1.00",
        description: "Get a session ID for 24 hours of unlimited access",
      },
      {
        name: "One-Time Access",
        endpoint: "/api/pay/onetime",
        price: "$0.10",
        description: "Single use payment for immediate access",
      },
    ],
  });
});


// Paid endpoint - one-time access/payment ($0.10)
app.post("/api/pay/onetime", async (c) => {
  const sessionId = uuidv4();
  const now = new Date();
  
  // Parse request body to get purchase information
  let buyerWallet = null;
  let productId = null;
  
  try {
    const body = await c.req.json();
    buyerWallet = body.buyer_wallet;
    productId = body.product_id;
    console.log('🔍 Purchase data received:', { buyerWallet, productId });
  } catch (error) {
    console.log('📝 No purchase data provided, proceeding with payment only');
  }
  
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
  });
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
💰 Accepting payments to: ${payTo}
🔗 Network: ${network}
🌐 Port: ${port}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📋 Payment Options:
   - 24-Hour Session: $1.00
   - One-Time Access: $0.10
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