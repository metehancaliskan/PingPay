'use client';

import React, { useState, useEffect } from 'react';
import { useWallet } from '../contexts/WalletContext';
import { useAssets } from '../contexts/ProductContext';
import { AssetAccessModal } from '../components/ProductAccessModal';
import { api, type Purchase } from '../services/api';

interface Transaction {
  id: string;
  type: 'purchase' | 'access';
  asset: string;
  amount: string;
  date: string;
}

export function Profile() {
  const { isConnected, address } = useWallet();
  const { purchasedAssets, accessAsset } = useAssets();
  const [activeTab, setActiveTab] = useState('assets');
  const [selectedTimeframe, setSelectedTimeframe] = useState('all');
  const [accessingAsset, setAccessingAsset] = useState<any>(null);
  const [dbPurchases, setDbPurchases] = useState<Purchase[]>([]);
  const [loadingPurchases, setLoadingPurchases] = useState(false);

  // Fetch purchase history from database
  useEffect(() => {
    const fetchPurchaseHistory = async () => {
      if (!address || !isConnected) return;
      
      setLoadingPurchases(true);
      try {
        const response = await api.getPurchases(address);
        if (response.success) {
          setDbPurchases(response.purchases);
          console.log(`📄 Loaded ${response.purchases.length} purchases from database`);
        }
      } catch (error) {
        console.error('Failed to fetch purchase history:', error);
      } finally {
        setLoadingPurchases(false);
      }
    };

    fetchPurchaseHistory();
  }, [address, isConnected]);

  const handleAccessAsset = (asset: any) => {
    const purchasedAsset = accessAsset(asset.id);
    if (purchasedAsset) {
      setAccessingAsset(asset);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return '#4CAF50';
      case 'pending': return '#FF9800';
      case 'failed': return '#F44336';
      default: return '#666';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'purchase': return '🛒';
      case 'sale': return '💰';
      case 'listing': return '📝';
      default: return '📄';
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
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

  if (!isConnected) {
    return (
      <div className="profile">
        <div className="page-header">
          <h2>Profile</h2>
          <p>View your account information and activity</p>
        </div>
        <div className="connect-prompt">
          <p>🔗 Connect your wallet to view your profile</p>
        </div>
      </div>
    );
  }

  return (
    <div className="profile">
      <div className="page-header">
        <h2>Profile</h2>
        <p>Your account information and activity</p>
      </div>

      <div className="profile-content">
        {/* Wallet Info */}
        <div className="profile-section">
          <h3>Wallet Information</h3>
          <div className="wallet-info">
            <div className="info-item">
              <label>Address:</label>
              <span className="wallet-address">{address}</span>
            </div>
            <div className="info-item">
              <label>Status:</label>
              <span className="status-connected">✅ Connected</span>
            </div>
            <div className="info-item">
              <label>Network:</label>
              <span>Base Mainnet</span>
            </div>
          </div>
        </div>

        {/* My Assets */}
        <div className="profile-section">
          <h3>My Digital Products</h3>
          {purchasedAssets.length > 0 ? (
            <div className="my-assets-grid">
              {purchasedAssets.map((asset) => (
                <div key={asset.product_id} className="my-asset-card">
                  <div className="asset-header">
                    <div className="asset-title">
                      <h4>{asset.title}</h4>
                      <span className="category-tag">{asset.category}</span>
                    </div>
                  </div>
                  
                  <div className="asset-meta">
                    <div className="purchase-info">
                      <span className="purchase-date">
                        Purchased: {formatDate(asset.purchaseDate)}
                      </span>
                      <span className="access-count">
                        Accessed: {asset.accessCount} times
                      </span>
                    </div>
                    
                    <button 
                      className="access-asset-btn"
                      onClick={() => handleAccessAsset(asset)}
                    >
                      {getAccessButtonText(asset.accessType)}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="no-assets">
              <p>🛒 No digital assets purchased yet</p>
              <p>Visit the marketplace to discover amazing digital content!</p>
            </div>
          )}
        </div>

        {/* Active Sessions */}
        <div className="profile-section">
          <h3>📄 Purchase History</h3>
          {loadingPurchases ? (
            <p>Loading purchase history...</p>
          ) : dbPurchases.length > 0 ? (
            <div className="sessions-list">
              {dbPurchases.map((purchase: Purchase, index: number) => (
                <div key={purchase.purchase_id || index} className="session-card">
                  <div className="session-info">
                    <span className="session-type">Purchase</span>
                    <span className="session-id">Product ID: {purchase.product_id}</span>
                    <span className="session-date">
                      {formatDate(purchase.purchase_timestamp)}
                    </span>
                    {purchase.x402_tx_id && (
                      <span className="transaction-id">TX: {purchase.x402_tx_id}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="no-data">No purchases recorded in database yet</p>
          )}
        </div>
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