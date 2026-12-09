'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, ShieldAlert, Loader2, Trash2, Clock, CheckCircle2, XCircle } from 'lucide-react';
import { SectionPanel } from '@/components/dashboard/EmpireCards';
import {
  getPlatformAdminStatus,
  claimFirstPlatformAdmin,
  listCronJobLogs,
  deleteCronJobLog,
  type PlatformAdminStatus,
  type CronJobLog,
} from '@/lib/services/admin.service';

function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase();
  if (normalized === 'success' || normalized === 'completed' || normalized === 'ok') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#10B981]/10 px-2.5 py-0.5 text-xs font-medium text-[#10B981]">
        <CheckCircle2 className="h-3 w-3" /> {status}
      </span>
    );
  }
  if (normalized === 'failed' || normalized === 'error') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2.5 py-0.5 text-xs font-medium text-red-400">
        <XCircle className="h-3 w-3" /> {status}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-[#F8F9FA]/70">
      <Clock className="h-3 w-3" /> {status}
    </span>
  );
}

export default function CronJobLogsPage() {
  const [status, setStatus] = useState<PlatformAdminStatus | null>(null);
  const [logs, setLogs] = useState<CronJobLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jobNameFilter, setJobNameFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const adminStatus = await getPlatformAdminStatus();
    setStatus(adminStatus);

    if (adminStatus.isCurrentUserAdmin) {
      const result = await listCronJobLogs({
        jobName: jobNameFilter || undefined,
        status: statusFilter || undefined,
      });
      if (result.success && result.data) setLogs(result.data);
    }
    setLoading(false);
  }, [jobNameFilter, statusFilter]);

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

  async function handleDelete(id: string) {
    if (!confirm('Delete this log entry?')) return;
    await deleteCronJobLog(id);
    load();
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
              Nobody has claimed admin access on this platform. Claim it now to view system job logs.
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
        <h1 className="text-2xl font-semibold text-white">System Job Logs</h1>
        <p className="mt-1 text-sm text-[#F8F9FA]/60">Recent runs of scheduled background jobs across the platform.</p>
      </div>

      {error ? <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">{error}</div> : null}

      <SectionPanel title="Filters">
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            placeholder="Job name"
            value={jobNameFilter}
            onChange={(e) => setJobNameFilter(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
          />
          <input
            type="text"
            placeholder="Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
          />
        </div>
      </SectionPanel>

      <SectionPanel title="Job runs" subtitle={`${logs.length} log${logs.length === 1 ? '' : 's'}`}>
        {logs.length === 0 ? (
          <p className="text-sm text-[#F8F9FA]/50">No job runs logged yet.</p>
        ) : (
          <div className="space-y-2">
            {logs.map((log) => (
              <div key={log.id} className="rounded-xl bg-[#11151E] px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-white">{log.job_name}</p>
                      <StatusBadge status={log.status} />
                    </div>
                    <p className="mt-0.5 text-xs text-[#F8F9FA]/50">
                      {log.started_at ? new Date(log.started_at).toLocaleString() : '—'}
                      {log.duration_ms != null ? ` · ${log.duration_ms}ms` : ''}
                      {log.records_processed != null ? ` · ${log.records_processed} records` : ''}
                    </p>
                    {log.error ? <p className="mt-1 text-xs text-red-400">{log.error}</p> : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(log.id)}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-red-500/20 text-red-400 transition hover:bg-red-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionPanel>
    </div>
  );
}
