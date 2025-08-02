'use client';

import React, { useState, useEffect } from 'react';
import { useWallet } from '../contexts/WalletContext';
import { useAssets, type Asset } from '../contexts/AssetContext';
import { api } from '../services/api';
import { AssetAccessModal } from '../components/AssetAccessModal';

export function Marketplace() {
  const { isConnected, address } = useWallet();
  const { purchaseAsset, isPurchased, accessAsset } = useAssets();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(false);
  const [accessingAsset, setAccessingAsset] = useState<Asset | null>(null);

  // Mock assets data with enhanced structure
  useEffect(() => {
    const mockAssets: Asset[] = [
      {
        id: '1',
        name: 'Digital Art NFT',
        description: 'Beautiful digital artwork created by renowned artist',
        price: '$0.10',
        image: '🎨',
        seller: '0x1234...5678',
        category: 'art',
        accessType: 'view'
      },
      {
        id: '2',
        name: 'Premium Content Access',
        description: '24-hour access to exclusive premium content',
        price: '$0.50',
        image: '📚',
        seller: '0x2345...6789',
        category: 'content',
        accessType: 'view'
      },
      {
        id: '3',
        name: 'Music Album',
        description: 'Latest album from emerging artist',
        price: '$2.00',
        image: '🎵',
        seller: '0x3456...7890',
        category: 'music',
        accessType: 'stream'
      },
      {
        id: '4',
        name: 'Game Item',
        description: 'Rare in-game weapon with special abilities',
        price: '$0.75',
        image: '⚔️',
        seller: '0x4567...8901',
        category: 'gaming',
        accessType: 'play'
      }
    ];
    setAssets(mockAssets);
  }, []);

  const handlePurchase = async (asset: Asset) => {
    if (!isConnected) {
      alert('Please connect your wallet first');
      return;
    }

    if (!address) {
      alert('Wallet not properly connected. Please reconnect your wallet.');
      return;
    }

    setLoading(true);
    try {
      console.log('🔄 Starting purchase for asset:', asset.name);
      console.log('💰 Wallet connected:', address);
      
      // Use the existing payment API for demo purposes
      const result = await api.purchaseOneTimeAccess();
      
      // Record the purchase in our asset context
      purchaseAsset(asset, result.sessionId);
      
      alert(`Successfully purchased ${asset.name}! You can now access it.`);
    } catch (error) {
      console.error('Purchase failed:', error);
      alert('Purchase failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleAccess = (asset: Asset) => {
    const purchasedAsset = accessAsset(asset.id);
    if (purchasedAsset) {
      setAccessingAsset(asset);
    } else {
      alert('Asset not found in your collection.');
    }
  };

  const getActionButton = (asset: Asset) => {
    const owned = isPurchased(asset.id);
    
    if (owned) {
      return (
        <button 
          className="access-btn"
          onClick={() => handleAccess(asset)}
        >
          {getAccessButtonText(asset.accessType)}
        </button>
      );
    }

    return (
      <button 
        className="purchase-btn"
        onClick={() => handlePurchase(asset)}
        disabled={!isConnected || loading}
      >
        {loading ? 'Processing...' : 'Purchase'}
      </button>
    );
  };

  const getAccessButtonText = (accessType: string) => {
    switch (accessType) {
      case 'view': return '👁️ View';
      case 'download': return '⬇️ Download';
      case 'stream': return '▶️ Play';
      case 'play': return '🎮 Use';
      default: return '🔓 Access';
    }
  };

  return (
    <div className="marketplace">
      <div className="page-header">
        <h2>Marketplace</h2>
        <p>Discover and purchase digital assets</p>
      </div>

      {!isConnected && (
        <div className="connect-prompt">
          <p>🔗 Connect your wallet to start purchasing assets</p>
        </div>
      )}

      <div className="assets-grid">
        {assets.map((asset) => {
          const owned = isPurchased(asset.id);
          
          return (
            <div key={asset.id} className={`asset-card ${owned ? 'owned' : ''}`}>
              {owned && <div className="ownership-badge">✅ Owned</div>}
              
              <div className="asset-image">
                <span className="asset-emoji">{asset.image}</span>
              </div>
              
              <div className="asset-info">
                <h3>{asset.name}</h3>
                <p className="asset-description">{asset.description}</p>
                
                <div className="asset-details">
                  <span className="asset-price">{asset.price}</span>
                  <span className="asset-seller">By: {asset.seller}</span>
                </div>
                
                <div className="asset-category">
                  <span className="category-tag">{asset.category}</span>
                </div>
                
                {getActionButton(asset)}
              </div>
            </div>
          );
        })}
      </div>

      {/* Asset Access Modal */}
      {accessingAsset && (
        <AssetAccessModal
          asset={accessingAsset}
          onClose={() => setAccessingAsset(null)}
        />
      )}
    </div>
  );
} 