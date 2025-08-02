'use client';

import React, { useState, useEffect } from 'react';
import { useAssets, type Asset } from '../contexts/AssetContext';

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
      const assetContent = getAssetContent(asset.id);
      setContent(assetContent);
      setLoading(false);
    };

    loadContent();
  }, [asset.id, getAssetContent]);

  const handleDownload = () => {
    if (!content) return;
    
    // For demo purposes, create a blob and download
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${asset.name}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyLink = () => {
    if (!content) return;
    
    navigator.clipboard.writeText(content).then(() => {
      alert('Content copied to clipboard!');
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

    if (!content) {
      return (
        <div className="modal-error">
          <p>❌ Unable to load asset content</p>
        </div>
      );
    }

    switch (asset.accessType) {
      case 'view':
        if (content.startsWith('http')) {
          // It's a URL (image, etc.)
          return (
            <div className="asset-content">
              <div className="content-preview">
                {asset.category === 'art' ? (
                  <div className="image-placeholder">
                    <span className="large-emoji">{asset.image}</span>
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
          // It's text content
          return (
            <div className="asset-content">
              <div className="text-content">
                <p>{content}</p>
              </div>
            </div>
          );
        }

      case 'stream':
        return (
          <div className="asset-content">
            <div className="media-player">
              <div className="player-placeholder">
                <span className="large-emoji">{asset.image}</span>
                <p>🎵 Music Player</p>
                <div className="media-controls">
                  <button className="play-btn">▶️ Play</button>
                  <button className="pause-btn">⏸️ Pause</button>
                  <button className="stop-btn">⏹️ Stop</button>
                </div>
                <p className="content-note">In a real app, this would be an actual audio player</p>
              </div>
            </div>
          </div>
        );

      case 'play':
        return (
          <div className="asset-content">
            <div className="game-item">
              <span className="large-emoji">{asset.image}</span>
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
          <h2>{asset.name}</h2>
          <button className="close-btn" onClick={onClose}>❌</button>
        </div>

        <div className="modal-body">
          {renderContent()}
        </div>

        <div className="modal-footer">
          <div className="asset-actions">
            {asset.accessType === 'view' && (
              <button className="action-btn secondary" onClick={handleCopyLink}>
                📋 Copy Content
              </button>
            )}
            
            {(asset.accessType === 'view' || asset.accessType === 'download') && (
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
          </div>
        </div>
      </div>
    </div>
  );
} 