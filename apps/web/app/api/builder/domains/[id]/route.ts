import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { createErrorResponse, createSuccessResponse, handleApiError } from '@/lib/utils/api';

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return createErrorResponse('Unauthorized', 401);
    }

    const { id } = await params;
    const supabase = await createServerClient();

    const { data: domainRow, error: fetchError } = await supabase
      .from('custom_domains')
      .select('business_id')
      .eq('id', id)
      .single();

    if (fetchError || !domainRow) {
      return createErrorResponse('Domain not found', 404);
    }

    const { data: accessCheck } = await supabase
      .from('business_users')
      .select('role')
      .eq('business_id', domainRow.business_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    if (!accessCheck || !['owner', 'admin'].includes(accessCheck.role)) {
      return createErrorResponse('Access denied', 403);
    }

    const { error } = await supabase.from('custom_domains').delete().eq('id', id);
    if (error) {
      throw error;
    }

    return createSuccessResponse(null);
  } catch (error) {
    return handleApiError(error);
  }
}
