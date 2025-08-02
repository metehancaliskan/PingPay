/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['x402', 'x402-fetch', 'x402-hono'],
};

module.exports = nextConfig; 