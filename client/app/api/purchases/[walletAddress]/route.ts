import { NextRequest, NextResponse } from 'next/server';
import { createClient as createSupabaseClient } from '@/utils/supabase/server';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ walletAddress: string }> }
) {
  try {
    const { walletAddress } = await context.params;
    if (!walletAddress) {
      return NextResponse.json({ error: 'Wallet address is required', purchases: [], count: 0 }, { status: 400 });
    }

    const supabase = await createSupabaseClient();

    const { data, error } = await supabase
      .from('purchases')
      .select('*')
      .eq('buyer_wallet', walletAddress);

    if (error) {
      return NextResponse.json({ error: 'Failed to retrieve purchases', purchases: [], count: 0 }, { status: 500 });
    }

    return NextResponse.json({ success: true, purchases: data || [], count: data?.length || 0 });
  } catch (dbError) {
    return NextResponse.json({ error: 'Database error', purchases: [], count: 0 }, { status: 500 });
  }
}


