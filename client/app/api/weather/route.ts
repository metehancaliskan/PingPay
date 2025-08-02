import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  // Check for x402 payment header
  const paymentHeader = request.headers.get('x-payment-required');
  
  if (!paymentHeader) {
    return new NextResponse(null, {
      status: 402,
      headers: {
        'x-payment-required': JSON.stringify({
          price: "$0.001",
          network: "base",
          payTo: process.env.NEXT_PUBLIC_WALLET_ADDRESS
        })
      }
    });
  }

  // If payment is valid, return the data
  const weatherData = {
    location: "San Francisco",
    temperature: "72°F",
    condition: "Sunny",
    timestamp: new Date().toISOString(),
    price_paid: "$0.001"
  };

  return NextResponse.json(weatherData);
} 