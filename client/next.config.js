/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['x402', 'x402-fetch', 'x402-hono'],
  
  // Configure API route body size limits
  api: {
    bodyParser: {
      sizeLimit: '50mb', // Set to match Supabase free tier limit
    },
  },
  
  // Experimental features for large file uploads
  experimental: {
    // Enable if you need to increase the default body size limit
    largePageDataBytes: 128 * 1024, // 128KB
  },
};

module.exports = nextConfig; 