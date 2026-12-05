'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, ShieldAlert, Loader2, Eye, EyeOff } from 'lucide-react';
import { SectionPanel } from '@/components/dashboard/EmpireCards';
import {
  getPlatformAdminStatus,
  claimFirstPlatformAdmin,
  listAllKnowledgeBaseArticles,
  toggleKnowledgeBaseArticlePublished,
  type PlatformAdminStatus,
  type AdminKnowledgeBaseArticle,
} from '@/lib/services/admin.service';

export default function AdminKnowledgeBasePage() {
  const [status, setStatus] = useState<PlatformAdminStatus | null>(null);
  const [articles, setArticles] = useState<AdminKnowledgeBaseArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const adminStatus = await getPlatformAdminStatus();
    setStatus(adminStatus);

    if (adminStatus.isCurrentUserAdmin) {
      const result = await listAllKnowledgeBaseArticles();
      if (result.success && result.data) setArticles(result.data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleClaim() {
    setClaiming(true);
    setError(null);
    const result = await claimFirstPlatformAdmin();
    if (result.success) {
      await load();
    } else {
      setError(result.error || 'Failed to claim admin access');
    }
    setClaiming(false);
  }

  async function handleToggle(article: AdminKnowledgeBaseArticle) {
    setTogglingId(article.id);
    const result = await toggleKnowledgeBaseArticlePublished(article.id, !article.is_published);
    if (result.success) {
      await load();
    } else {
      setError(result.error?.message || 'Failed to update article');
    }
    setTogglingId(null);
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-[#F8F9FA]/60">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading…
      </div>
    );
  }

  if (!status?.isCurrentUserAdmin) {
    return (
      <div className="mx-auto max-w-md space-y-4 rounded-[1.75rem] border border-[#C8FF00]/10 bg-[#0E1116]/90 p-8 text-center">
        {status?.hasAnyAdmin ? (
          <>
            <ShieldAlert className="mx-auto h-8 w-8 text-red-400" />
            <h1 className="text-lg font-semibold text-white">Admin access required</h1>
            <p className="text-sm text-[#F8F9FA]/60">This area is restricted to OGMJ platform admins.</p>
          </>
        ) : (
          <>
            <ShieldCheck className="mx-auto h-8 w-8 text-[#C8FF00]" />
            <h1 className="text-lg font-semibold text-white">No platform admin yet</h1>
            <p className="text-sm text-[#F8F9FA]/60">
              Nobody has claimed admin access on this platform. Claim it now to manage Help Center articles.
            </p>
            <button
              type="button"
              onClick={handleClaim}
              disabled={claiming}
              className="w-full rounded-2xl bg-[#C8FF00] py-2.5 text-sm font-semibold text-black transition hover:bg-[#B8EF00] disabled:opacity-60"
            >
              {claiming ? 'Claiming…' : 'Claim admin access'}
            </button>
            {error ? <p className="text-xs text-red-400">{error}</p> : null}
          </>
        )}
      </div>
    );
  }

  const published = articles.filter((a) => a.is_published);
  const unpublished = articles.filter((a) => !a.is_published);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-white">Knowledge Base</h1>
        <p className="mt-1 text-sm text-[#F8F9FA]/60">Publish or unpublish Help Center articles. Articles are authored directly in the database for now.</p>
      </div>

      {error ? <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">{error}</div> : null}

      <SectionPanel title="Published" subtitle={`${published.length} live on /help`}>
        {published.length === 0 ? (
          <p className="text-sm text-[#F8F9FA]/50">Nothing published yet.</p>
        ) : (
          <div className="space-y-2">
            {published.map((article) => (
              <div key={article.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#11151E] px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-white">{article.title}</p>
                  <p className="text-xs text-[#F8F9FA]/50">
                    {article.category} · {article.views} view{article.views === 1 ? '' : 's'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggle(article)}
                  disabled={togglingId === article.id}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/10 px-3 py-1.5 text-xs font-medium text-[#F8F9FA]/70 transition hover:bg-white/5 disabled:opacity-60"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                  Unpublish
                </button>
              </div>
            ))}
          </div>
        )}
      </SectionPanel>

      <SectionPanel title="Drafts" subtitle={`${unpublished.length} unpublished`}>
        {unpublished.length === 0 ? (
          <p className="text-sm text-[#F8F9FA]/50">No draft articles.</p>
        ) : (
          <div className="space-y-2">
            {unpublished.map((article) => (
              <div key={article.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#11151E] px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-white">{article.title}</p>
                  <p className="text-xs text-[#F8F9FA]/50">{article.category}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggle(article)}
                  disabled={togglingId === article.id}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#C8FF00]/30 bg-[#C8FF00]/10 px-3 py-1.5 text-xs font-medium text-[#C8FF00] transition hover:bg-[#C8FF00]/20 disabled:opacity-60"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Publish
                </button>
              </div>
            ))}
          </div>
        )}
      </SectionPanel>
    </div>
  );
}
