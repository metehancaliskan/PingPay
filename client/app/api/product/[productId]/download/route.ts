import { NextRequest, NextResponse } from 'next/server';
import { createClient as createSupabaseClient } from '@/utils/supabase/server';

// Attempts to extract the storage object path from a Supabase public URL
function extractStoragePathFromPublicUrl(url: string): string | null {
  try {
    const u = new URL(url);
    // Expected: /storage/v1/object/public/product-files/<path>
    const marker = '/storage/v1/object/public/product-files/';
    const idx = u.pathname.indexOf(marker);
    if (idx === -1) return null;
    const path = u.pathname.substring(idx + marker.length);
    return decodeURIComponent(path);
  } catch {
    return null;
  }
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ productId: string }> }
) {
  try {
    const { productId } = await context.params;
    if (!productId) {
      return NextResponse.json({ success: false, error: 'Product ID is required' }, { status: 400 });
    }

    const supabase = await createSupabaseClient();

    const { data: product, error } = await supabase
      .from('products')
      .select('product_id, file_url, title')
      .eq('product_id', productId)
      .single();

    if (error || !product) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }

    const fileUrl: string | null = (product as any).file_url || null;
    if (!fileUrl) {
      return NextResponse.json({ success: false, error: 'No file URL stored for this product' }, { status: 404 });
    }

    // Try to derive the storage path from a public URL and return a signed download URL
    const objectPath = extractStoragePathFromPublicUrl(fileUrl);
    if (objectPath) {
      const { data: signed, error: signError } = await supabase
        .storage
        .from('product-files')
        .createSignedUrl(objectPath, 60 * 5, { download: true }); // 5 minutes

      if (signError || !signed?.signedUrl) {
        // Fallback: return the stored URL
        return NextResponse.json({ success: true, url: fileUrl, signed: false });
      }

      return NextResponse.json({ success: true, url: signed.signedUrl, signed: true, expiresIn: 300 });
    }

    // If we cannot parse a storage path, return the stored URL as-is
    return NextResponse.json({ success: true, url: fileUrl, signed: false });
  } catch (e) {
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}


