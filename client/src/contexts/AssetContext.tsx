'use client';

import React, { createContext, useContext, useState, useCallback } from 'react';
import { useWallet } from './WalletContext';

export interface Asset {
  id: string;
  name: string;
  description: string;
  price: string;
  image: string;
  seller: string;
  category: string;
  content?: string; // The actual digital content/access URL
  accessType: 'view' | 'download' | 'stream' | 'play';
}

export interface PurchasedAsset extends Asset {
  purchaseId: string;
  purchaseDate: string;
  accessCount: number;
  lastAccessed?: string;
}

interface AssetContextType {
  purchasedAssets: PurchasedAsset[];
  purchaseAsset: (asset: Asset, sessionId: string) => void;
  isPurchased: (assetId: string) => boolean;
  accessAsset: (assetId: string) => PurchasedAsset | null;
  getAssetContent: (assetId: string) => string | null;
}

const AssetContext = createContext<AssetContextType | undefined>(undefined);

// Mock digital content for different asset types
const mockAssetContent: Record<string, string> = {
  '1': 'https://example.com/digital-art-nft.jpg', // Digital Art
  '2': 'Welcome to your premium content! This exclusive article contains insights about blockchain technology and the future of digital payments.',
  '3': 'https://example.com/music-album.mp3',
  '4': 'You have unlocked the Legendary Sword! +50 Attack, +25 Magic Resistance',
};

export function AssetProvider({ children }: { children: React.ReactNode }) {
  const { address } = useWallet();
  const [purchasedAssets, setPurchasedAssets] = useState<PurchasedAsset[]>([]);

  const purchaseAsset = useCallback((asset: Asset, sessionId: string) => {
    if (!address) return;

    const purchasedAsset: PurchasedAsset = {
      ...asset,
      purchaseId: sessionId,
      purchaseDate: new Date().toISOString(),
      accessCount: 0,
      content: mockAssetContent[asset.id] || `Digital content for ${asset.name}`,
    };

    setPurchasedAssets(prev => {
      // Remove if already exists (shouldn't happen, but just in case)
      const filtered = prev.filter(p => p.id !== asset.id);
      return [...filtered, purchasedAsset];
    });
  }, [address]);

  const isPurchased = useCallback((assetId: string) => {
    return purchasedAssets.some(asset => asset.id === assetId);
  }, [purchasedAssets]);

  const accessAsset = useCallback((assetId: string) => {
    const asset = purchasedAssets.find(a => a.id === assetId);
    if (!asset) return null;

    // Update access count and last accessed time
    setPurchasedAssets(prev => 
      prev.map(a => 
        a.id === assetId 
          ? { ...a, accessCount: a.accessCount + 1, lastAccessed: new Date().toISOString() }
          : a
      )
    );

    return asset;
  }, [purchasedAssets]);

  const getAssetContent = useCallback((assetId: string) => {
    const asset = purchasedAssets.find(a => a.id === assetId);
    return asset?.content || null;
  }, [purchasedAssets]);

  const value: AssetContextType = {
    purchasedAssets,
    purchaseAsset,
    isPurchased,
    accessAsset,
    getAssetContent,
  };

  return (
    <AssetContext.Provider value={value}>
      {children}
    </AssetContext.Provider>
  );
}

export function useAssets() {
  const context = useContext(AssetContext);
  if (context === undefined) {
    throw new Error('useAssets must be used within an AssetProvider');
  }
  return context;
} 