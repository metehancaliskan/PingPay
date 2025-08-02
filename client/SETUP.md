# x402 Next.js Middleware Setup

## ✅ Fixed Issues

1. **Server dependency issue**: Fixed the broken `facilitator` import
2. **Next.js middleware**: Created proper x402 payment middleware for Next.js
3. **API routes**: Added working API endpoints with x402 payments

## 🚀 Quick Start

### 1. Environment Setup

Create `client/.env.local`:
```env
NEXT_PUBLIC_WALLET_ADDRESS=0x_YOUR_WALLET_ADDRESS_HERE
NEXT_PUBLIC_API_BASE_URL=http://localhost:3000
NEXT_PUBLIC_NETWORK=base
```

### 2. Install Dependencies

```bash
cd client
npm install
```

### 3. Run the Next.js App

```bash
cd client
npm run dev
```

Your app will run on `http://localhost:3000` with x402 middleware active.

## 📋 Payment Endpoints

| Endpoint | Method | Price | Description |
|----------|--------|-------|-------------|
| `/api/weather` | GET | $0.001 | Weather data |
| `/api/premium-data` | GET | $0.01 | Premium analytics |
| `/api/pay/session` | POST | $1.00 | 24-hour session |
| `/api/pay/onetime` | POST | $0.10 | One-time access |

## 🔧 How It Works

1. **Middleware**: `client/middleware.ts` intercepts API calls
2. **Payment Check**: x402 validates payment before allowing access
3. **API Routes**: Next.js API routes in `client/app/api/` handle requests
4. **Client Code**: Use `api.getWeatherData()` etc. to trigger payments

## 🧪 Testing

```javascript
// In your React component
import { api } from '@/services/api';

// This will trigger a $0.001 payment
const weatherData = await api.getWeatherData();

// This will trigger a $1.00 payment
const session = await api.purchase24HourSession();
```

## ⚠️ Important Notes

- Replace `0x_YOUR_WALLET_ADDRESS_HERE` with your actual wallet address
- Make sure your wallet is connected via the WalletConnect component
- The middleware only applies to `/api/*` routes
- Use the base network for testing (or change to mainnet for production)

## 🔄 Alternative: Keep Hono Server

If you want to keep using the Hono server instead:
1. The server dependency issue is now fixed
2. Change `API_BASE_URL` back to `http://localhost:3001`
3. Run both server and client: `npm run dev` from root

Your x402 payment requests should now work! 🎉 