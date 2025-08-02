'use client';

import { useEffect } from 'react';
import { useWallet } from '@/contexts/WalletContext';
import { updateApiClient } from '@/services/api';
import { Header } from '@/components/Header';
import { Marketplace } from '@/pages/Marketplace';

export default function HomePage() {
  const { walletClient } = useWallet();

  // Update API client when wallet changes
  useEffect(() => {
    updateApiClient(walletClient);
  }, [walletClient]);

  return (
    <div className="app">
      <Header />
      <main className="main-content">
        <Marketplace />
      </main>
    </div>
  );
} 