/**
 * OGMJ BRANDS — Knowledge Base public read access (server-only)
 *
 * public.knowledge_base RLS already allows SELECT for anyone where
 * is_published = true (knowledge_base_public_select), so this reads
 * directly with the anon-key server client — no service role needed.
 */

import { createServerClient } from '@/lib/supabase/server';

export interface KnowledgeBaseArticleSummary {
  slug: string;
  title: string;
  excerpt: string | null;
  category: string;
  subcategory: string | null;
  is_featured: boolean;
  published_at: string | null;
}

export interface KnowledgeBaseArticle extends KnowledgeBaseArticleSummary {
  content: string;
  tags: string[];
  views: number;
}

export async function listPublishedArticles(category?: string): Promise<KnowledgeBaseArticleSummary[]> {
  const supabase = await createServerClient();
  let query = supabase
    .from('knowledge_base')
    .select('slug, title, excerpt, category, subcategory, is_featured, published_at')
    .eq('is_published', true)
    .order('is_featured', { ascending: false })
    .order('published_at', { ascending: false });

  if (category) {
    query = query.eq('category', category);
  }

  const { data, error } = await query;
  if (error || !data) return [];
  return data as KnowledgeBaseArticleSummary[];
}

export async function getPublishedArticleBySlug(slug: string): Promise<KnowledgeBaseArticle | null> {
  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from('knowledge_base')
    .select('slug, title, content, excerpt, category, subcategory, tags, is_featured, views, published_at')
    .eq('slug', slug)
    .eq('is_published', true)
    .single();

  if (error || !data) return null;

  // Not incrementing `views` here: RLS only grants public SELECT
  // (knowledge_base_public_select) — writes require is_platform_admin()
  // (knowledge_base_admin_all) — so an anonymous visitor can't update the
  // counter without a new RLS policy or a SECURITY DEFINER RPC, either of
  // which is a DB migration out of scope for this PR.
  return data as KnowledgeBaseArticle;
}
