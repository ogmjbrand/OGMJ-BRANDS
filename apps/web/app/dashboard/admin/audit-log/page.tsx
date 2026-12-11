'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, ShieldAlert, Loader2, History, ChevronDown, ChevronUp } from 'lucide-react';
import { SectionPanel } from '@/components/dashboard/EmpireCards';
import {
  getPlatformAdminStatus,
  claimFirstPlatformAdmin,
  listPlatformAuditLog,
  type PlatformAdminStatus,
  type PlatformAuditLogEntry,
} from '@/lib/services/admin.service';

export default function AdminAuditLogPage() {
  const [status, setStatus] = useState<PlatformAdminStatus | null>(null);
  const [entries, setEntries] = useState<PlatformAuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [actionFilter, setActionFilter] = useState('');
  const [targetTypeFilter, setTargetTypeFilter] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const load = useCallback(async (filters?: { action?: string; targetType?: string }) => {
    setLoading(true);
    setError(null);
    const adminStatus = await getPlatformAdminStatus();
    setStatus(adminStatus);

    if (adminStatus.isCurrentUserAdmin) {
      const result = await listPlatformAuditLog({
        action: filters?.action || undefined,
        targetType: filters?.targetType || undefined,
        limit: 50,
      });
      if (result.success && result.data) {
        setEntries(result.data);
        setHasMore(result.data.length === 50);
      } else {
        setError(result.error?.message || 'Failed to load audit log');
      }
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

  function handleFilter(e: React.FormEvent) {
    e.preventDefault();
    load({ action: actionFilter.trim(), targetType: targetTypeFilter.trim() });
  }

  async function handleLoadMore() {
    if (entries.length === 0) return;
    setLoadingMore(true);
    const last = entries[entries.length - 1];
    const result = await listPlatformAuditLog({
      action: actionFilter.trim() || undefined,
      targetType: targetTypeFilter.trim() || undefined,
      limit: 50,
      before: last.created_at,
    });
    if (result.success && result.data) {
      setEntries((prev) => [...prev, ...result.data!]);
      setHasMore(result.data.length === 50);
    }
    setLoadingMore(false);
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
              Nobody has claimed admin access on this platform. Claim it now to view the audit log.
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-white">Audit Log</h1>
        <p className="mt-1 text-sm text-[#F8F9FA]/60">
          A record of actions taken through the platform admin tools (payouts, platform settings).
        </p>
      </div>

      {error ? <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">{error}</div> : null}

      <SectionPanel title="Filters">
        <form onSubmit={handleFilter} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <input
            type="text"
            placeholder="Action (e.g. payout.update_status)"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
          />
          <input
            type="text"
            placeholder="Target type (e.g. payout_request)"
            value={targetTypeFilter}
            onChange={(e) => setTargetTypeFilter(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-black transition hover:bg-[#B8EF00]"
          >
            <History className="h-4 w-4" />
            Apply
          </button>
        </form>
      </SectionPanel>

      <SectionPanel title="Entries" subtitle={`${entries.length} loaded`}>
        {entries.length === 0 ? (
          <p className="text-sm text-[#F8F9FA]/50">No audit log entries yet.</p>
        ) : (
          <div className="space-y-2">
            {entries.map((entry) => {
              const expanded = expandedId === entry.id;
              return (
                <div key={entry.id} className="rounded-xl bg-[#11151E] px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : entry.id)}
                    className="flex w-full items-center justify-between gap-3 text-left"
                  >
                    <div>
                      <p className="text-sm font-medium text-white">{entry.action}</p>
                      <p className="text-xs text-[#F8F9FA]/50">
                        {entry.target_type}
                        {entry.target_email ? ` · ${entry.target_email}` : entry.target_id ? ` · ${entry.target_id}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-xs text-[#F8F9FA]/40">
                      {new Date(entry.created_at).toLocaleString()}
                      {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </div>
                  </button>
                  {expanded ? (
                    <pre className="mt-2 overflow-x-auto rounded-xl bg-[#0B0E13] px-3 py-2 font-mono text-xs text-[#F8F9FA]/70">
                      {JSON.stringify(
                        {
                          admin_id: entry.admin_id,
                          target_id: entry.target_id,
                          ip_address: entry.ip_address,
                          details: entry.details,
                        },
                        null,
                        2
                      )}
                    </pre>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
        {hasMore && entries.length > 0 ? (
          <button
            type="button"
            onClick={handleLoadMore}
            disabled={loadingMore}
            className="mt-3 w-full rounded-xl border border-white/10 py-2 text-xs font-medium text-[#F8F9FA]/70 transition hover:bg-white/5 disabled:opacity-60"
          >
            {loadingMore ? 'Loading…' : 'Load more'}
          </button>
        ) : null}
      </SectionPanel>
    </div>
  );
}
