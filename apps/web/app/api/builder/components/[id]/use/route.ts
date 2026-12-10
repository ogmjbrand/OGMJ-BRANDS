import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { NextRequest } from 'next/server';
import { ApiError, createErrorResponse, createSuccessResponse, handleApiError } from '@/lib/utils/api';

function mapComponent(row: any) {
  return {
    id: row.id,
    businessId: row.business_id,
    name: row.name,
    type: row.type,
    category: row.category,
    props: row.props,
    styles: row.styles,
    code: row.code,
    thumbnailUrl: row.thumbnail_url,
    previewUrl: row.preview_url,
    status: row.status,
    visibility: row.visibility,
    usageCount: row.usage_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// Records that a saved component was reused somewhere. Inserting it into
// a live page document is a page-editor integration left for a
// follow-up; this endpoint just bumps the counter that integration would
// key off of, so the library can already show which components are
// actually getting reused.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return createErrorResponse('Unauthorized', 401);
    }

    const { id } = await params;
    const supabase = await createServerClient();

    const { data: existing, error: lookupError } = await supabase
      .from('components')
      .select('*')
      .eq('id', id)
      .single();

    if (lookupError || !existing) {
      throw new ApiError('Component not found', 404);
    }

    // The components_update RLS policy only allows admin/editor members
    // of the component's own business to write — there's no public-
    // visibility exemption on UPDATE (only on SELECT) — so this check is
    // kept consistent with that policy even for a publicly visible
    // component, rather than letting the request through app-side and
    // having Supabase silently reject the write.
    const { data: membership, error: membershipError } = await supabase
      .from('business_users')
      .select('role')
      .eq('business_id', (existing as any).business_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    if (membershipError || !membership || !['admin', 'editor'].includes((membership as any).role)) {
      throw new ApiError('Access denied', 403);
    }

    const { data, error } = await (supabase as any)
      .from('components')
      .update({ usage_count: ((existing as any).usage_count || 0) + 1 })
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      throw error;
    }

    return createSuccessResponse(mapComponent(data), 'Component usage recorded');
  } catch (error) {
    return handleApiError(error);
  }
}
