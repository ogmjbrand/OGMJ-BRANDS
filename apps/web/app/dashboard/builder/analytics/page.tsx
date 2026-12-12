'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BarChart3 } from 'lucide-react';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import { getWebsites, type Website } from '@/lib/services/builder.service';
import { getWebsiteAnalyticsSummary, type WebsiteAnalyticsSummary } from '@/lib/services/website-analytics.service';

const PERIODS: Array<{ value: '7d' | '30d' | '90d'; label: string }> = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
];

export default function WebsiteAnalyticsPage() {
  const { currentBusiness } = useBusinessContext();
  const [websites, setWebsites] = useState<Website[]>([]);
  const [websiteId, setWebsiteId] = useState<string>('');
  const [period, setPeriod] = useState<'7d' | '30d' | '90d'>('30d');
  const [summary, setSummary] = useState<WebsiteAnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadWebsites() {
      if (!currentBusiness) return;
      const result = await getWebsites(currentBusiness.id);
      if (result.success && result.data) setWebsites(result.data);
    }
    loadWebsites();
  }, [currentBusiness]);

  const load = useCallback(async () => {
    if (!currentBusiness) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const result = await getWebsiteAnalyticsSummary(currentBusiness.id, {
      websiteId: websiteId || undefined,
      period,
    });
    if (result.success && result.data) {
      setSummary(result.data);
    } else {
      setError(result.error?.message || 'Failed to load analytics');
    }
    setLoading(false);
  }, [currentBusiness, websiteId, period]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <Link href="/dashboard/builder" className="inline-flex items-center gap-1.5 text-sm text-[#C8FF00]/60 hover:text-[#C8FF00] transition">
            <ArrowLeft className="w-4 h-4" />
            Back to Website Builder
          </Link>
          <h1 className="text-4xl font-bold text-white mt-2">Website Analytics</h1>
          <p className="text-[#C8FF00]/70 mt-2">Traffic and engagement across your websites</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            className="rounded-lg bg-[#0E1116] border border-[#C8FF00]/10 px-3 py-2 text-sm text-white"
            value={websiteId}
            onChange={(e) => setWebsiteId(e.target.value)}
          >
            <option value="">All websites</option>
            {websites.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
          <select
            className="rounded-lg bg-[#0E1116] border border-[#C8FF00]/10 px-3 py-2 text-sm text-white"
            value={period}
            onChange={(e) => setPeriod(e.target.value as '7d' | '30d' | '90d')}
          >
            {PERIODS.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-[#FF6B6B]/10 border border-[#FF6B6B]/20 rounded-lg text-[#FF6B6B] text-sm">{error}</div>
      )}

      {loading ? (
        <p className="text-[#C8FF00]/70">Loading analytics...</p>
      ) : !summary || summary.totalPageviews === 0 ? (
        <div className="text-center py-16 text-[#F8F9FA]/40">
          <BarChart3 className="w-10 h-10 mx-auto mb-3 opacity-50" />
          <p>No analytics data yet for this period. Pageviews will show up here once your sites start receiving traffic.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-[#C8FF00]/10 bg-[#0E1116] p-5">
              <p className="text-xs text-[#F8F9FA]/50">Pageviews</p>
              <p className="text-2xl font-bold text-white mt-1">{summary.totalPageviews.toLocaleString()}</p>
            </div>
            <div className="rounded-xl border border-[#C8FF00]/10 bg-[#0E1116] p-5">
              <p className="text-xs text-[#F8F9FA]/50">Unique visitors</p>
              <p className="text-2xl font-bold text-white mt-1">{summary.uniqueVisitors.toLocaleString()}</p>
            </div>
            <div className="rounded-xl border border-[#C8FF00]/10 bg-[#0E1116] p-5">
              <p className="text-xs text-[#F8F9FA]/50">Bounce rate</p>
              <p className="text-2xl font-bold text-white mt-1">{summary.bounceRate}%</p>
            </div>
          </div>

          <div className="rounded-xl border border-[#C8FF00]/10 bg-[#0E1116] p-5">
            <h2 className="text-sm font-semibold text-white mb-4">Top pages</h2>
            {summary.topPages.length === 0 ? (
              <p className="text-sm text-[#F8F9FA]/40">No page data yet.</p>
            ) : (
              <div className="space-y-2">
                {summary.topPages.map((page) => (
                  <div key={page.pageUrl} className="flex items-center justify-between text-sm">
                    <span className="text-[#F8F9FA]/80 truncate">{page.pageUrl}</span>
                    <span className="text-[#C8FF00] font-medium">{page.views}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
