'use client';

import React, { useState } from 'react';
import { useWallet } from '../contexts/WalletContext';
import { api } from '../services/api';

interface AssetForm {
  name: string;
  description: string;
  price: string;
  category: string;
  image: string;
}

export function AssetListing() {
  const { isConnected, address } = useWallet();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<AssetForm>({
    name: '',
    description: '',
    price: '',
    category: 'art',
    image: '🎨'
  });

  const categories = [
    { value: 'art', label: 'Digital Art', emoji: '🎨' },
    { value: 'music', label: 'Music', emoji: '🎵' },
    { value: 'content', label: 'Content', emoji: '📚' },
    { value: 'gaming', label: 'Gaming', emoji: '⚔️' },
    { value: 'collectible', label: 'Collectible', emoji: '💎' },
    { value: 'other', label: 'Other', emoji: '📦' }
  ];

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    // Update emoji when category changes
    if (name === 'category') {
      const category = categories.find(cat => cat.value === value);
      setFormData(prev => ({
        ...prev,
        image: category?.emoji || '📦'
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!isConnected) {
      alert('Please connect your wallet first');
      return;
    }

    if (!formData.name || !formData.description || !formData.price) {
      alert('Please fill in all required fields');
      return;
    }

    setLoading(true);
    try {
      // For demo purposes, we'll use the session purchase API to simulate listing fee
      const result = await api.purchaseOneTimeAccess();
      alert(`Asset "${formData.name}" listed successfully! Listing ID: ${result.sessionId}`);
      
      // Reset form
      setFormData({
        name: '',
        description: '',
        price: '',
        category: 'art',
        image: '🎨'
      });
    } catch (error) {
      console.error('Listing failed:', error);
      alert('Failed to list asset. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="asset-listing">
      <div className="page-header">
        <h2>List Your Asset</h2>
        <p>Create a new listing for your digital asset</p>
      </div>

      {!isConnected ? (
        <div className="connect-prompt">
          <p>🔗 Connect your wallet to list assets</p>
        </div>
      ) : (
        <div className="listing-container">
          <div className="listing-form-container">
            <form onSubmit={handleSubmit} className="listing-form">
              <div className="form-group">
                <label htmlFor="name">Asset Name *</label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="Enter asset name"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="description">Description *</label>
                <textarea
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Describe your asset"
                  rows={4}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="category">Category</label>
                <select
                  id="category"
                  name="category"
                  value={formData.category}
                  onChange={handleInputChange}
                >
                  {categories.map(cat => (
                    <option key={cat.value} value={cat.value}>
                      {cat.emoji} {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="price">Price (USD) *</label>
                <input
                  type="number"
                  id="price"
                  name="price"
                  value={formData.price}
                  onChange={handleInputChange}
                  placeholder="0.00"
                  min="0"
                  step="0.01"
                  required
                />
              </div>

              <div className="listing-fee-info">
                <p>💡 Listing fee: $0.10 (paid via x402)</p>
              </div>

              <button 
                type="submit" 
                className="list-asset-btn"
                disabled={loading}
              >
                {loading ? 'Creating Listing...' : 'List Asset'}
              </button>
            </form>
          </div>

          <div className="preview-container">
            <h3>Preview</h3>
            <div className="asset-preview">
              <div className="preview-image">
                <span className="preview-emoji">{formData.image}</span>
              </div>
              <div className="preview-info">
                <h4>{formData.name || 'Asset Name'}</h4>
                <p>{formData.description || 'Asset description will appear here...'}</p>
                <div className="preview-details">
                  <span className="preview-price">${formData.price || '0.00'}</span>
                  <span className="preview-seller">By: {address?.slice(0, 6)}...{address?.slice(-4)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
} 