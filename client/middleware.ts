import { NextRequest, NextResponse } from 'next/server';

export async function middleware(request: NextRequest) {
  // Skip x402 middleware - handle payments directly in API routes
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/api/:path*', // Apply to all API routes
  ],
}; 