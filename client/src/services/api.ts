import type { WalletClient } from "viem";
import { wrapFetchWithPayment } from "x402-fetch";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001";

// Global wallet client and wrapped fetch function
let walletClient: WalletClient | null = null;
let fetchWithPay: any = fetch;

// Update the API client with a wallet
export function updateApiClient(wallet: WalletClient | null) {
  walletClient = wallet;
  
  if (wallet && wallet.account) {
    try {
      // Create fetch function with x402 payment interceptor
      fetchWithPay = wrapFetchWithPayment(fetch, wallet as any);
      console.log("💳 API client updated with wallet:", wallet.account.address);
    } catch (error) {
      console.error("❌ Failed to create payment interceptor:", error);
      fetchWithPay = fetch; // Fallback to regular fetch
    }
  } else {
    // No wallet connected - reset to regular fetch
    fetchWithPay = fetch;
    console.log("⚠️ API client reset - no wallet connected");
  }
}

// Helper function for GET requests
async function get(url: string): Promise<any> {
  const fullUrl = url.startsWith('http') ? url : `${API_BASE_URL}${url}`;
  
  const response = await fetchWithPay(fullUrl, {
    method: 'GET',
    headers: {
      "Content-Type": "application/json",
    },
  });
  
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }
  
  return response.json();
}

// Helper function for POST requests
async function post(url: string, data?: any): Promise<any> {
  const fullUrl = url.startsWith('http') ? url : `${API_BASE_URL}${url}`;
  
  const options: RequestInit = {
    method: 'POST',
    headers: {
      "Content-Type": "application/json",
    },
  };
  
  if (data) {
    options.body = JSON.stringify(data);
  }
  
  const response = await fetchWithPay(fullUrl, options);
  
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }
  
  return response.json();
}

// API endpoints
export const api = {
  purchaseOneTimeAccess: async (purchaseData?: {
    buyer_wallet: string;
    product_id: string;
  }) => {
    console.log("⚡ Purchasing one-time access (costs $0.10)...");
    const data = await post("/api/pay/onetime", purchaseData);
    console.log("✅ One-time access granted:", data);
    return data;
  },
  
  // Get purchases for a specific wallet address
  getPurchases: async (walletAddress: string) => {
    console.log("🔍 Fetching purchases for wallet:", walletAddress);
    // Use server-side endpoint running on port 3001
    const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3001';
    const response = await fetch(`${serverUrl}/api/purchases/${walletAddress}`);
    const data = await response.json();
    console.log("✅ Purchases retrieved:", data);
    return data;
  },
  
};

// Types for API responses
export interface PaymentOption {
  name: string;
  price: string;
  network: string;
}

export interface Purchase {
  purchase_id: string;
  buyer_wallet: string;
  product_id: string;
  x402_tx_id: string | null;
}

export interface PurchaseResponse {
  success: boolean;
  purchase: Purchase;
  message: string;
}

export interface PurchasesResponse {
  success: boolean;
  purchases: Purchase[];
  count: number;
}

export interface Session {
  id: string;
  type: "onetime";
  createdAt: string;
  expiresAt: string;
  validFor?: string;
  remainingTime?: number;
}

export interface SessionValidation {
  valid: boolean;
  error?: string;
  session?: Session;
} 