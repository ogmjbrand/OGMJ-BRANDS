import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { NextRequest } from 'next/server';
import { ApiError, createErrorResponse, createSuccessResponse, handleApiError } from '@/lib/utils/api';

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

async function loadComponentForWrite(supabase: any, userId: string, componentId: string) {
  const { data: component, error } = await supabase
    .from('components')
    .select('*')
    .eq('id', componentId)
    .single();

  if (error || !component) {
    throw new ApiError('Component not found', 404);
  }

  const membership = await verifyBusinessMember(supabase, userId, component.business_id);
  // Matches the components_update/components_delete RLS policies: update
  // allows admin/editor, delete allows admin only. PATCH (used for
  // updates here) checks the broader set; DELETE below checks admin only.
  return { component, role: membership.role };
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return createErrorResponse('Unauthorized', 401);
    }

    const { id } = await params;
    const supabase = await createServerClient();
    const { role } = await loadComponentForWrite(supabase, user.id, id);

    if (!['admin', 'editor'].includes(role)) {
      throw new ApiError('Editor access required', 403);
    }

    const body = await request.json();
    const update: Record<string, unknown> = {};
    if ('name' in body) update.name = body.name;
    if ('category' in body) update.category = body.category;
    if ('props' in body) update.props = body.props;
    if ('styles' in body) update.styles = body.styles;
    if ('code' in body) update.code = body.code;
    if ('thumbnailUrl' in body) update.thumbnail_url = body.thumbnailUrl;
    if ('previewUrl' in body) update.preview_url = body.previewUrl;
    if ('status' in body) update.status = body.status;
    if ('visibility' in body) update.visibility = body.visibility;

    if (Object.keys(update).length === 0) {
      return createErrorResponse('No valid fields to update', 400);
    }

    const { data, error } = await (supabase as any)
      .from('components')
      .update(update)
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      throw error;
    }

    return createSuccessResponse(mapComponent(data), 'Component updated successfully');
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return createErrorResponse('Unauthorized', 401);
    }

    const { id } = await params;
    const supabase = await createServerClient();
    const { role } = await loadComponentForWrite(supabase, user.id, id);

    if (role !== 'admin') {
      throw new ApiError('Admin access required', 403);
    }

    const { error } = await supabase.from('components').delete().eq('id', id);

    if (error) {
      throw error;
    }

    return createSuccessResponse(null, 'Component deleted successfully');
  } catch (error) {
    return handleApiError(error);
  }
}
