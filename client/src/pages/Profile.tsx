'use client';

import React, { useState, useEffect } from 'react';
import { useWallet } from '../contexts/WalletContext';
import { useAssets } from '../contexts/AssetContext';
import { api } from '../services/api';
import { AssetAccessModal } from '../components/AssetAccessModal';

interface Transaction {
  id: string;
  type: 'purchase' | 'sale' | 'listing';
  asset: string;
  amount: string;
  date: string;
  status: 'completed' | 'pending' | 'failed';
}

export function Profile() {
  const { isConnected, address } = useWallet();
  const { purchasedAssets, accessAsset } = useAssets();
  const [activeSessions, setActiveSessions] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [accessingAsset, setAccessingAsset] = useState<any>(null);

  // Mock transaction history
  useEffect(() => {
    if (isConnected) {
      const mockTransactions: Transaction[] = [
        {
          id: '1',
          type: 'purchase',
          asset: 'Digital Art NFT',
          amount: '$1.00',
          date: '2024-01-15',
          status: 'completed'
        },
        {
          id: '2',
          type: 'listing',
          asset: 'Music Album',
          amount: '$2.00',
          date: '2024-01-14',
          status: 'completed'
        },
        {
          id: '3',
          type: 'purchase',
          asset: 'Premium Content Access',
          amount: '$0.50',
          date: '2024-01-13',
          status: 'completed'
        }
      ];
      setTransactions(mockTransactions);
      loadActiveSessions();
    }
  }, [isConnected]);

  const loadActiveSessions = async () => {
    setLoading(true);
    try {
      const result = await api.getActiveSessions();
      setActiveSessions(result.sessions || []);
    } catch (error) {
      console.error('Failed to load sessions:', error);
    } finally {
      setLoading(false);
    }
  };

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
          <h3>🔐 Wallet Information</h3>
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
          <h3>🎁 My Digital Assets</h3>
          {purchasedAssets.length > 0 ? (
            <div className="my-assets-grid">
              {purchasedAssets.map((asset) => (
                <div key={asset.id} className="my-asset-card">
                  <div className="asset-header">
                    <span className="asset-emoji">{asset.image}</span>
                    <div className="asset-title">
                      <h4>{asset.name}</h4>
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
          <h3>🎫 Active Sessions</h3>
          {loading ? (
            <p>Loading sessions...</p>
          ) : activeSessions.length > 0 ? (
            <div className="sessions-list">
              {activeSessions.map((session: any, index: number) => (
                <div key={session.id || index} className="session-card">
                  <div className="session-info">
                    <span className="session-type">{session.type || 'Unknown'}</span>
                    <span className="session-id">ID: {session.id}</span>
                  </div>
                  <div className="session-expires">
                    Expires: {session.expiresAt ? formatDate(session.expiresAt) : 'N/A'}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="no-data">No active sessions</p>
          )}
        </div>

        {/* Transaction History */}
        <div className="profile-section">
          <h3>📊 Transaction History</h3>
          {transactions.length > 0 ? (
            <div className="transactions-list">
              {transactions.map((transaction) => (
                <div key={transaction.id} className="transaction-card">
                  <div className="transaction-icon">
                    {getTypeIcon(transaction.type)}
                  </div>
                  <div className="transaction-details">
                    <div className="transaction-asset">{transaction.asset}</div>
                    <div className="transaction-meta">
                      <span className="transaction-type">{transaction.type}</span>
                      <span className="transaction-date">{formatDate(transaction.date)}</span>
                    </div>
                  </div>
                  <div className="transaction-amount">
                    {transaction.amount}
                  </div>
                  <div 
                    className="transaction-status"
                    style={{ color: getStatusColor(transaction.status) }}
                  >
                    {transaction.status}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="no-data">No transactions yet</p>
          )}
        </div>

        {/* Quick Actions */}
        <div className="profile-section">
          <h3>⚡ Quick Actions</h3>
          <div className="quick-actions">
            <button 
              className="action-btn"
              onClick={loadActiveSessions}
              disabled={loading}
            >
              🔄 Refresh Sessions
            </button>
            <button 
              className="action-btn"
              onClick={() => window.open('https://basescan.org/address/' + address, '_blank')}
            >
              🔍 View on Basescan
            </button>
          </div>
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