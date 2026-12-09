'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Mail, Loader2, RefreshCw } from 'lucide-react';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import { listEmailLogs, type EmailLogEntry } from '@/lib/services/email-logs.service';

const STATUS_COLORS: Record<string, string> = {
  sent: 'bg-[#10B981]/10 text-[#10B981] border-[#10B981]/30',
  failed: 'bg-red-500/10 text-red-400 border-red-500/30',
};

function statusClass(status: string | null): string {
  return STATUS_COLORS[status ?? ''] || 'bg-white/5 text-[#F8F9FA]/60 border-white/10';
}

export default function EmailLogsPage() {
  const { currentBusiness } = useBusinessContext();
  const [logs, setLogs] = useState<EmailLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [templateFilter, setTemplateFilter] = useState('');

  const load = useCallback(async () => {
    if (!currentBusiness) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const result = await listEmailLogs(currentBusiness.id, {
      status: statusFilter || undefined,
      template: templateFilter || undefined,
    });
    if (result.success && result.data) {
      setLogs(result.data);
    } else {
      setError(result.error?.message || 'Failed to load email logs');
    }
    setLoading(false);
  }, [currentBusiness, statusFilter, templateFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const templates = Array.from(new Set(logs.map((l) => l.template).filter(Boolean))) as string[];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">Email Logs</h1>
          <p className="mt-1 text-sm text-[#F8F9FA]/60">
            A record of transactional emails sent by this business (team invites, invoices, workflow actions).
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-2xl border border-white/10 px-4 py-2 text-sm font-medium text-[#F8F9FA]/70 transition hover:bg-white/5 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error ? <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">{error}</div> : null}

      <div className="flex flex-wrap gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white focus:border-[#C8FF00]/40 focus:outline-hidden"
        >
          <option value="">All statuses</option>
          <option value="sent">Sent</option>
          <option value="failed">Failed</option>
        </select>
        <select
          value={templateFilter}
          onChange={(e) => setTemplateFilter(e.target.value)}
          className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white focus:border-[#C8FF00]/40 focus:outline-hidden"
        >
          <option value="">All templates</option>
          {templates.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-[#F8F9FA]/60">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading…
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-[1.75rem] border border-white/10 bg-[#0E1116]/90 p-10 text-center">
          <Mail className="mx-auto h-8 w-8 text-[#F8F9FA]/30" />
          <p className="mt-3 text-sm text-[#F8F9FA]/50">No emails logged yet.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#0E1116]/90">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wide text-[#F8F9FA]/40">
                <th className="px-4 py-3">Recipient</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Template</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Sent</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} className="border-b border-white/5 last:border-0">
                  <td className="px-4 py-3 text-white">
                    {log.to_name ? `${log.to_name} <${log.to_email}>` : log.to_email}
                  </td>
                  <td className="px-4 py-3 text-[#F8F9FA]/70">{log.subject}</td>
                  <td className="px-4 py-3 text-[#F8F9FA]/50">{log.template || '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full border px-2.5 py-1 text-xs font-medium ${statusClass(log.status)}`}>
                      {log.status || 'unknown'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#F8F9FA]/50">{new Date(log.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
