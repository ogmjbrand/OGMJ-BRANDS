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

    const { data: addon, error: addonError } = await supabase
      .from('plan_addons')
      .select('*')
      .eq('id', addonId)
      .eq('is_active', true)
      .single();

    if (addonError || !addon) {
      throw new ApiError('Add-on not found', 404);
    }

    // Paid add-ons go through the Paystack/Flutterwave checkout flow (not
    // built yet — see service-level scope note); this endpoint only
    // provisions free add-ons directly, mirroring how /api/subscriptions
    // provisions free plans.
    const price = Number((addon as any).price) || 0;
    if (price > 0) {
      throw new ApiError(
        'This add-on requires payment. Checkout for paid add-ons is not available yet.',
        402
      );
    }

    const { data: existing } = await supabase
      .from('business_addons')
      .select('id')
      .eq('business_id', businessId)
      .eq('addon_id', addonId)
      .eq('status', 'active')
      .maybeSingle();

    if (existing) {
      throw new ApiError('Add-on is already active for this business', 409);
    }

    const { data: businessAddon, error: createError } = await supabase
      .from('business_addons')
      .insert({
        business_id: businessId,
        addon_id: addonId,
        status: 'active',
      } as any)
      .select('*, plan_addons(*)')
      .single();

    if (createError) {
      throw createError;
    }

    return createSuccessResponse(businessAddon, 'Add-on activated successfully');
  } catch (error) {
    return handleApiError(error);
  }
}
