'use client';

import React, { useState, useEffect } from 'react';
import { useWallet } from '../contexts/WalletContext';
import { useAssets, type Asset } from '../contexts/ProductContext';
import { api, type Product } from '../services/api';
import { AssetAccessModal } from '../components/ProductAccessModal';
import { createClient } from '../utils/supabase/client';

export function Marketplace() {
  const { isConnected, address } = useWallet();
  const { purchaseAsset, isPurchased, accessAsset } = useAssets();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(false);
  const [accessingAsset, setAccessingAsset] = useState<Asset | null>(null);
  const [fetchingProducts, setFetchingProducts] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [viewingDetails, setViewingDetails] = useState<string | null>(null);
  

  // Fetch products from API
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setFetchingProducts(true);
        
        // Use the new API endpoint instead of direct Supabase call
        const response = await api.getProducts({
          category: selectedCategory || undefined, // Only include category if selected
          limit: 50, // Load first 50 products
          offset: 0
        });

        if (!response.success) {
          console.error('Error fetching products:', response.error);
          alert('Failed to load products from server');
          return;
        }

        // Map API products to Asset interface
        const mappedAssets: Asset[] = response.products.map((product: Product) => ({
          product_id: product.product_id,
          title: product.title,
          description: product.description,
          price: product.price,
          seller_wallet: product.seller_wallet,
          category: product.category || 'data',
          file_url: product.file_url,
          telegram_username: product.telegram_username || '@unknown',
          created_at: product.created_at,
        }));

        setAssets(mappedAssets);
        console.log(`✅ Loaded ${mappedAssets.length} products from API`);
        console.log('🔍 First product details:', mappedAssets[0]);
      } catch (error) {
        console.error('Failed to fetch products:', error);
        alert('Failed to load products. Please try again.');
      } finally {
        setFetchingProducts(false);
      }
    };

    fetchProducts();
  }, [selectedCategory]);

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
      console.log('💰 Product price: $' + asset.price);
      console.log('🔍 Asset product_id:', asset.product_id, 'type:', typeof asset.product_id);
      
      // Use the new dynamic pricing endpoint
      const result = await api.purchaseProduct(asset.product_id, {
        buyer_wallet: address,
        // Payment will go to seller's wallet automatically
      });

      console.log('✅ Payment completed:', result);
      
      // Record the purchase in our asset context
      purchaseAsset(asset, result.sessionId);
      
      alert(`Successfully purchased ${asset.title} for $${asset.price}! You now have 24-hour access.`);
    } catch (error) {
      console.error('Purchase failed:', error);
      alert(`Purchase failed: ${error instanceof Error ? error.message : 'Unknown error'}. Please try again.`);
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

  const handleViewDetails = async (productId: string) => {
    try {
      console.log('🔍 handleViewDetails called with productId:', productId, 'type:', typeof productId);
      setViewingDetails(productId);
      const response = await api.getProductDetails(productId);
      
      if (response.success) {
        const product = response.product;
        alert(`Product Details:
        
Title: ${product.title}
Description: ${product.description}
Price: $${product.price}
Category: ${product.category}
Seller: ${product.seller_wallet.slice(0, 10)}...
Contact: ${product.telegram_username}
Created: ${new Date(product.created_at).toLocaleDateString()}`);
      } else {
        alert('Failed to load product details');
      }
    } catch (error) {
      console.error('Failed to fetch product details:', error);
      alert('Failed to load product details');
    } finally {
      setViewingDetails(null);
    }
  };

  const getActionButton = (asset: Asset) => {
    const owned = isPurchased(asset.product_id);
    const isViewingThis = viewingDetails === asset.product_id;
    
    return (
      <div className="action-buttons">
        <button 
          className="details-btn"
          onClick={() => handleViewDetails(asset.product_id)}
          disabled={isViewingThis}
        >
          {isViewingThis ? 'Loading...' : 'View Details'}
        </button>
        
        {owned ? (
          <button 
            className="access-btn"
            onClick={() => handleAccess(asset)}
          >
            Access Product
          </button>
        ) : (
          <button 
            className="purchase-btn"
            onClick={() => handlePurchase(asset)}
            disabled={!isConnected || loading}
          >
            {loading ? 'Processing...' : `Purchase $${asset.price}`}
          </button>
        )}
      </div>
    );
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

      {/* Category Filter */}
      <div className="filter-section">
        <label htmlFor="category-filter">Filter by Category:</label>
        <select
          id="category-filter"
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="category-filter"
        >
          <option value="">All Categories</option>
          <option value="Image">Image</option>
          <option value="Data">Data</option>
          <option value="AI Modal">AI Modal</option>
        </select>
      </div>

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