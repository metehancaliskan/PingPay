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
  // Free endpoints
  getHealth: async () => {
    return get("/api/health");
  },

  getActiveSessions: async () => {
    return get("/api/sessions");
  },

  // Paid endpoints with x402
  getWeatherData: async () => {
    console.log("🌤️ Fetching weather data (costs $0.001)...");
    const data = await get("/api/weather");
    console.log("✅ Weather data received:", data);
    return data;
  },

  getPremiumData: async () => {
    console.log("📊 Fetching premium analytics (costs $0.01)...");
    const data = await get("/api/premium-data");
    console.log("✅ Premium data received:", data);
    return data;
  },

  purchase24HourSession: async () => {
    console.log("🔐 Purchasing 24-hour session access (costs $1.00)...");
    const data = await post("/api/pay/session");
    console.log("✅ 24-hour session created:", data);
    return data;
  },

  purchaseOneTimeAccess: async () => {
    console.log("⚡ Purchasing one-time access (costs $0.10)...");
    const data = await post("/api/pay/onetime");
    console.log("✅ One-time access granted:", data);
    return data;
  },
};

// Types for API responses
export interface PaymentOption {
  name: string;
  price: string;
  network: string;
}

export interface Session {
  id: string;
  type: "24hour" | "onetime";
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