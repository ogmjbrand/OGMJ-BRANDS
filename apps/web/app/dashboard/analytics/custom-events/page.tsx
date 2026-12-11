'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Activity, Plus, Trash2, X } from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import {
  listAnalyticsEvents,
  logAnalyticsEvent,
  deleteAnalyticsEvent,
  summarizeEventTypeCounts,
  type AnalyticsEvent,
} from '@/lib/services/analytics-events.service';

const EMPTY_FORM = { eventType: '', eventName: '', value: '' };

export default function CustomEventsPage() {
  const { currentBusiness } = useBusinessContext();
  const [events, setEvents] = useState<AnalyticsEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!currentBusiness) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const result = await listAnalyticsEvents(currentBusiness.id, { eventType: typeFilter || undefined });
    if (result.success && result.data) {
      setEvents(result.data);
    } else {
      setError(result.error?.message || 'Failed to load events');
    }
    setLoading(false);
  }, [currentBusiness, typeFilter]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!currentBusiness || !form.eventType.trim() || !form.eventName.trim()) return;
    setSaving(true);
    setError(null);
    const result = await logAnalyticsEvent(currentBusiness.id, {
      eventType: form.eventType.trim(),
      eventName: form.eventName.trim(),
      value: form.value ? Number(form.value) : undefined,
    });
    if (result.success) {
      setShowModal(false);
      setForm(EMPTY_FORM);
      await load();
    } else {
      setError(result.error?.message || 'Failed to log event');
    }
    setSaving(false);
  }

  async function handleDelete(id: string) {
    if (!currentBusiness) return;
    if (!confirm('Delete this event?')) return;
    await deleteAnalyticsEvent(currentBusiness.id, id);
    load();
  }

  const typeCounts = summarizeEventTypeCounts(events);

  if (loading) {
    return <div className="text-sm text-[#F8F9FA]/60">Loading…</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">Custom Events</h1>
          <p className="mt-1 text-sm text-[#F8F9FA]/60">
            A lightweight event log for tracking business-defined metrics, separate from the visitor analytics above.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-black transition hover:bg-[#B8EF00]"
        >
          <Plus className="h-4 w-4" />
          Log event
        </button>
      </div>

      {error ? <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">{error}</div> : null}

      {typeCounts.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {typeCounts.map((tc) => (
            <button
              key={tc.eventType}
              type="button"
              onClick={() => setTypeFilter(typeFilter === tc.eventType ? '' : tc.eventType)}
              className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                typeFilter === tc.eventType
                  ? 'border-[#C8FF00]/40 bg-[#C8FF00]/10 text-[#C8FF00]'
                  : 'border-white/10 text-[#F8F9FA]/70 hover:bg-white/5'
              }`}
            >
              <Activity className="h-3 w-3" />
              {tc.eventType}
              <span className="rounded-full bg-white/10 px-1.5 text-[10px]">{tc.count}</span>
            </button>
          ))}
        </div>
      ) : null}

      <div className="rounded-[1.75rem] border border-white/10 bg-[#0E1116]/90 p-4">
        {events.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#F8F9FA]/50">No events logged yet.</p>
        ) : (
          <div className="space-y-2">
            {events.map((event) => (
              <div key={event.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#11151E] px-4 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-[#F8F9FA]/70">
                      {event.event_type}
                    </span>
                    <p className="truncate text-sm font-medium text-white">{event.event_name}</p>
                    {event.value != null ? <span className="text-xs text-[#C8FF00]">{event.value}</span> : null}
                  </div>
                  <p className="mt-0.5 text-xs text-[#F8F9FA]/40">
                    {event.created_at ? new Date(event.created_at).toLocaleString() : '—'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(event.id)}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-red-500/20 text-red-400 transition hover:bg-red-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {showModal ? (
        <Portal>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-md rounded-[1.75rem] border border-white/10 bg-[#0E1116] p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-white">Log a custom event</h2>
                <button type="button" onClick={() => setShowModal(false)} className="text-[#F8F9FA]/50 hover:text-white">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <form onSubmit={handleCreate} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Event type (e.g. feature_used)"
                  value={form.eventType}
                  onChange={(e) => setForm((f) => ({ ...f, eventType: e.target.value }))}
                  className="w-full rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
                />
                <input
                  type="text"
                  required
                  placeholder="Event name"
                  value={form.eventName}
                  onChange={(e) => setForm((f) => ({ ...f, eventName: e.target.value }))}
                  className="w-full rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
                />
                <input
                  type="number"
                  placeholder="Value (optional)"
                  value={form.value}
                  onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))}
                  className="w-full rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded-2xl bg-[#C8FF00] py-2.5 text-sm font-semibold text-black transition hover:bg-[#B8EF00] disabled:opacity-60"
                >
                  {saving ? 'Saving…' : 'Log event'}
                </button>
              </form>
            </div>
          </div>
        </Portal>
      ) : null}
    </div>
  );
}
