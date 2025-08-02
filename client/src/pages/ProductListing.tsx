'use client';

import React, { useState } from 'react';
import { useWallet } from '../contexts/WalletContext';
import { createClient } from '../utils/supabase/client';

interface ProductForm {
  title: string;
  description: string;
  price: string;
  category: string;
  file: File | null;
  telegram_username: string;
}

export function AssetListing() {
  const { isConnected, address } = useWallet();
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [formData, setFormData] = useState<ProductForm>({
    title: '',
    description: '',
    price: '',
    category: '',
    file: null,
    telegram_username: ''
  });

  const supabase = createClient();

  const categories = [
    { value: 'Image', label: 'Image'},
    { value: 'Data', label: 'Data'},
    { value: 'AI Modal', label: 'AI Modal' },
  ];

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setFormData(prev => ({
        ...prev,
        file: null
      }));
      return;
    }

    // File size validation - checking against multiple limits
    const CLIENT_MAX_SIZE = 25 * 1024 * 1024; // 25MB for better UX
    const SUPABASE_FREE_LIMIT = 50 * 1024 * 1024; // 50MB Supabase limit
    
    if (file.size > SUPABASE_FREE_LIMIT) {
      const suggestions = [];
      
      // Provide specific suggestions based on file type
      if (file.type.startsWith('image/')) {
        suggestions.push('• Compress the image using tools like TinyPNG or reduce image quality');
        suggestions.push('• Resize the image to smaller dimensions');
        suggestions.push('• Convert to more efficient formats (WebP, AVIF)');
      } else if (file.type.startsWith('video/')) {
        suggestions.push('• Compress the video using tools like HandBrake');
        suggestions.push('• Reduce video quality, resolution, or duration');
        suggestions.push('• Convert to more efficient formats (H.264, H.265)');
      } else if (file.type.includes('pdf')) {
        suggestions.push('• Compress the PDF using online tools');
        suggestions.push('• Reduce image quality within the PDF');
        suggestions.push('• Remove unnecessary pages or content');
      } else {
        suggestions.push('• Compress the file using ZIP or other compression tools');
        suggestions.push('• Split large files into smaller parts');
        suggestions.push('• Remove unnecessary content or data');
      }
      
      const message = `File size (${formatFileSize(file.size)}) exceeds the maximum storage limit of ${formatFileSize(SUPABASE_FREE_LIMIT)}.\n\nSuggestions to reduce file size:\n${suggestions.join('\n')}\n\nPlease choose a smaller file or compress the current one.`;
      
      alert(message);
      // Reset the file input
      const fileInput = e.target as HTMLInputElement;
      fileInput.value = '';
      return;
    }
    
    // Show warning for files larger than recommended size but still uploadable
    if (file.size > CLIENT_MAX_SIZE) {
      const warningMessage = `Large file detected (${formatFileSize(file.size)}). Upload may take longer and could fail on slower connections. Recommended size: ${formatFileSize(CLIENT_MAX_SIZE)} or smaller.`;
      if (!confirm(warningMessage + '\n\nDo you want to proceed with this file?')) {
        const fileInput = e.target as HTMLInputElement;
        fileInput.value = '';
        return;
      }
    }

    setFormData(prev => ({
      ...prev,
      file
    }));
  };

  // Alternative chunked upload for very large files (100MB+)
  const uploadFileInChunks = async (file: File, productId: string): Promise<string> => {
    const CHUNK_SIZE = 6 * 1024 * 1024; // 6MB chunks
    const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
    const fileExt = file.name.split('.').pop();
    const fileName = `${productId}.${fileExt}`;
    
    // For very large files, we might need a different approach
    // This is a placeholder for when Supabase supports resumable uploads
    // For now, we'll fall back to regular upload with better error handling
    
    return uploadFile(file, productId);
  };

  const uploadFile = async (file: File, productId: string): Promise<string> => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${productId}.${fileExt}`;
    const filePath = `public/${fileName}`;

    // Check against Supabase free tier limit (50MB) before upload
    const SUPABASE_FREE_LIMIT = 50 * 1024 * 1024; // 50MB
    if (file.size > SUPABASE_FREE_LIMIT) {
      throw new Error(`File size (${formatFileSize(file.size)}) exceeds Supabase storage limit of ${formatFileSize(SUPABASE_FREE_LIMIT)}. Please compress your file or upgrade your Supabase plan.`);
    }

    console.log(`🔍 Attempting to upload file: ${file.name} (${formatFileSize(file.size)}) to ${filePath}`);

    const { data, error } = await supabase.storage
      .from('product-files')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true  // Allow overwriting existing files
      });

    if (error) {
      console.error('❌ Upload failed:', {
        message: error.message,
        details: error,
        fileName: file.name,
        fileSize: formatFileSize(file.size),
        filePath: filePath
      });
      
      // Handle specific Supabase errors with detailed diagnostics
      if (error.message.includes('exceeded the maximum allowed size') || error.message.includes('Payload too large')) {
        throw new Error(`🚫 Storage Error: File size (${formatFileSize(file.size)}) exceeds bucket limit. 
        
