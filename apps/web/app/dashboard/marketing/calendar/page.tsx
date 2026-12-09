'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, CalendarDays, AlertCircle } from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import {
  listContentCalendarEntries,
  createContentCalendarEntry,
  updateContentCalendarEntry,
  deleteContentCalendarEntry,
  listCampaignsForPicker,
  type ContentCalendarEntry,
  type ContentCalendarStatus,
} from '@/lib/services/content-calendar.service';

const STATUS_STYLES: Record<ContentCalendarStatus, string> = {
  planned: 'border border-cyan-500/40 bg-cyan-500/10 text-cyan-300',
  scheduled: 'border border-yellow-500/40 bg-yellow-500/10 text-yellow-300',
  published: 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  cancelled: 'border border-gray-500/40 bg-gray-500/10 text-gray-300',
  failed: 'border border-red-500/40 bg-red-500/10 text-red-300',
};

const STATUS_OPTIONS: ContentCalendarStatus[] = ['planned', 'scheduled', 'published', 'cancelled', 'failed'];

const EMPTY_FORM = {
  title: '',
  content: '',
  platform: '',
  post_type: 'post',
  scheduled_at: '',
  campaign_id: '',
};

function groupByDay(entries: ContentCalendarEntry[]) {
  const groups = new Map<string, ContentCalendarEntry[]>();
  for (const entry of entries) {
    const day = new Date(entry.scheduled_at).toISOString().slice(0, 10);
    if (!groups.has(day)) groups.set(day, []);
    groups.get(day)!.push(entry);
  }
  return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
}

