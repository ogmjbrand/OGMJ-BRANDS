import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { NextRequest } from 'next/server';
import { createErrorResponse, createSuccessResponse, handleApiError } from '@/lib/utils/api';
import { slugForAttempt, truncateSlug } from '@/lib/utils/slug';

/** Postgres unique-violation code -- what `web_pages`'s `UNIQUE (website_id, slug)` raises on a collision. */
const POSTGRES_UNIQUE_VIOLATION = '23505';

/** Bounded retry budget for slug collisions: base, base-2, base-3, ... */
const MAX_SLUG_ATTEMPTS = 10;

/**
 * Copies a page within the same website: new row, same content/seo/settings,
 * always starts as a draft (never carries over `published_at` or a
 * `published` status -- a copy is a new unpublished page until someone
 * explicitly publishes it) and gets a `<slug>-copy[-N]` slug via the same
 * retry-on-23505 pattern `POST /api/builder/sites` already uses, since
 * `web_pages` has no unique-slug CHECK to pre-validate against, only the
 * `UNIQUE (website_id, slug)` constraint itself.
 */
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

    const { data: sourcePage, error: fetchError } = await supabase
      .from('web_pages')
      .select('business_id, website_id, title, slug, type, content, seo, settings')
      .eq('id', pageId)
      .single();

    if (fetchError || !sourcePage) {
      return createErrorResponse('Page not found', 404);
    }

    const { data: accessCheck } = await supabase
      .from('business_users')
      .select('role')
      .eq('business_id', (sourcePage as any).business_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    if (!accessCheck) {
      return createErrorResponse('Access denied', 403);
    }

    const baseSlug = truncateSlug(`${(sourcePage as any).slug}-copy`);

    let page: Record<string, unknown> | null = null;
    let lastError: { code?: string; message?: string } | null = null;
    for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt++) {
      const slug = slugForAttempt(baseSlug, attempt);
      const { data, error } = await (supabase as any)
        .from('web_pages')
        .insert({
          business_id: (sourcePage as any).business_id,
          website_id: (sourcePage as any).website_id,
          title: `${(sourcePage as any).title} (Copy)`,
          slug,
          type: (sourcePage as any).type,
          content: (sourcePage as any).content,
          seo: (sourcePage as any).seo,
          settings: (sourcePage as any).settings,
          status: 'draft',
        })
        .select()
        .single();

      if (!error) {
        page = data;
        break;
      }
      lastError = error;
      if (error.code !== POSTGRES_UNIQUE_VIOLATION) {
        return createErrorResponse('Failed to duplicate page', 500);
      }
      // Collision on this slug -- loop and try the next numbered attempt.
    }

    if (!page) {
      return createErrorResponse(
        lastError?.message ? 'Failed to duplicate page: too many pages with similar slugs' : 'Failed to duplicate page',
        409
      );
    }

    return createSuccessResponse(page, undefined, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
