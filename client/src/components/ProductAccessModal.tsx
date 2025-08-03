'use client';

import React, { useState, useEffect } from 'react';
import { useAssets, type Asset } from '../contexts/ProductContext';

interface AssetAccessModalProps {
  asset: Asset;
  onClose: () => void;
}

export function AssetAccessModal({ asset, onClose }: AssetAccessModalProps) {
  const { getAssetContent } = useAssets();
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadContent = async () => {
      setLoading(true);
      // Simulate loading time for content
      await new Promise(resolve => setTimeout(resolve, 500));
      const assetContent = getAssetContent(asset.product_id);  // Changed from asset.id to asset.product_id
      setContent(assetContent);
      setLoading(false);
    };

    loadContent();
  }, [asset.product_id, getAssetContent]);  // Changed from asset.id

  const handleDownload = () => {
    if (!asset.file_url && !content) return;
    
    // If we have a file_url from Supabase, download directly
    if (asset.file_url) {
      const a = document.createElement('a');
      a.href = asset.file_url;
      a.download = `${asset.title}`;
      a.target = '_blank';  // Open in new tab for external URLs
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }
    
    // Fallback: create blob from content
    if (content) {
      const blob = new Blob([content], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${asset.title}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };

  const handleCopyLink = () => {
    const contentToCopy = asset.file_url || content;
    if (!contentToCopy) return;
    
    navigator.clipboard.writeText(contentToCopy).then(() => {
      alert(asset.file_url ? 'File URL copied to clipboard!' : 'Content copied to clipboard!');
    }).catch(() => {
      alert('Failed to copy content');
    });
  };

  const renderContent = () => {
    if (loading) {
      return (
        <div className="modal-loading">
          <div className="loading-spinner">🔄</div>
          <p>Loading your digital asset...</p>
        </div>
      );
    }

    if (!content && !asset.file_url) {
      return (
        <div className="modal-error">
          <p>❌ Unable to load asset content</p>
        </div>
      );
    }

    // If we have a file_url, show file info
    if (asset.file_url) {
      const fileName = asset.file_url.split('/').pop() || 'file';
      return (
        <div className="asset-content">
          <div className="file-info">
            <div className="file-preview">
              <div className="file-icon">📁</div>
              <div className="file-details">
                <h4>📎 {asset.title}</h4>
                <p className="file-name">{fileName}</p>
                <p className="file-note">Click download to save this file to your device</p>
              </div>
            </div>
            
            {asset.category === 'image' || asset.category === 'art' ? (
              <div className="image-preview">
                <img 
                  src={asset.file_url} 
                  alt={asset.title}
                  style={{ maxWidth: '100%', maxHeight: '200px', objectFit: 'contain' }}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
            ) : null}
          </div>
        </div>
      );
    }

    // Fallback content rendering for text content
    switch (asset.accessType) {
      case 'view':
        if (content && content.startsWith('http')) {
          return (
            <div className="asset-content">
              <div className="content-preview">
                {asset.category === 'art' ? (
                  <div className="image-placeholder">
                    <p>🖼️ High-resolution digital artwork</p>
                    <p className="content-note">In a real app, this would display the actual image</p>
                  </div>
                ) : (
                  <div className="text-content">
                    <p>{content}</p>
                  </div>
                )}
              </div>
            </div>
          );
        } else {
          return (
            <div className="asset-content">
              <div className="text-content">
                <p>{content}</p>
              </div>
            </div>
          );
        }
      case 'play':
        return (
          <div className="asset-content">
            <div className="game-item">
              <h3>Game Item Unlocked!</h3>
              <div className="item-details">
                <p>{content}</p>
              </div>
              <button className="use-item-btn">⚔️ Equip Item</button>
              <p className="content-note">In a real game, this would add the item to your inventory</p>
            </div>
          </div>
        );

      default:
        return (
          <div className="asset-content">
            <div className="generic-content">
              <p>{content}</p>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="asset-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{asset.title}</h2>
          <button className="close-btn" onClick={onClose}>❌</button>
        </div>

        <div className="modal-body">
          {renderContent()}
        </div>

        <div className="modal-footer">
          <div className="asset-actions">
            {(asset.file_url || content) && (
              <button className="action-btn secondary" onClick={handleCopyLink}>
                📋 {asset.file_url ? 'Copy File URL' : 'Copy Content'}
              </button>
            )}
            
            {(asset.file_url || content) && (
              <button className="action-btn secondary" onClick={handleDownload}>
                ⬇️ Download
              </button>
            )}
            
            <button className="action-btn primary" onClick={onClose}>
              ✅ Done
            </button>
          </div>
          
          <div className="access-info">
            <p className="access-note">
              💡 You own this digital asset and can access it anytime from your profile
            </p>
            {asset.telegram_username && (
              <p className="seller-contact">
                📱 Contact seller: {asset.telegram_username}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
} 