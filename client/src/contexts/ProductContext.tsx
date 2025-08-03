'use client';

import React, { createContext, useContext, useState, useCallback } from 'react';
import { useWallet } from './WalletContext';

export interface Asset {
  product_id: string;  // Changed from id to product_id to match Supabase schema
  title: string;
  description: string;
  price: number;
  file_url?: string;
  seller_wallet: string;
  category: string;
  telegram_username: string;
  created_at?: string;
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
  accessAsset: (assetId: string) => string | null;
  getAssetContent: (assetId: string) => string | null;
}

const AssetContext = createContext<AssetContextType | undefined>(undefined);


export function AssetProvider({ children }: { children: React.ReactNode }) {
  const { address } = useWallet();
  const [purchasedAssets, setPurchasedAssets] = useState<PurchasedAsset[]>([]);
  const [assetContent, setAssetContent] = useState<Record<string, string>>({});

  const purchaseAsset = useCallback((asset: Asset, sessionId: string) => {
    const purchasedAsset: PurchasedAsset = {
      ...asset,
      purchaseId: sessionId,
      purchaseDate: new Date().toISOString(),
      accessCount: 0,
      lastAccessed: undefined,
    };
    
    setPurchasedAssets(prev => [...prev, purchasedAsset]);
    
    // Store the asset content for access (now using file_url if available)
    const content = asset.file_url || `Digital content for ${asset.title}`;
    setAssetContent(prev => ({
      ...prev,
      [asset.product_id]: content  // Changed from asset.id to asset.product_id
    }));
  }, []);

  const isPurchased = useCallback((assetId: string) => {
    return purchasedAssets.some(asset => asset.product_id === assetId);  // Changed from id to product_id
  }, [purchasedAssets]);

  const accessAsset = useCallback((assetId: string): string | null => {
    const purchased = purchasedAssets.find(asset => asset.product_id === assetId);  // Changed from id to product_id
    if (!purchased) return null;
    
    // Return the stored content or file URL
    return assetContent[assetId] || purchased.file_url || null;
  }, [purchasedAssets, assetContent]);

  const getAssetContent = useCallback((assetId: string) => {
    return assetContent[assetId] || null;
  }, [assetContent]);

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