import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  // This endpoint costs $0.01 and is protected by x402 middleware
  const premiumData = {
    analytics: {
      revenue: "$125,340",
      users: 8942,
      growth_rate: "15.2%"
    },
    predictions: {
      next_month_revenue: "$142,000",
      confidence: "94%"
    },
    timestamp: new Date().toISOString(),
    price_paid: "$0.01"
  };

  return NextResponse.json(premiumData);
} 