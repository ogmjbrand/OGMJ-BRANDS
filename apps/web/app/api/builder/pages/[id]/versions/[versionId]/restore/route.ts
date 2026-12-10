import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { createErrorResponse, createSuccessResponse, handleApiError } from '@/lib/utils/api';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; versionId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return createErrorResponse('Unauthorized', 401);
    }

    const { id: pageId, versionId } = await params;
    const supabase = await createServerClient();

    const { data: currentPage } = await supabase
      .from('web_pages')
      .select('business_id, version')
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

    const { data: snapshot } = await supabase
      .from('web_page_versions')
      .select('title, slug, content, seo, settings, page_id')
      .eq('id', versionId)
      .single();

    if (!snapshot || (snapshot as any).page_id !== pageId) {
      return createErrorResponse('Version not found', 404);
    }

    const current = currentPage as any;
    const nextVersion = (current.version ?? 0) + 1;
    const restored = snapshot as any;

    const { data: page, error } = await (supabase as any)
      .from('web_pages')
      .update({
        title: restored.title,
        slug: restored.slug,
        content: restored.content,
        seo: restored.seo,
        settings: restored.settings,
        version: nextVersion,
        updated_at: new Date().toISOString(),
      })
      .eq('id', pageId)
      .select()
      .single();

    if (error) {
      return createErrorResponse('Failed to restore version', 500);
    }

    return createSuccessResponse(page);
  } catch (error) {
    return handleApiError(error);
  }
}
