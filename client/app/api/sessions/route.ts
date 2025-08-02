import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  // Mock active sessions data
  const sessions = [
    {
      id: 'session_123',
      type: '24-hour access',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      createdAt: new Date().toISOString()
    }
  ];

  return NextResponse.json({ sessions });
} 