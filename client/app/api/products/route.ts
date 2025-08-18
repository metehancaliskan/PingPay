import { NextRequest, NextResponse } from 'next/server';
import { createClient as createSupabaseClient } from '@/utils/supabase/server';

export async function GET(request: NextRequest) {
  try {
    const supabase = await createSupabaseClient();

    const searchParams = request.nextUrl.searchParams;
    const category = searchParams.get('category') || undefined;
    const limit = parseInt(searchParams.get('limit') || '50', 10);
    const offset = parseInt(searchParams.get('offset') || '0', 10);

    let query = supabase
      .from('products')
      .select('product_id, title, description, price, category, seller_wallet, telegram_username, created_at')
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (category) {
      query = query.eq('category', category);
    }

    const { data: products, error } = await query;

    if (error) {
      return NextResponse.json({
        success: false,
        error: 'Failed to retrieve products',
        products: [],
      }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      products: products || [],
      count: products?.length || 0,
      pagination: {
        limit,
        offset,
        hasMore: (products?.length || 0) === limit,
      },
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: 'Internal server error',
      products: [],
      details: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
}


