/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['x402', 'x402-fetch', 'x402-hono'],
  
  // Configure API route body size limits (via headers in route handlers instead of next.config)
  
  // Experimental features for large file uploads
  experimental: {
    // Enable if you need to increase the default body size limit
    largePageDataBytes: 128 * 1024, // 128KB
  },

  webpack: (config) => {
    // Avoid optional dev dependency resolution error from walletconnect logger
    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      'pino-pretty': false,
    };
    return config;
  },
};

module.exports = nextConfig; 