import type { Metadata } from 'next';
import Link from 'next/link';
import { listPublishedArticles } from '@/lib/knowledge-base/public';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Help Center — OGMJ BRANDS',
  description: 'Answers and guides for using the OGMJ BRANDS platform.',
};

export default async function HelpCenterPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category } = await searchParams;
  const articles = await listPublishedArticles(category);
  const categories = Array.from(new Set(articles.map((a) => a.category))).sort();

  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-3xl font-semibold text-white">Help Center</h1>
      <p className="mt-2 text-sm text-[#F8F9FA]/60">Guides and answers for getting the most out of OGMJ BRANDS.</p>

      {categories.length > 0 ? (
        <div className="mt-6 flex flex-wrap gap-2">
          <Link
            href="/help"
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              !category ? 'border-[#C8FF00]/40 bg-[#C8FF00]/10 text-[#C8FF00]' : 'border-white/10 text-[#F8F9FA]/60 hover:bg-white/5'
            }`}
          >
            All
          </Link>
          {categories.map((c) => (
            <Link
              key={c}
              href={`/help?category=${encodeURIComponent(c)}`}
              className={`rounded-full border px-3 py-1 text-xs font-medium capitalize transition ${
                category === c ? 'border-[#C8FF00]/40 bg-[#C8FF00]/10 text-[#C8FF00]' : 'border-white/10 text-[#F8F9FA]/60 hover:bg-white/5'
              }`}
            >
              {c}
            </Link>
          ))}
        </div>
      ) : null}

      <div className="mt-8 space-y-3">
        {articles.length === 0 ? (
          <p className="text-sm text-[#F8F9FA]/50">No articles published yet.</p>
        ) : (
          articles.map((article) => (
            <Link
              key={article.slug}
              href={`/help/${article.slug}`}
              className="block rounded-xl border border-white/10 bg-[#11151E] px-4 py-3 transition hover:border-[#C8FF00]/30"
            >
              <p className="text-sm font-medium text-white">{article.title}</p>
              {article.excerpt ? <p className="mt-1 text-xs text-[#F8F9FA]/50">{article.excerpt}</p> : null}
              <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-[#F8F9FA]/30">{article.category}</p>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
