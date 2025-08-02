import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';

// In-memory session storage (use a database in production)
const sessions = new Map<string, {
  id: string;
  createdAt: Date;
  expiresAt: Date;
  used?: boolean;
}>();

export async function POST(request: NextRequest) {
  // This endpoint costs $1.00 and creates a 24-hour session
  const sessionId = uuidv4();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours

  const session = {
    id: sessionId,
    createdAt: now,
    expiresAt: expiresAt,
  };

  sessions.set(sessionId, session);

  return NextResponse.json({
    sessionId,
    expiresAt: expiresAt.toISOString(),
    message: "24-hour session created successfully",
    price_paid: "$1.00"
  });
} 