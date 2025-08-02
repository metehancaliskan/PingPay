'use client';

import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { useAccount, useWalletClient } from 'wagmi';
import type { WalletClient } from 'viem';
import type { Hex } from 'viem';
import { updateApiClient } from '../services/api';

interface WalletContextType {
  isConnected: boolean;
  address: Hex | null;
  walletClient: WalletClient | null;
  error: string | null;
  isConnecting: boolean;
  connectWallet: () => Promise<void>;
  disconnectWallet: () => void;
}

const WalletContext = createContext<WalletContextType | undefined>(undefined);

export function WalletProvider({ children }: { children: React.ReactNode }) {
  // Use wagmi hooks for wallet state
  const { address, isConnected, isConnecting } = useAccount();
  const { data: walletClient } = useWalletClient();

  // Update API client whenever wallet client changes
  useEffect(() => {
    updateApiClient(walletClient || null);
  }, [walletClient]);

  // Memoized context value
  const value: WalletContextType = useMemo(() => ({
    isConnected,
    address: address as Hex || null,
    walletClient: walletClient || null,
    error: null, // RainbowKit handles errors internally
    isConnecting,
    connectWallet: async () => {
      // RainbowKit handles connection through its ConnectButton
      // This is a no-op since connection is handled by RainbowKit UI
    },
    disconnectWallet: () => {
      // RainbowKit handles disconnection through its ConnectButton
      // This is a no-op since disconnection is handled by RainbowKit UI
    },
  }), [isConnected, address, walletClient, isConnecting]);

  return (
    <WalletContext.Provider value={value}>
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (context === undefined) {
    throw new Error('useWallet must be used within a WalletProvider');
  }
  return context;
} 