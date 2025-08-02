'use client';

import type { Metadata } from 'next';
import { WagmiProvider } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RainbowKitProvider } from '@rainbow-me/rainbowkit';
import { AssetProvider } from '@/contexts/ProductContext';
import { WalletProvider } from '@/contexts/WalletContext';
import { config } from '@/config/wagmi';
import '@rainbow-me/rainbowkit/styles.css';
import '@/App.css';

// Create a query client for React Query
const queryClient = new QueryClient();

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <title>PingPay x402 Wallet Demo</title>
        <meta name="description" content="A demo application for X402 browser wallet functionality" />
      </head>
      <body>
        <WagmiProvider config={config}>
          <QueryClientProvider client={queryClient}>
            <RainbowKitProvider>
              <WalletProvider>
                <AssetProvider>
                  {children}
                </AssetProvider>
              </WalletProvider>
            </RainbowKitProvider>
          </QueryClientProvider>
        </WagmiProvider>
      </body>
    </html>
  );
} 