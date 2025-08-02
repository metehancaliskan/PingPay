import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import { base } from 'wagmi/chains';

export const config = getDefaultConfig({
  appName: 'PingPay x402 Wallet',
  projectId: process.env.NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID || '3fcc6bba6f1de962d911bb5b5c3dba68',
  chains: [base],
  ssr: true, // If your dApp uses server side rendering (SSR)
}); 