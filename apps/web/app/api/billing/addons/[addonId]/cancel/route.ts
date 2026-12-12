import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { NextRequest } from 'next/server';
import { ApiError, createErrorResponse, createSuccessResponse, handleApiError } from '@/lib/utils/api';

async function verifyBusinessAdmin(supabase: any, userId: string, businessId: string) {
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

  if (!['owner', 'admin'].includes(data.role)) {
    throw new ApiError('Admin access required', 403);
  }

  return data;
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ addonId: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return createErrorResponse('Unauthorized', 401);
    }

    const { addonId } = await params;
    const body = await request.json();
    const { businessId } = body;

    if (!businessId) {
      return createErrorResponse('Business ID required', 400);
    }

    const supabase = await createServerClient();
    await verifyBusinessAdmin(supabase, user.id, businessId);

    const { data: existing, error: lookupError } = await supabase
      .from('business_addons')
      .select('id')
      .eq('business_id', businessId)
      .eq('addon_id', addonId)
      .eq('status', 'active')
      .maybeSingle();

    if (lookupError) {
      throw lookupError;
    }

    if (!existing) {
      throw new ApiError('No active add-on found for this business', 404);
    }

    const { data: businessAddon, error: updateError } = await supabase
      .from('business_addons')
      .update({
        status: 'canceled',
        expires_at: new Date().toISOString(),
      } as any)
      .eq('id', (existing as any).id)
      .select('*, plan_addons(*)')
      .single();

    if (updateError) {
      throw updateError;
    }

    return createSuccessResponse(businessAddon, 'Add-on canceled successfully');
  } catch (error) {
    return handleApiError(error);
  }
}