📋 Debug Info:
• File: ${file.name}
• Size: ${formatFileSize(file.size)}
• Path: ${filePath}
• Error: ${error.message}

🔧 Solutions:
1. Check your Supabase storage bucket settings
2. Verify the 'product-files' bucket exists and has proper size limits
3. Try compressing your file further
4. Contact support if this file should be acceptable

Raw error: ${JSON.stringify(error, null, 2)}`);
      }

      if (error.message.includes('Bucket not found') || error.message.includes('bucket does not exist')) {
        throw new Error(`🪣 Bucket Error: The 'product-files' storage bucket doesn't exist.
        
🔧 Please create it in your Supabase dashboard:
1. Go to Storage in Supabase dashboard
2. Create bucket named 'product-files'
3. Set public access and appropriate file size limits
4. Add storage policies for uploads

Error: ${error.message}`);
      }

      if (error.message.includes('permission') || error.message.includes('policy')) {
        throw new Error(`🔐 Permission Error: Not authorized to upload to storage.
        
🔧 Please check your storage policies:
1. Ensure upload policies exist for 'product-files' bucket
2. Check if RLS is properly configured
3. Verify your API keys have storage permissions

Error: ${error.message}`);
      }
      
      console.log('🔄 Trying alternative approach with simpler file naming...');
      
      // Try alternative approach with simpler file naming
      const alternativeFileName = `product_${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${fileExt}`;
      
      const { data: altData, error: altError } = await supabase.storage
        .from('product-files')
        .upload(alternativeFileName, file, {
          upsert: true
        });

      if (altError) {
        console.error('❌ Alternative upload also failed:', {
          message: altError.message,
          details: altError,
          fileName: alternativeFileName,
          fileSize: formatFileSize(file.size)
        });
        
        if (altError.message.includes('exceeded the maximum allowed size') || altError.message.includes('Payload too large')) {
          throw new Error(`🚫 Storage Configuration Issue: File size (${formatFileSize(file.size)}) exceeds your bucket's size limit.
          
📋 Your bucket appears to have a size limit smaller than ${formatFileSize(file.size)}.

🔧 Fix this by:
1. Going to Supabase Dashboard → Storage → product-files
2. Checking the "File size limit" setting
3. Increasing it to at least 50MB (or higher if you have a paid plan)
4. If the setting shows a higher limit, contact Supabase support

Technical details: ${altError.message}`);
        }
        throw new Error(`❌ Storage upload failed completely. Please check your Supabase storage configuration.
        
📋 Attempted:
• Primary path: ${filePath}
• Alternative path: ${alternativeFileName}
• File size: ${formatFileSize(file.size)}

🔧 Next steps:
1. Verify 'product-files' bucket exists
2. Check storage policies and permissions
3. Ensure bucket size limits are appropriate
4. Check Supabase project status

Last error: ${altError.message}`);
      }

      console.log('✅ Alternative upload succeeded');
      
      // Get public URL for alternative upload
      const { data: { publicUrl } } = supabase.storage
        .from('product-files')
        .getPublicUrl(alternativeFileName);

      return publicUrl;
    }

    console.log('✅ Primary upload succeeded');

    // Get the public URL
    const { data: { publicUrl } } = supabase.storage
      .from('product-files')
      .getPublicUrl(filePath);

    return publicUrl;
  };

  const insertProduct = async (productData: {
    title: string;
    description: string;
    price: number;
    seller_wallet: string;
    category: string;
    file_url?: string;
    telegram_username: string;
  }) => {
    const { data, error } = await supabase
      .from('products')
      .insert([productData])
      .select()
      .single();

    if (error) {
      throw new Error(`Database insert failed: ${error.message}`);
    }

    return data;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!isConnected) {
      alert('Please connect your wallet first');
      return;
    }

    if (!address) {
      alert('Wallet not properly connected. Please reconnect your wallet.');
      return;
    }

    if (!formData.title || !formData.description || !formData.price || !formData.category || !formData.file || !formData.telegram_username) {
      alert('Please fill in all fields including your Telegram username');
      return;
    }

    // Validate Telegram username format (basic validation)
    if (!formData.telegram_username.match(/^@?[a-zA-Z0-9_]{5,32}$/)) {
      alert('Please enter a valid Telegram username (5-32 characters, letters, numbers, and underscores only)');
      return;
    }

    setLoading(true);
    setUploadProgress(0);

    try {
      // Generate a temporary product ID for file naming
      const tempProductId = `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      setUploadProgress(25);
      
      // Upload file to Supabase Storage
      const fileUrl = await uploadFile(formData.file, tempProductId);
      
      setUploadProgress(50);

      // Prepare product data
      const productData = {
        title: formData.title,
        description: formData.description,
        price: parseFloat(formData.price),
        seller_wallet: address!,
        category: formData.category,
        file_url: fileUrl,
        telegram_username: formData.telegram_username.startsWith('@') ? formData.telegram_username : `@${formData.telegram_username}`
      };

      setUploadProgress(75);

      // Insert product into database
      const result = await insertProduct(productData);

      setUploadProgress(100);

      alert(`Product "${formData.title}" listed successfully! Product ID: ${result.product_id}`);
      
      // Reset form
      setFormData({
        title: '',
        description: '',
        price: '',
        category: '',
        file: null,
        telegram_username: ''
      });

      // Reset file input
      const fileInput = document.getElementById('file') as HTMLInputElement;
      if (fileInput) {
        fileInput.value = '';
      }

    } catch (error) {
      console.error('Product listing failed:', error);
      
      // Run diagnostics if it's a storage error
      if (error instanceof Error && error.message.includes('Storage')) {
        console.log('🔧 Running storage diagnostics...');
        await diagnoseBucketConfiguration();
      }
      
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
                <input
                  type="text"
                  id="title"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  placeholder="Enter product title"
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
                  placeholder="Describe your digital product"
                  rows={4}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="category">Category *</label>
                <select
                  id="category"
                  name="category"
                  value={formData.category}
                  onChange={handleInputChange}
                  required
                >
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

              <div className="form-group">
                <label htmlFor="file">Digital File *</label>
                <input
                  type="file"
                  id="file"
                  name="file"
                  onChange={handleFileChange}
                  accept="*/*"
                  required
                />
                {formData.file && (
                  <div className="file-info">
                    <p>📁 {formData.file.name}</p>
                    <p>📊 {formatFileSize(formData.file.size)}</p>
                    <p>🏷️ {formData.file.type || 'Unknown type'}</p>
                    {formData.file.size > 50 * 1024 * 1024 && (
                      <p style={{color: 'red'}}>⚠️ File too large! Maximum size: 50MB</p>
                    )}
                    {formData.file.size > 25 * 1024 * 1024 && formData.file.size <= 50 * 1024 * 1024 && (
                      <p style={{color: 'orange'}}>⚠️ Large file - upload may take longer</p>
                    )}
                  </div>
                )}
                <p className="file-size-hint">Maximum file size: 50MB (Recommended: 25MB or smaller for faster uploads)</p>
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

              {uploadProgress > 0 && uploadProgress < 100 && (
                <div className="upload-progress">
                  <div className="progress-bar">
                    <div 
                      className="progress-fill" 
                      style={{width: `${uploadProgress}%`}}
                    ></div>
                  </div>
                  <p>Uploading... {uploadProgress}%</p>
                </div>
              )}



              <div className="form-actions">
                <button 
                  type="submit" 
                  className="list-asset-btn"
                  disabled={loading}
                >
                  {loading ? 'Creating Listing...' : 'List Product'}
                </button>
                
                <button 
                  type="button" 
                  className="diagnostic-btn"
                  onClick={async () => {
                    console.log('🔧 Manual storage diagnostic requested...');
                    const result = await diagnoseBucketConfiguration();
                    if (result) {
                      alert('✅ Storage configuration looks good!');
                    } else {
                      alert('❌ Storage configuration issues detected. Check the console for details.');
                    }
                  }}
                  disabled={loading}
                  style={{
                    marginTop: '10px',
                    background: '#6b7280',
                    color: 'white',
                    padding: '8px 16px',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontSize: '14px'
                  }}
                >
                  🔍 Test Storage
                </button>
              </div>
            </form>
          </div>

          <div className="preview-container">
            <h3>Preview</h3>
            <div className="asset-preview">
              <div className="preview-info">
                <h4>{formData.title || 'Product Title'}</h4>
                <p>{formData.description || 'Product description will appear here...'}</p>
                <div className="preview-details">
                  <span className="preview-price">${formData.price || '0.00'}</span>
                  <span className="preview-seller">By: {address?.slice(0, 6)}...{address?.slice(-4)}</span>
                </div>
                {formData.file && (
                  <div className="preview-file">
                    <p>📎 File: {formData.file.name}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
} 