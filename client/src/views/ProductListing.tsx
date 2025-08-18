'use client';

import React, { useState } from 'react';
import { useWallet } from '@/contexts/WalletContext';
import { api, type ProductListingData } from '@/services/api';
import { createClient } from '@/utils/supabase/client';

interface ProductForm {
  title: string;
  description: string;
  price: string;
  category: string;
  file: File | null;
  telegram_username: string;
}

export default function AssetListing() {
  const { isConnected, address } = useWallet();
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [formData, setFormData] = useState<ProductForm>({
    title: '',
    description: '',
    price: '',
    category: '',
    file: null,
    telegram_username: '',
  });

  const supabase = createClient();

  const categories = [
    { value: 'Image', label: 'Image' },
    { value: 'Data', label: 'Data' },
    { value: 'AI Modal', label: 'AI Modal' },
  ];

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setFormData((prev) => ({ ...prev, file: null }));
      return;
    }

    const CLIENT_MAX_SIZE = 25 * 1024 * 1024; // 25MB
    const SUPABASE_FREE_LIMIT = 50 * 1024 * 1024; // 50MB

    if (file.size > SUPABASE_FREE_LIMIT) {
      alert('File exceeds Supabase storage free-tier limit (50MB).');
      (e.target as HTMLInputElement).value = '';
      return;
    }

    if (file.size > CLIENT_MAX_SIZE) {
      if (!confirm('Large file. Upload may take longer. Proceed?')) {
        (e.target as HTMLInputElement).value = '';
        return;
      }
    }

    setFormData((prev) => ({ ...prev, file }));
  };

  const uploadFile = async (file: File, productId: string): Promise<string> => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${productId}.${fileExt}`;
    const filePath = `public/${fileName}`;

    const { data, error } = await supabase.storage
      .from('product-files')
      .upload(filePath, file, { cacheControl: '3600', upsert: true });

    if (error) {
      throw new Error(error.message);
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from('product-files').getPublicUrl(filePath);

    return publicUrl;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConnected || !address) {
      alert('Please connect your wallet first');
      return;
    }
    if (!formData.title || !formData.description || !formData.price || !formData.category || !formData.file || !formData.telegram_username) {
      alert('Please fill in all fields');
      return;
    }

    // Basic Telegram username validation (5-32 chars, letters/numbers/underscore, optional leading @)
    if (!/^@?[a-zA-Z0-9_]{5,32}$/.test(formData.telegram_username)) {
      alert('Please enter a valid Telegram username (5-32 chars, letters/numbers/underscore)');
      return;
    }

    setLoading(true);
    setUploadProgress(0);

    try {
      const tempProductId = `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      setUploadProgress(25);
      const fileUrl = await uploadFile(formData.file, tempProductId);
      setUploadProgress(50);

      const productData: ProductListingData = {
        title: formData.title,
        description: formData.description,
        price: parseFloat(formData.price),
        seller_wallet: address!,
        category: formData.category,
        file_url: fileUrl,
        telegram_username: formData.telegram_username.startsWith('@') ? formData.telegram_username : `@${formData.telegram_username}`,
      };

      setUploadProgress(75);
      const result = await api.createProductListing(productData);
      setUploadProgress(100);

      alert(`Product "${formData.title}" listed successfully! Product ID: ${result.product.id}`);
      setFormData({ title: '', description: '', price: '', category: '', file: null, telegram_username: '' });
      const fileInput = document.getElementById('file') as HTMLInputElement;
      if (fileInput) fileInput.value = '';
    } catch (error) {
      alert(`Failed to list product: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setLoading(false);
      setUploadProgress(0);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="asset-listing">
      <div className="page-header">
        <h2>List Your Digital Product</h2>
        <p>Create a new listing for your digital product</p>
      </div>
      {!isConnected ? (
        <div className="connect-prompt">
          <p>🔗 Connect your wallet to list products</p>
        </div>
      ) : (
        <div className="listing-container">
          <div className="listing-form-container">
            <form onSubmit={handleSubmit} className="listing-form">
              <div className="form-group">
                <label htmlFor="title">Product Title *</label>
                <input type="text" id="title" name="title" value={formData.title} onChange={handleInputChange} placeholder="Enter product title" required />
              </div>
              <div className="form-group">
                <label htmlFor="description">Description *</label>
                <textarea id="description" name="description" value={formData.description} onChange={handleInputChange} placeholder="Describe your digital product" rows={4} required />
              </div>
              <div className="form-group">
                <label htmlFor="category">Category *</label>
                <select id="category" name="category" value={formData.category} onChange={handleInputChange} required>
                  <option value="">Select a category</option>
                  {categories.map((category) => (
                    <option key={category.value} value={category.value}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="price">Price (USD) *</label>
                <input type="number" id="price" name="price" value={formData.price} onChange={handleInputChange} placeholder="0.00" min="0" step="0.01" required />
              </div>

              <div className="form-group">
                <label htmlFor="telegram_username">Your Telegram Username *</label>
                <input
                  type="text"
                  id="telegram_username"
                  name="telegram_username"
                  value={formData.telegram_username}
                  onChange={handleInputChange}
                  placeholder="Enter your Telegram username (e.g., @username)"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="file">Digital File *</label>
                <input type="file" id="file" name="file" onChange={handleFileChange} accept="*/*" required />
                {formData.file && (
                  <div className="file-info">
                    <p>📁 {formData.file.name}</p>
                    <p>📊 {formatFileSize(formData.file.size)}</p>
                    <p>🏷️ {formData.file.type || 'Unknown type'}</p>
                  </div>
                )}
                <p className="file-size-hint">Maximum file size: 50MB (Recommended: 25MB or smaller for faster uploads)</p>
              </div>
              <div className="form-actions">
                <button type="submit" className="list-asset-btn" disabled={loading}>
                  {loading ? 'Creating Listing...' : 'List Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
