# X402 Payment Server Template

A template server for accepting x402 payments on your website or application.

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Environment Setup:**
   Create a `.env` file in the server directory with:
   ```env
   # Server Configuration
   PORT=3001
   ADDRESS=0x1234567890123456789012345678901234567890
   NETWORK=base
   
   # Supabase Configuration (for purchase tracking)
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here
   ```

3. **Run the server:**
   ```bash
   npm run dev
   ```

## Features

### Payment Endpoints
- **One-Time Access**: `POST /api/pay/onetime` - $0.10 for 5-minute access
- **Health Check**: `GET /api/health` - Free endpoint for status
- **Payment Options**: `GET /api/payment-options` - List available payment options

### Purchase Tracking (New!)
- **Save Purchases**: Automatically saves purchase data to Supabase when payment includes `buyer_wallet` and `product_id`
- **Get Purchases**: `GET /api/purchases/:walletAddress` - Retrieve purchase history for a wallet

### Database Integration
The server now integrates with Supabase to track purchases. When a payment is made with purchase data, it automatically saves:
- `buyer_wallet`: Wallet address of the purchaser
- `product_id`: ID of the purchased product
- `x402_tx_id`: Transaction ID (currently null, can be updated later)
- `purchase_timestamp`: When the purchase was made

## Learn More

- [x402 Documentation](https://x402.org)
- [Join Discord](https://discord.gg/invite/cdp) 