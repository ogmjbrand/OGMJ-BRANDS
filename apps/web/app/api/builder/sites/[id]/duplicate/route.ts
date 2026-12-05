import { createServerClient } from '@/lib/supabase/server';
import { getCurrentUserServer as getCurrentUser } from '@/lib/auth.server';
import { NextRequest } from 'next/server';
import { createErrorResponse, createSuccessResponse, handleApiError } from '@/lib/utils/api';
import { slugForAttempt, slugify } from '@/lib/utils/slug';

/** Postgres unique-violation code -- what `websites_slug_unique` / `web_pages`'s `UNIQUE (website_id, slug)` raise on a collision. */
const POSTGRES_UNIQUE_VIOLATION = '23505';

/** Bounded retry budget for slug collisions: base, base-2, base-3, ... */
const MAX_SLUG_ATTEMPTS = 10;

/**
 * Copies a website AND every one of its pages into a new website: same
 * pattern `POST /api/builder/sites` already uses for the site's own slug
 * (server-derived from the name via `slugify`, retried on a `23505`
 * collision), reused again per page -- a copied page can keep its EXACT
 * original slug, since `web_pages`'s uniqueness is scoped to
 * `(website_id, slug)` and this is a brand-new website_id, so there is
 * nothing to collide with except another page already copied in this
 * same run (e.g. a source website with a page literally titled "Copy").
 * The new website and every copied page always start life as `draft` /
 * unpublished, exactly like the single-page duplicate route.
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

    const { id: websiteId } = await params;
    const supabase = await createServerClient();

    const { data: sourceWebsite, error: fetchError } = await supabase
      .from('websites')
      .select('business_id, name, description, template_id, seo_title, seo_description, favicon_url, metadata, settings')
      .eq('id', websiteId)
      .single();

    if (fetchError || !sourceWebsite) {
      return createErrorResponse('Website not found', 404);
    }

    const { data: accessCheck } = await supabase
      .from('business_users')
      .select('role')
      .eq('business_id', (sourceWebsite as any).business_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    if (!accessCheck) {
      return createErrorResponse('Access denied', 403);
    }

    const newName = `${(sourceWebsite as any).name} (Copy)`;
    const baseSlug = slugify(newName);
    if (!baseSlug) {
      return createErrorResponse('Website name must contain at least one letter or number', 400);
    }

    let newWebsite: Record<string, unknown> | null = null;
    for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt++) {
      const slug = slugForAttempt(baseSlug, attempt);
      const { data, error } = await (supabase as any)
        .from('websites')
        .insert({
          business_id: (sourceWebsite as any).business_id,
          name: newName,
          description: (sourceWebsite as any).description,
          template_id: (sourceWebsite as any).template_id,
          seo_title: (sourceWebsite as any).seo_title,
          seo_description: (sourceWebsite as any).seo_description,
          favicon_url: (sourceWebsite as any).favicon_url,
          metadata: (sourceWebsite as any).metadata,
          settings: (sourceWebsite as any).settings,
          owner_id: user.id,
          slug,
          status: 'draft',
        })
        .select()
        .single();

      if (!error) {
        newWebsite = data;
        break;
      }
      if (error.code !== POSTGRES_UNIQUE_VIOLATION) {
        return createErrorResponse('Failed to duplicate website', 500);
      }
      // Collision on this slug -- loop and try the next numbered attempt.
    }

    if (!newWebsite) {
      return createErrorResponse('Failed to duplicate website: too many websites with similar names', 409);
    }

    const { data: sourcePages, error: pagesError } = await supabase
      .from('web_pages')
      .select('title, slug, type, content, seo, settings')
      .eq('website_id', websiteId);

    if (pagesError) {
      // The website itself was created successfully -- report the copy as a
      // success, but with a clear note that its pages still need copying by
      // hand, rather than a misleading full failure.
      return createSuccessResponse(
        { ...newWebsite, pagesCopied: 0, pagesCopyError: 'Website duplicated, but copying its pages failed. Add pages to it manually.' },
        undefined,
        undefined,
        201
      );
    }

    let pagesCopied = 0;
    for (const sourcePage of sourcePages || []) {
      const { error: pageInsertError } = await (supabase as any).from('web_pages').insert({
        business_id: (sourceWebsite as any).business_id,
        website_id: (newWebsite as any).id,
        title: (sourcePage as any).title,
        slug: (sourcePage as any).slug,
        type: (sourcePage as any).type,
        content: (sourcePage as any).content,
        seo: (sourcePage as any).seo,
        settings: (sourcePage as any).settings,
        status: 'draft',
      });
      if (!pageInsertError) pagesCopied++;
    }

    return createSuccessResponse({ ...newWebsite, pagesCopied }, undefined, undefined, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
