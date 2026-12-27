'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Megaphone, CalendarClock, Trash2, Ban } from 'lucide-react';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import { SectionPanel } from '@/components/dashboard/EmpireCards';
import {
  listCampaigns,
  createCampaign,
  deleteCampaign,
  scheduleCampaign,
  cancelCampaign,
  type Campaign,
} from '@/lib/services/campaigns.service';

const CAMPAIGN_TYPES = ['email', 'sms', 'push', 'social', 'other'];

export default function CampaignsPage() {
  const { currentBusiness } = useBusinessContext();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [form, setForm] = useState({ name: '', type: 'email', subject: '', scheduledAt: '' });

  const load = useCallback(async () => {
    if (!currentBusiness) return;
    setLoading(true);
    const result = await listCampaigns(currentBusiness.id);
    if (result.success && result.data) setCampaigns(result.data);
    setLoading(false);
  }, [currentBusiness]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!currentBusiness || !form.name.trim()) return;
    setCreating(true);
    setError(null);
    const result = await createCampaign({
      businessId: currentBusiness.id,
      name: form.name,
      type: form.type,
      subject: form.subject || undefined,
    });
    if (result.success) {
      setForm({ name: '', type: 'email', subject: '', scheduledAt: '' });
      setMessage('Campaign saved as draft.');
      load();
    } else {
      setError(result.error?.message || 'Failed to create campaign');
    }
    setCreating(false);
  }

  async function handleSchedule(id: string) {
    const scheduledAt = form.scheduledAt || new Date(Date.now() + 86400000).toISOString();
    setBusyId(id);
    setError(null);
    const result = await scheduleCampaign(id, scheduledAt);
    if (result.success) {
      setMessage('Campaign scheduled.');
      load();
    } else {
      setError(result.error?.message || 'Failed to schedule campaign');
    }
    setBusyId(null);
  }

  async function handleCancel(id: string) {
    if (!confirm('Cancel this scheduled campaign?')) return;
    setBusyId(id);
    const result = await cancelCampaign(id);
    if (result.success) load();
    else setError(result.error?.message || 'Failed to cancel campaign');
    setBusyId(null);
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this draft campaign?')) return;
    setBusyId(id);
    await deleteCampaign(id);
    load();
    setBusyId(null);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-white">Campaigns</h1>
        <p className="mt-1 text-sm text-[#F8F9FA]/60">
          Plan and track campaigns across any channel in one place — draft, schedule, and status-track. For
          channel-specific sending, use Email Marketing, Advertising, or WhatsApp Marketing.
        </p>
      </div>

      <SectionPanel title="New campaign">
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              placeholder="Campaign name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
            />
            <select
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
              className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white focus:border-[#C8FF00]/40 focus:outline-hidden"
            >
              {CAMPAIGN_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            placeholder="Subject / headline (optional)"
            value={form.subject}
            onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
            className="w-full rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
          />
          <input
            type="datetime-local"
            value={form.scheduledAt}
            onChange={(e) => setForm((f) => ({ ...f, scheduledAt: e.target.value }))}
            className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white focus:border-[#C8FF00]/40 focus:outline-hidden"
            title="Used if you schedule this campaign after creating it"
          />
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-black transition hover:bg-[#B8EF00] disabled:opacity-60"
          >
            <Megaphone className="h-4 w-4" />
            {creating ? 'Saving…' : 'Save as draft'}
          </button>
          {error ? <p className="text-xs text-red-400">{error}</p> : null}
          {message ? <p className="text-xs text-[#10B981]">{message}</p> : null}
        </form>
      </SectionPanel>

      <SectionPanel
        title="All campaigns"
        subtitle={loading ? undefined : `${campaigns.length} campaign${campaigns.length === 1 ? '' : 's'}`}
      >
        {loading ? (
          <p className="text-sm text-[#F8F9FA]/50">Loading…</p>
        ) : campaigns.length === 0 ? (
          <p className="text-sm text-[#F8F9FA]/50">No campaigns yet.</p>
        ) : (
          <div className="space-y-2">
            {campaigns.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#11151E] px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-white">{c.name}</p>
                  <p className="text-xs text-[#F8F9FA]/50">
                    {c.type}
                    {c.subject ? ` · ${c.subject}` : ''}
                  </p>
                  <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-[#F8F9FA]/40">
                    <span
                      className={
                        c.status === 'sent'
                          ? 'text-[#10B981]'
                          : c.status === 'cancelled'
                            ? 'text-red-400'
                            : 'text-[#C8FF00]'
                      }
                    >
                      {c.status}
                    </span>
                    {c.scheduled_at ? ` · ${new Date(c.scheduled_at).toLocaleString()}` : ''}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {c.status === 'draft' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSchedule(c.id)}
                        disabled={busyId === c.id}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8FF00]/30 bg-[#C8FF00]/10 px-3 py-1.5 text-xs font-medium text-[#C8FF00] transition hover:bg-[#C8FF00]/20 disabled:opacity-60"
                      >
                        <CalendarClock className="h-3.5 w-3.5" />
                        {busyId === c.id ? 'Scheduling…' : 'Schedule'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c.id)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-red-500/20 text-red-400 transition hover:bg-red-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : null}
                  {c.status === 'scheduled' ? (
                    <button
                      type="button"
                      onClick={() => handleCancel(c.id)}
                      disabled={busyId === c.id}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/20 px-3 py-1.5 text-xs font-medium text-red-400 transition hover:bg-red-500/10 disabled:opacity-60"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      Cancel
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionPanel>
    </div>
  );
}
