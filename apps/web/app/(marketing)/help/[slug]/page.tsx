import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getPublishedArticleBySlug } from '@/lib/knowledge-base/public';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await getPublishedArticleBySlug(slug);
  if (!article) return { title: 'Article not found' };
  return {
    title: `${article.title} — OGMJ BRANDS Help Center`,
    description: article.excerpt || undefined,
  };
}

export default async function HelpArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await getPublishedArticleBySlug(slug);
  if (!article) notFound();

  return (
    <div className="mx-auto max-w-2xl px-6 py-16">
      <Link href="/help" className="inline-flex items-center gap-1.5 text-xs text-[#F8F9FA]/50 transition hover:text-gold">
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Help Center
      </Link>

      <p className="mt-6 text-[10px] uppercase tracking-[0.2em] text-gold/70">{article.category}</p>
      <h1 className="font-brand font-semibold mt-2 text-3xl text-white">{article.title}</h1>
      {article.excerpt ? <p className="mt-3 text-sm text-[#F8F9FA]/60">{article.excerpt}</p> : null}

      <article className="mt-8 space-y-4 whitespace-pre-wrap text-sm leading-relaxed text-[#F8F9FA]/80">
        {article.content}
      </article>

      {article.tags.length > 0 ? (
        <div className="mt-8 flex flex-wrap gap-2">
          {article.tags.map((tag) => (
            <span key={tag} className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] text-[#F8F9FA]/50">
              {tag}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
