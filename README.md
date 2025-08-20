# PingPay

A Web3-powered digital product marketplace that uses Coinbase x402 to require and verify wallet-based payments directly in the browser. Sellers list files stored on Supabase (listing fee enforced by x402), and buyers purchase access on-chain to receive time-boxed access and signed download links.

### Key features
- Wallet-native payments with x402 (no backend custodial keys)
- One-click payment prompts via `x402-fetch` wrapper
- Product listing with a $0.10 listing fee (configurable pay-to address)
- Product purchasing based on the product’s USD price
- Files stored in Supabase Storage with signed URL downloads
- Simple, responsive UI built with Next.js App Router

### Tech stack
- Next.js 15 (App Router), React 18
- RainbowKit, wagmi, viem (Base network)
- Supabase (Postgres + Storage, SSR helpers)
- Coinbase `@coinbase/x402`, `x402`, and `x402-fetch`

---

## Getting started

### Prerequisites
- Node.js 18+
- A Supabase project (Database + Storage enabled)
- An EVM wallet (e.g., via RainbowKit)
- Optional: WalletConnect Project ID

### 1) Install dependencies
```bash
cd client
npm install
```

### 2) Configure environment
Create `client/.env.local` with:
```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

# WalletConnect (optional but recommended for multi-wallet support)
NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID=your_walletconnect_project_id

# x402 client limits (optional, defaults high for dev)
NEXT_PUBLIC_X402_MAX_USD=50000000

# Server payment address used for listing fee (choose one)
# Will be read by /api/pay/listing as DEFAULT_PAY_TO
NEXT_PUBLIC_WALLET_ADDRESS=0xYourServerPayToAddress
# or set at runtime as process.env.ADDRESS
```

Notes:
- The listing endpoint requires a server payment address: `ADDRESS` or `NEXT_PUBLIC_WALLET_ADDRESS`.
- The app is configured for the Base network by default.

### 3) Supabase setup

You’ll need three tables (`products`, `purchases`, `users`) and a storage bucket (`product-files`).

Create tables (adjust as needed):
```sql
-- Enable required extensions in Supabase if needed
-- CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Products sellers can list
CREATE TABLE IF NOT EXISTS products (
  product_id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  seller_wallet TEXT,
  title TEXT,
  description TEXT,
  price NUMERIC,
  category TEXT,
  file_url TEXT,
  telegram_username TEXT,
  created_at TIMESTAMP DEFAULT now()
);

-- Optional Row Level Security (adjust to your needs)
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "products_read_all" ON products FOR SELECT USING (true);
CREATE POLICY "products_insert_all" ON products FOR INSERT WITH CHECK (true);

-- Record of buyer purchases (lightweight)
CREATE TABLE IF NOT EXISTS purchases (
  purchase_id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  buyer_wallet TEXT,
  product_id UUID REFERENCES products(product_id) ON DELETE SET NULL,
  x402_tx_id TEXT,
  created_at TIMESTAMP DEFAULT now()
);
ALTER TABLE purchases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "purchases_read_all" ON purchases FOR SELECT USING (true);
CREATE POLICY "purchases_insert_all" ON purchases FOR INSERT WITH CHECK (true);

-- Track users by connected wallet
CREATE TABLE IF NOT EXISTS users (
  wallet_address TEXT PRIMARY KEY,
  created_at TIMESTAMP DEFAULT now()
);
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users_read_all" ON users FOR SELECT USING (true);
CREATE POLICY "users_insert_all" ON users FOR INSERT WITH CHECK (true);
```

Create Storage bucket and policies:
```sql
-- In Supabase Storage, create a bucket named: product-files
-- Recommended: public bucket for simple access patterns

-- Policies (Storage → Policies) examples:
-- Allow public read for objects in product-files
CREATE POLICY "Public Access" ON storage.objects
FOR SELECT USING (bucket_id = 'product-files');

-- Allow inserts to the bucket (tune for your auth model)
CREATE POLICY "Allow uploads" ON storage.objects
FOR INSERT WITH CHECK (bucket_id = 'product-files');
```

Tip: Free tier limit is 50MB per file. The UI warns users about large files.

### 4) Run the app
```bash
cd client
npm run dev
```
App runs at `http://localhost:3000`.

Note: The root `package.json` contains scripts referencing a non-existent `server/` directory. You can ignore those and run everything from the `client/` folder.

