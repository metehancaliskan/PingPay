'use client';

import React, { useState, useEffect } from 'react';
import { useWallet } from '../contexts/WalletContext';
import { useAssets, type Asset } from '../contexts/ProductContext';
import { api } from '../services/api';
import { AssetAccessModal } from '../components/ProductAccessModal';
import { createClient } from '../utils/supabase/client';

export function Marketplace() {
  const { isConnected, address } = useWallet();
  const { purchaseAsset, isPurchased, accessAsset } = useAssets();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(false);
  const [accessingAsset, setAccessingAsset] = useState<Asset | null>(null);
  const [fetchingProducts, setFetchingProducts] = useState(true);

  // Fetch products from Supabase
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setFetchingProducts(true);
        const supabase = createClient();
        
        const { data: products, error } = await supabase
          .from('products')
          .select('*')
          .order('created_at', { ascending: false });

        if (error) {
          console.error('Error fetching products:', error);
          alert('Failed to load products from database');
          return;
        }

        // Map database products to Asset interface
        const mappedAssets: Asset[] = products.map(product => ({
          product_id: product.product_id,
          title: product.title,
          description: product.description,
          price: product.price,
          seller_wallet: product.seller_wallet,
          category: product.category || 'data',
          file_url: product.file_url,
          telegram_username: product.telegram_username || '@unknown',
          created_at: product.created_at,
          accessType: getAccessTypeFromCategory(product.category || 'data')
        }));

        setAssets(mappedAssets);
        console.log(`✅ Loaded ${mappedAssets.length} products from database`);
      } catch (error) {
        console.error('Failed to fetch products:', error);
        alert('Failed to load products. Please try again.');
      } finally {
        setFetchingProducts(false);
      }
    };

    fetchProducts();
  }, []);

  // Determine access type based on category
  const getAccessTypeFromCategory = (category: string): 'view' | 'download' | 'stream' | 'play' => {
    switch (category.toLowerCase()) {
      case 'music': return 'stream';
      case 'game': return 'play';
      case 'art':
      case 'image': return 'view';
      default: return 'download';
    }
  };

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
      console.log('🔄 Starting purchase for asset:', asset.title);
      console.log('💰 Wallet connected:', address);
      
      // Send purchase data directly to the payment endpoint
      const result = await api.purchaseOneTimeAccess({
        buyer_wallet: address,
        product_id: asset.product_id,
      });
      
      console.log('✅ Payment completed:', result);
      
      // Record the purchase in our asset context
      purchaseAsset(asset, result.sessionId);
      
      alert(`Successfully purchased ${asset.title}! You can now access it.`);
    } catch (error) {
      console.error('Purchase failed:', error);
      alert('Purchase failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleAccess = (asset: Asset) => {
    const purchasedAsset = accessAsset(asset.product_id);
    if (purchasedAsset) {
      setAccessingAsset(asset);
    } else {
      alert('Asset not found in your collection.');
    }
  };

  const getActionButton = (asset: Asset) => {
    const owned = isPurchased(asset.product_id);
    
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

      {fetchingProducts ? (
        <div className="loading-container">
          <div className="loading-spinner">🔄</div>
          <p>Loading products from database...</p>
        </div>
      ) : assets.length === 0 ? (
        <div className="empty-state">
          <p>📭 No products available yet. Be the first to list a product!</p>
        </div>
      ) : (
        <div className="assets-grid">
          {assets.map((asset) => {
            const owned = isPurchased(asset.product_id);
            
            return (
              <div key={asset.product_id} className={`asset-card ${owned ? 'owned' : ''}`}>
                {owned && <div className="ownership-badge">✅ Owned</div>}
                
                <div className="asset-info">
                  <h3>{asset.title}</h3>
                  <p className="asset-description">{asset.description}</p>
                  
                  <div className="asset-details">
                    <span className="asset-price">${asset.price.toFixed(2)}</span>
                    <span className="asset-seller">By: {asset.seller_wallet.slice(0, 8)}...</span>
                  </div>
                  
                  <div className="asset-category">
                    <span className="category-tag">{asset.category}</span>
                    {asset.telegram_username && (
                      <span className="telegram-contact">📱 {asset.telegram_username}</span>
                    )}
                  </div>
                  
                  {getActionButton(asset)}
                </div>
              </div>
            );
          })}
        </div>
      )}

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