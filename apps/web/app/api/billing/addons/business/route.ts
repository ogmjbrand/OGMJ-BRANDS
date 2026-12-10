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

function mapBusinessAddon(row: any) {
  const addon = row.plan_addons;
  return {
    id: row.id,
    businessId: row.business_id,
    addonId: row.addon_id,
    transactionId: row.transaction_id,
    status: row.status,
    startsAt: row.starts_at,
    expiresAt: row.expires_at,
    addon: addon
      ? {
          id: addon.id,
          name: addon.name,
          key: addon.key,
          description: addon.description,
          price: Number(addon.price),
          currency: addon.currency,
          interval: addon.interval,
          featureKey: addon.feature_key,
          featureValue: addon.feature_value,
          isActive: addon.is_active,
          sortOrder: addon.sort_order,
        }
      : null,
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

    const { data, error } = await supabase
      .from('business_addons')
      .select('*, plan_addons(*)')
      .eq('business_id', businessId)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return createSuccessResponse((data || []).map(mapBusinessAddon));
  } catch (error) {
    return handleApiError(error);
  }
}
