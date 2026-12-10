import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { NextRequest } from 'next/server';
import { createErrorResponse, createSuccessResponse, handleApiError } from '@/lib/utils/api';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return createErrorResponse('Unauthorized', 401);
    }

    const { id: pageId } = await params;
    const supabase = await createServerClient();

    // Get current page to verify access
    const { data: currentPage } = await supabase
      .from('web_pages')
      .select('business_id, website_id, status, title, slug, content, seo, settings, version')
      .eq('id', pageId)
      .single();

    if (!currentPage) {
      return createErrorResponse('Page not found', 404);
    }

    // Verify business access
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

    const current = currentPage as any;
    const nextVersion = (current.version ?? 0) + 1;

    // Update page status to published, set published_at, and bump the version
    const { data: page, error } = await (supabase as any)
      .from('web_pages')
      .update({
        status: 'published',
        published_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        version: nextVersion,
      })
      .eq('id', pageId)
      .select()
      .single();

    if (error) {
      return createErrorResponse('Failed to publish page', 500);
    }

    // Snapshot the published state into web_page_versions for history/rollback.
    // Best-effort: a snapshot failure should never block the publish itself.
    const { error: versionError } = await supabase.from('web_page_versions').insert({
      page_id: pageId,
      website_id: current.website_id,
      business_id: current.business_id,
      version: nextVersion,
      title: current.title,
      slug: current.slug,
      content: current.content ?? {},
      seo: current.seo ?? {},
      settings: current.settings ?? {},
      published_by: user.id,
    } as any);
    if (versionError) {
      console.error('Failed to snapshot page version:', versionError);
    }

    return createSuccessResponse(page);
  } catch (error) {
    return handleApiError(error);
  }
}