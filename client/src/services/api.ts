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
      // Configure higher payment caps for large purchases
      const maxUsd = Number(process.env.NEXT_PUBLIC_X402_MAX_USD || "5000");
      // Create fetch function with x402 payment interceptor and explicit limits
      fetchWithPay = wrapFetchWithPayment(
        fetch,
        wallet as any,
        ({ limits: { maxUsdPerPayment: maxUsd, maxUsdPerAuthorization: maxUsd } } as any)
      );
      console.log(
        "💳 API client updated with wallet:",
        wallet.account.address,
        "| max USD per payment:",
        maxUsd
      );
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
  
  // Create product listing (costs $0.10)
  createProductListing: async (productData: {
    title: string;
    description: string;
    price: number;
    seller_wallet: string;
    category: string;
    file_url: string;
    telegram_username: string;
  }) => {
    console.log("Buraya girdi");
    console.log("⚡ Creating product listing (costs $0.10)...");
    const data = await post("/api/pay/listing", productData);
    console.log("✅ Product listing created:", data);
    return data;
  },
  
  // Purchase a product with dynamic pricing (new endpoint)
  purchaseProduct: async (productId: string, purchaseData?: {
    buyer_wallet: string;
    pay_to?: string;
  }) => {
    console.log(`⚡ Purchasing product ${productId} with dynamic pricing...`);
    console.log(`🔍 Product ID type: ${typeof productId}, value: "${productId}"`);
    console.log("Purchase data: ", purchaseData);
    
    if (!productId || productId === 'undefined') {
      throw new Error('Invalid product ID provided');
    }
    
    const data = await post(`/api/pay/product/${productId}`, purchaseData);
    console.log("✅ Product purchased successfully:", data);
    return data;
  },
  
  // Get all products (free endpoint)
  getProducts: async (params?: {
    category?: string;
    limit?: number;
    offset?: number;
  }) => {
    console.log("🔍 Fetching products...");
    let url = "/api/products";
    
    if (params) {
      const searchParams = new URLSearchParams();
      if (params.category) searchParams.append("category", params.category);
      if (params.limit) searchParams.append("limit", params.limit.toString());
      if (params.offset) searchParams.append("offset", params.offset.toString());
      
      if (searchParams.toString()) {
        url += `?${searchParams.toString()}`;
      }
    }
    
    const data = await get(url);
    console.log("✅ Products retrieved:", data);
    return data;
  },
  
  // Get product details (free endpoint)
  getProductDetails: async (productId: string) => {
    console.log(`🔍 Fetching product details for: ${productId}`);
    console.log(`🔍 Product ID type: ${typeof productId}, value: "${productId}"`);
    
    if (!productId || productId === 'undefined') {
      throw new Error('Invalid product ID provided');
    }
    
    const data = await get(`/api/product/${productId}`);
    console.log("✅ Product details retrieved:", data);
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

export interface ProductListingData {
  title: string;
  description: string;
  price: number;
  seller_wallet: string;
  category: string;
  file_url: string;
  telegram_username: string;
}

export interface ProductListingResponse {
  success: boolean;
  message: string;
  product: {
    id: string;
    title: string;
    price: number;
    created_at: string;
  };
  listingId: string;
}

// New types for product purchase and browsing
export interface Product {
  product_id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  seller_wallet: string;
  telegram_username: string;
  file_url?: string;
  created_at: string;
}

export interface ProductsResponse {
  success: boolean;
  products: Product[];
  count: number;
  pagination: {
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

export interface ProductDetailsResponse {
  success: boolean;
  product: Product;
}

export interface ProductPurchaseResponse {
  success: boolean;
  sessionId: string;
  message: string;
  product: Product;
  access: {
    id: string;
    type: string;
    createdAt: string;
    expiresAt: string;
  };
  purchase_saved: boolean;
  payment: {
    price: string;
    payTo: string;
    network: string;
  };
} 