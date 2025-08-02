import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  // This endpoint costs $0.10 for one-time access
  const accessData = {
    access_granted: true,
    access_id: `access_${Date.now()}`,
    expires_in: 300, // 5 minutes
    timestamp: new Date().toISOString(),
    price_paid: "$0.10"
  };

  return NextResponse.json(accessData);
} 