---

## How payments work (x402)
- Client uses `x402-fetch` to wrap `fetch`. When an API responds with HTTP 402 and an `x-payment-required` header, the wrapper prompts the connected wallet to authorize and send the requested payment.
- Server routes use `@coinbase/x402` and `x402/verify` to describe and verify payment requirements and then to settle them.
- Network: `base` (configurable in code).

Key client code: `client/src/services/api.ts` wraps fetch in `wrapFetchWithPayment`, using the connected `walletClient` from `wagmi`.

Key server code: Next.js route handlers under `client/app/api/...` verify payment headers and respond with settlement headers when successful.

---

## API reference
Base URL: your Next.js app (e.g., `http://localhost:3000`). All routes live under `client/app/api`.

### List products
- Method: GET
- Path: `/api/products?category={optional}&limit={n}&offset={n}`
- Auth/Payment: None
- Response: `{ success, products: [...], count, pagination }`

### Get product details
- Method: GET
- Path: `/api/product/{productId}`
- Auth/Payment: None
- Response: `{ success, product }`

### Get product download URL
- Method: GET
- Path: `/api/product/{productId}/download`
- Auth/Payment: None (relies on public bucket or signed URL)
- Response: `{ success, url, signed: boolean, expiresIn? }`

### Create product listing (requires x402 payment)
- Method: POST
- Path: `/api/pay/listing`
- Body:
```json
{
  "title": "string",
  "description": "string",
  "price": 0,
  "seller_wallet": "0x...",
  "category": "Image|Data|AI Modal|...",
  "file_url": "https://...",
  "telegram_username": "@name"
}
```
- Auth/Payment: Requires `X-PAYMENT` header; server demands ~$0.10 (USD) to `DEFAULT_PAY_TO`.
- Response: `{ success, message, product: { id, title, price, created_at }, listingId }`

### Purchase product (requires x402 payment)
- Method: POST
- Path: `/api/pay/product/{productId}`
- Body (optional):
```json
{ "buyer_wallet": "0x...", "pay_to": "0xOptionalOverride" }
```
- Auth/Payment: Requires `X-PAYMENT`. Price is dynamically derived from the product’s USD price. Payment goes to the seller wallet by default.
- Response: `{ success, sessionId, message, product, access: { id, type, createdAt, expiresAt }, purchase_saved, payment }`

### Get purchases for a wallet
- Method: GET
- Path: `/api/purchases/{walletAddress}`
- Auth/Payment: None
- Response: `{ success, purchases: [...], count }`

---

## App pages
- `/` — Marketplace: browse and purchase products
- `/product-listing` — List a new product (requires connected wallet and listing fee)
- `/profile` — View local purchases and DB purchase history

---

## Project structure
```
PingPay/
  client/
    app/
      api/                 # Next.js Route Handlers (serverless)
      layout.tsx
      page.tsx
      product-listing/
      profile/
    public/
    src/
      components/
      contexts/
      config/
      services/
      utils/
      views/
```

Notable files:
- `client/src/services/api.ts` — API client with x402 fetch wrapper
- `client/app/api/pay/listing/route.ts` — Listing fee and product insert
- `client/app/api/pay/product/[productId]/route.ts` — Purchase flow
- `client/app/api/product/[productId]/download/route.ts` — Signed download URL
- `client/src/config/wagmi.ts` — Wallet and Base chain config

---

## Configuration notes
- Payments default to the Base network (`NETWORK = 'base'`).
- The listing endpoint uses `process.env.ADDRESS` or `process.env.NEXT_PUBLIC_WALLET_ADDRESS` as the pay-to address.
- File uploads go to the `product-files` Supabase bucket; the UI warns on large files and expects the free-tier 50MB limit.

---

## Security and production
- Tighten Supabase RLS policies for your auth model (the examples are permissive for demo purposes).
- Consider making the bucket private and always serving signed URLs.
- Validate and sanitize user-provided metadata.
- Monitor and cap x402 payment limits via `NEXT_PUBLIC_X402_MAX_USD` in the client and server-side requirement logic.

---

## License
MIT © 2025 Kadir Metehan Çalışkan — see `LICENSE` for details.

## Acknowledgments
- Coinbase x402 team and libraries: `@coinbase/x402`, `x402`, `x402-fetch`
- RainbowKit, wagmi, viem
- Supabase