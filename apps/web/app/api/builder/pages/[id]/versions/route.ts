import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { createErrorResponse, createSuccessResponse, handleApiError } from '@/lib/utils/api';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return createErrorResponse('Unauthorized', 401);
    }

    const { id: pageId } = await params;
    const supabase = await createServerClient();

    const { data: currentPage } = await supabase
      .from('web_pages')
      .select('business_id')
      .eq('id', pageId)
      .single();

    if (!currentPage) {
      return createErrorResponse('Page not found', 404);
    }

    const { data: accessCheck } = await supabase
      .from('business_users')
      .select('role')
      .eq('business_id', (currentPage as any).business_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    if (!accessCheck) {
      return createErrorResponse('Access denied', 403);
    }

    const { data, error } = await supabase
      .from('web_page_versions')
      .select('id, page_id, version, title, slug, published_by, published_at')
      .eq('page_id', pageId)
      .order('version', { ascending: false });

    if (error) {
      return createErrorResponse('Failed to list page versions', 500);
    }

    return createSuccessResponse(data ?? []);
  } catch (error) {
    return handleApiError(error);
  }
}
