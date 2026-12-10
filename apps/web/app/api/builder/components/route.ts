import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { NextRequest } from 'next/server';
import { ApiError, createErrorResponse, createSuccessResponse, handleApiError } from '@/lib/utils/api';

export const dynamic = 'force-dynamic';

async function verifyBusinessMember(supabase: any, userId: string, businessId: string) {
  const { data, error } = await supabase
    .from('business_users')
    .select('role')
    .eq('business_id', businessId)
    .eq('user_id', userId)
    .eq('status', 'active')
    .single();

  if (error || !data) {
    throw new ApiError('Access denied', 403);
  }

  return data;
}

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

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return createErrorResponse('Unauthorized', 401);
    }

    const { searchParams } = new URL(request.url);
    const businessId = searchParams.get('businessId');
    if (!businessId) {
      return createErrorResponse('Business ID required', 400);
    }

    const supabase = await createServerClient();
    await verifyBusinessMember(supabase, user.id, businessId);

    // RLS already restricts this to the business's own components plus
    // any public component, but the explicit `.or()` keeps the query
    // itself legible about what's returned (own business OR public).
    const { data, error } = await supabase
      .from('components')
      .select('*')
      .or(`business_id.eq.${businessId},visibility.eq.public`)
      .order('updated_at', { ascending: false });

    if (error) {
      throw error;
    }

    return createSuccessResponse((data || []).map(mapComponent));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return createErrorResponse('Unauthorized', 401);
    }

    const body = await request.json();
    const { businessId, name, type, category, props, styles, code, thumbnailUrl, previewUrl, visibility } = body;

    if (!businessId || !name || !type) {
      return createErrorResponse('Business ID, name and type are required', 400);
    }

    const supabase = await createServerClient();
    const membership = await verifyBusinessMember(supabase, user.id, businessId);

    // Matches the components_insert RLS policy exactly (admin/editor only
    // — note it does not include 'owner', unlike most other write checks
    // in this codebase; this check is kept consistent with the DB policy
    // so a rejection is a clean 403 here rather than a raw RLS error).
    if (!['admin', 'editor'].includes(membership.role)) {
      throw new ApiError('Editor access required', 403);
    }

    const { data: component, error: createError } = await supabase
      .from('components')
      .insert({
        business_id: businessId,
        name,
        type,
        category: category ?? null,
        props: props ?? {},
        styles: styles ?? {},
        code: code ?? null,
        thumbnail_url: thumbnailUrl ?? null,
        preview_url: previewUrl ?? null,
        visibility: visibility ?? 'private',
        created_by: user.id,
      } as any)
      .select('*')
      .single();

    if (createError) {
      throw createError;
    }

    return createSuccessResponse(mapComponent(component), 'Component saved successfully');
  } catch (error) {
    return handleApiError(error);
  }
}
