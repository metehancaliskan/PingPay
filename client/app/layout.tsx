import type { Metadata } from 'next';
import { WalletProvider } from '@/contexts/WalletContext';
import { AssetProvider } from '@/contexts/AssetContext';
import '@/App.css';

export const metadata: Metadata = {
  title: 'X402 Browser Wallet Demo',
  description: 'A demo application for X402 browser wallet functionality',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <WalletProvider>
          <AssetProvider>
            {children}
          </AssetProvider>
        </WalletProvider>
      </body>
    </html>
  );
} 