export default function ContentCalendarPage() {
  const { currentBusiness } = useBusinessContext();
  const [entries, setEntries] = useState<ContentCalendarEntry[]>([]);
  const [campaigns, setCampaigns] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [actioningId, setActioningId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!currentBusiness) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const [entriesResult, campaignsResult] = await Promise.all([
      listContentCalendarEntries(currentBusiness.id),
      listCampaignsForPicker(currentBusiness.id),
    ]);
    if (entriesResult.success && entriesResult.data) {
      setEntries(entriesResult.data);
    } else {
      setError(entriesResult.error?.message || 'Failed to load the content calendar');
    }
    if (campaignsResult.success && campaignsResult.data) {
      setCampaigns(campaignsResult.data);
    }
    setLoading(false);
  }, [currentBusiness]);

  useEffect(() => {
    load();
  }, [load]);

  function openCreateModal() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, scheduled_at: new Date().toISOString().slice(0, 16) });
    setShowModal(true);
  }

  function openEditModal(entry: ContentCalendarEntry) {
    setEditingId(entry.id);
    setForm({
      title: entry.title,
      content: entry.content || '',
      platform: entry.platform || '',
      post_type: entry.post_type,
      scheduled_at: entry.scheduled_at.slice(0, 16),
      campaign_id: entry.campaign_id || '',
    });
    setShowModal(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!currentBusiness || !form.title.trim() || !form.scheduled_at) return;

    setSaving(true);
    setError(null);
    const payload = {
      title: form.title.trim(),
      content: form.content.trim() || undefined,
      platform: form.platform.trim() || undefined,
      post_type: form.post_type,
      scheduled_at: new Date(form.scheduled_at).toISOString(),
      campaign_id: form.campaign_id || null,
    };

    const result = editingId
      ? await updateContentCalendarEntry(currentBusiness.id, editingId, payload)
      : await createContentCalendarEntry(currentBusiness.id, payload);

    setSaving(false);
    if (!result.success) {
      setError(result.error?.message || 'Failed to save calendar entry');
      return;
    }
    setShowModal(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    load();
  }

  async function handleStatusChange(entryId: string, status: ContentCalendarStatus) {
    if (!currentBusiness) return;
    setActioningId(entryId);
    const result = await updateContentCalendarEntry(currentBusiness.id, entryId, { status });
    if (result.success && result.data) {
      setEntries((prev) => prev.map((e) => (e.id === entryId ? (result.data as ContentCalendarEntry) : e)));
    }
    setActioningId(null);
  }

  async function handleDelete(entryId: string, title: string) {
    if (!currentBusiness) return;
    if (!window.confirm(`Delete "${title}" from the calendar? This cannot be undone.`)) return;
    setActioningId(entryId);
    const result = await deleteContentCalendarEntry(currentBusiness.id, entryId);
    if (result.success) {
      setEntries((prev) => prev.filter((e) => e.id !== entryId));
    } else {
      alert(result.error?.message || 'Failed to delete calendar entry');
    }
    setActioningId(null);
  }

  const groups = groupByDay(entries);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold text-white">Content Calendar</h1>
          <p className="text-[#C8FF00]/70 mt-2">Plan what goes out and when, across every channel</p>
        </div>
        <button
          onClick={openCreateModal}
          className="flex items-center gap-2 px-4 py-2 bg-[#C8FF00] text-[#07070A] rounded-lg font-semibold hover:bg-[#C8FF00]/90 transition"
        >
          <Plus className="w-5 h-5" />
          New Entry
        </button>
      </div>

      {error && (
        <div className="p-4 bg-[#FF6B6B]/10 border border-[#FF6B6B]/20 rounded-lg flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-[#FF6B6B] shrink-0 mt-0.5" />
          <p className="text-[#FF6B6B] text-sm">{error}</p>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center p-12">
          <div className="text-center space-y-4">
            <div className="inline-block w-8 h-8 border-4 border-[#C8FF00]/20 border-t-[#C8FF00] rounded-full animate-spin"></div>
            <p className="text-[#C8FF00]/70">Loading calendar...</p>
          </div>
        </div>
      ) : groups.length === 0 ? (
        <div className="p-12 text-center bg-[#0E1116] border border-[#C8FF00]/10 rounded-xl">
          <CalendarDays className="mx-auto mb-4 h-12 w-12 text-[#C8FF00]/30" />
          <p className="text-[#C8FF00]/70 mb-4">Nothing on the calendar yet</p>
          <button
            onClick={openCreateModal}
            className="px-4 py-2 bg-[#C8FF00]/20 text-[#C8FF00] rounded-lg font-medium hover:bg-[#C8FF00]/30 transition"
          >
            Plan your first post
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map(([day, dayEntries]) => (
            <div key={day} className="bg-[#0E1116] border border-[#C8FF00]/10 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-[#C8FF00] mb-4">
                {new Date(day).toLocaleDateString(undefined, {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </h3>
              <div className="space-y-3">
                {dayEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-3 bg-[#07070A] rounded-lg border border-[#C8FF00]/10 hover:border-[#C8FF00]/30 transition"
                    style={{ borderLeftColor: entry.color, borderLeftWidth: 3 }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        onClick={() => openEditModal(entry)}
                        className="text-left font-medium text-white text-sm hover:text-[#C8FF00] transition"
                      >
                        {entry.title}
                      </button>
                      <button
                        onClick={() => handleDelete(entry.id, entry.title)}
                        disabled={actioningId === entry.id}
                        className="text-red-400/70 hover:text-red-400 transition disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-[#C8FF00]/50">
                      {new Date(entry.scheduled_at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
                      {entry.platform ? ` · ${entry.platform}` : ''}
                      {entry.campaigns ? ` · ${entry.campaigns.name}` : ''}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded capitalize ${STATUS_STYLES[entry.status]}`}>
                        {entry.status}
                      </span>
                      {STATUS_OPTIONS.filter((s) => s !== entry.status).map((s) => (
                        <button
                          key={s}
                          onClick={() => handleStatusChange(entry.id, s)}
                          disabled={actioningId === entry.id}
                          className="rounded-full border border-[#C8FF00]/20 px-2 py-0.5 text-[10px] font-medium capitalize text-[#C8FF00] transition hover:bg-[#C8FF00]/10 disabled:opacity-50"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        // Portaled: see components/ui/portal.tsx's doc comment.
        <Portal>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md space-y-4 rounded-xl border border-[#C8FF00]/20 bg-[#0E1116] p-6">
              <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                <CalendarDays className="w-5 h-5 text-[#C8FF00]" />
                {editingId ? 'Edit calendar entry' : 'New calendar entry'}
              </h2>
              <form onSubmit={handleSave} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Title"
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                />
                <textarea
                  placeholder="Notes / draft content"
                  rows={3}
                  value={form.content}
                  onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
                  className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Platform (e.g. Instagram)"
                    value={form.platform}
                    onChange={(e) => setForm((f) => ({ ...f, platform: e.target.value }))}
                    className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                  />
                  <input
                    type="datetime-local"
                    required
                    value={form.scheduled_at}
                    onChange={(e) => setForm((f) => ({ ...f, scheduled_at: e.target.value }))}
                    className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                  />
                </div>
                <select
                  value={form.campaign_id}
                  onChange={(e) => setForm((f) => ({ ...f, campaign_id: e.target.value }))}
                  className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                >
                  <option value="">No linked campaign</option>
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false);
                      setEditingId(null);
                    }}
                    className="flex-1 rounded-lg bg-[#C8FF00]/10 px-4 py-2 text-sm font-medium text-[#C8FF00]/70 transition hover:bg-[#C8FF00]/20"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 rounded-lg bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:opacity-50"
                  >
                    {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
}
