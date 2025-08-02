# PingPay Client Setup

This document outlines the setup process for the PingPay client application.

## Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- A Supabase account and project
- Wallet connectivity for x402 payments

## Installation

1. **Install dependencies:**
```bash
npm install
```

2. **Environment Variables:**
Create a `.env.local` file in the client directory with the following variables:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001
```

## Supabase Setup

### 1. Database Schema

Create the following table in your Supabase database:

```sql
-- Create products table
CREATE TABLE products (
  product_id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  seller_wallet TEXT,
  title TEXT,
  description TEXT,
  price NUMERIC,
  file_url TEXT,
  created_at TIMESTAMP DEFAULT now()
);

-- Enable Row Level Security (recommended)
ALTER TABLE products ENABLE ROW LEVEL SECURITY;

-- Create policies (adjust as needed for your use case)
CREATE POLICY "Enable read access for all users" ON products
FOR SELECT USING (true);

CREATE POLICY "Enable insert for authenticated users" ON products
FOR INSERT WITH CHECK (true);
```

### 2. Storage Setup

1. **Create Storage Bucket:**
   - Go to Storage in your Supabase dashboard
   - Create a new bucket named `product-files`
   - Make it public if you want direct file access
   - Set appropriate file size limits

2. **Storage Policies:**
```sql
-- Allow public access to view files
CREATE POLICY "Public Access" ON storage.objects FOR SELECT USING (bucket_id = 'product-files');

-- Allow authenticated users to upload files
CREATE POLICY "Allow uploads" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'product-files');
```

### 3. Additional Setup (Optional)

For enhanced security, you can:
- Set up RLS policies based on user authentication
- Add file type restrictions
- Implement file size limits
- Add virus scanning

## Features

- **Digital Product Marketplace**: Browse and purchase digital assets
- **Wallet Integration**: Connect with various Web3 wallets
- **x402 Payments**: Micropayments for accessing premium content
- **Product Listing**: Upload and sell your digital products
- **File Storage**: Secure file storage with Supabase
- **Responsive Design**: Works on desktop and mobile

## Development

```bash
npm run dev
```

The application will be available at `http://localhost:3000`.

## Production Deployment

1. Update environment variables for production
2. Ensure Supabase database and storage are properly configured
3. Set up proper authentication and security policies
4. Configure domain settings in Supabase

## Troubleshooting

### Common Issues:

1. **File Upload Fails**: 
   - Check if `product-files` bucket exists in Supabase Storage
   - Verify storage policies allow uploads
   - Check file size limits

2. **Database Insert Fails**:
   - Verify table schema matches the code
   - Check RLS policies if enabled
   - Ensure environment variables are correct

3. **Connection Issues**:
   - Verify Supabase URL and API key
   - Check network connectivity
   - Confirm wallet is connected

### File Upload Troubleshooting (Detailed)

If you're getting "object exceeded the maximum allowed size" errors for small files (< 25MB):

#### Step 1: Check if the bucket exists
1. Go to Supabase Dashboard → Storage
2. Look for a bucket named `product-files`
3. If it doesn't exist, create it:
   ```
   - Click "New bucket"
   - Name: product-files
   - Public bucket: ✅ (checked)
   - File size limit: 50000000 (50MB) or higher
   - Allowed MIME types: Leave empty for all types
   ```

#### Step 2: Verify bucket configuration
1. Click on the `product-files` bucket
2. Go to "Configuration" tab
3. Check these settings:
   - **File size limit**: Should be at least 50MB (50,000,000 bytes)
   - **Public**: Should be enabled if you want direct file access
   - **MIME types**: Should be empty (allows all types) or include your file types

#### Step 3: Check storage policies
1. Go to Authentication → Policies
2. Look for policies on `storage.objects` table
3. You should have these policies (or similar):

```sql
-- Allow public viewing of files
CREATE POLICY "Public Access" ON storage.objects
FOR SELECT USING (bucket_id = 'product-files');

-- Allow uploads to the bucket
CREATE POLICY "Allow uploads" ON storage.objects
FOR INSERT WITH CHECK (bucket_id = 'product-files');

-- Optional: Allow file updates/deletions
CREATE POLICY "Allow updates" ON storage.objects
FOR UPDATE WITH CHECK (bucket_id = 'product-files');

CREATE POLICY "Allow deletes" ON storage.objects
FOR DELETE USING (bucket_id = 'product-files');
```

#### Step 4: Test storage configuration
You can test your storage setup with this simple command in your browser console:

```javascript
// Test storage access (run this in your browser console on your app)
const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(
  'YOUR_SUPABASE_URL', 
  'YOUR_SUPABASE_ANON_KEY'
);

// List buckets
supabase.storage.listBuckets().then(console.log);

// Test upload with tiny file
const testFile = new File(['test'], 'test.txt', { type: 'text/plain' });
supabase.storage
  .from('product-files')
  .upload('test-upload.txt', testFile)
  .then(result => {
    console.log('Upload test result:', result);
    if (result.error) {
      console.error('Upload failed:', result.error);
    } else {
      console.log('Upload successful! Storage is working.');
    }
  });
```

#### Step 5: Common solutions

**If bucket doesn't exist:**
- Create it following Step 1 above

**If bucket exists but has low size limit:**
- Increase the file size limit to at least 50MB

**If you get permission errors:**
- Add the storage policies from Step 3
- Make sure your API key has storage permissions

**If you're on Supabase free tier:**
- File limit: 50MB per file
- Storage limit: 1GB total
- Consider compressing large files

**If you're still having issues:**
- Check Supabase service status
- Verify your project isn't suspended
- Contact Supabase support

For more help, check the Supabase documentation or the project repository. 