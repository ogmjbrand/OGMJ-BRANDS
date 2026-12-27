import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { createErrorResponse, createSuccessResponse, handleApiError } from '@/lib/utils/api';

export const dynamic = 'force-dynamic';

function mapAddon(row: any) {
  return {
    id: row.id,
    name: row.name,
    key: row.key,
    description: row.description,
    price: Number(row.price),
    currency: row.currency,
    interval: row.interval,
    featureKey: row.feature_key,
    featureValue: row.feature_value,
    isActive: row.is_active,
    sortOrder: row.sort_order,
  };
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return createErrorResponse('Unauthorized', 401);
    }

    const supabase = await createServerClient();
    const { data, error } = await supabase
      .from('plan_addons')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (error) {
      throw error;
    }

    return createSuccessResponse((data || []).map(mapAddon));
  } catch (error) {
    return handleApiError(error);
  }
}
