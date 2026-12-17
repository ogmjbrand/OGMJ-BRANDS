'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Phone, Mail, Users as UsersIcon, StickyNote, CheckSquare, Plus, Trash2, X, AlertCircle, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import { listInteractions, createInteraction, deleteInteraction } from '@/lib/services/crm';
import type { Interaction, InteractionType, InteractionDirection } from '@/lib/types';

const TYPE_ICONS: Record<InteractionType, React.ComponentType<{ className?: string }>> = {
  call: Phone,
  email: Mail,
  meeting: UsersIcon,
  note: StickyNote,
  task: CheckSquare,
};

const EMPTY_FORM = {
  type: 'call' as InteractionType,
  subject: '',
  body: '',
  direction: 'outbound' as InteractionDirection,
  outcome: '',
  duration_secs: '',
};

export function InteractionsPanel({
  businessId,
  contactId,
  dealId,
  title,
  onClose,
}: {
  businessId: string;
  contactId?: string;
  dealId?: string;
  title: string;
  onClose: () => void;
}) {
  const [items, setItems] = useState<Interaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await listInteractions(businessId, { contactId, dealId });
    if (result.success && result.data) {
      setItems(result.data);
    } else {
      setError(result.error?.message || 'Failed to load activity');
    }
    setLoading(false);
  }, [businessId, contactId, dealId]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!contactId) return;

    setSaving(true);
    setError(null);
    const result = await createInteraction(businessId, contactId, {
      type: form.type,
      subject: form.subject.trim() || undefined,
      body: form.body.trim() || undefined,
      direction: form.direction,
      outcome: form.outcome.trim() || undefined,
      duration_secs: form.duration_secs ? Number(form.duration_secs) : undefined,
      deal_id: dealId || undefined,
      metadata: {},
    });
    setSaving(false);

    if (!result.success) {
      setError(result.error?.message || 'Failed to log activity');
      return;
    }
    setForm(EMPTY_FORM);
    load();
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Delete this activity entry?')) return;
    setDeletingId(id);
    const result = await deleteInteraction(businessId, id);
    if (result.success) {
      setItems((prev) => prev.filter((i) => i.id !== id));
    } else {
      alert(result.error?.message || 'Failed to delete (you may not have permission)');
    }
    setDeletingId(null);
  }

  return (
    <Portal>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
        <div className="w-full max-w-lg space-y-4 rounded-xl border border-[#C8FF00]/20 bg-[#0E1116] p-6 max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-white">Activity — {title}</h2>
            <button onClick={onClose} className="text-[#F8F9FA]/40 hover:text-[#F8F9FA]/70 transition">
              <X className="w-5 h-5" />
            </button>
          </div>

          {error && (
            <div className="p-3 bg-[#FF6B6B]/10 border border-[#FF6B6B]/20 rounded-lg flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-[#FF6B6B] shrink-0 mt-0.5" />
              <p className="text-[#FF6B6B] text-xs">{error}</p>
            </div>
          )}

          {loading ? (
            <p className="text-sm text-[#C8FF00]/60">Loading activity…</p>
          ) : items.length === 0 ? (
            <p className="text-sm text-[#C8FF00]/40">No activity logged yet.</p>
          ) : (
            <div className="space-y-2">
              {items.map((item) => {
                const Icon = TYPE_ICONS[item.type] || StickyNote;
                const DirIcon = item.direction === 'inbound' ? ArrowDownLeft : ArrowUpRight;
                return (
                  <div key={item.id} className="flex items-start justify-between gap-2 rounded-lg border border-[#C8FF00]/10 bg-[#07070A] p-3">
                    <div className="flex items-start gap-2 min-w-0">
                      <Icon className="w-4 h-4 text-[#C8FF00] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white flex items-center gap-1.5">
                          {item.subject || item.type}
                          {item.direction && <DirIcon className="w-3 h-3 text-[#C8FF00]/50" />}
                        </p>
                        {item.body ? <p className="text-xs text-[#C8FF00]/50 mt-0.5">{item.body}</p> : null}
                        <p className="text-[10px] text-[#C8FF00]/30 mt-1">
                          {new Date(item.created_at).toLocaleString()}
                          {item.outcome ? ` · ${item.outcome}` : ''}
                          {item.duration_secs ? ` · ${Math.round(item.duration_secs / 60)}m` : ''}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDelete(item.id)}
                      disabled={deletingId === item.id}
                      className="text-red-400/60 hover:text-red-400 transition disabled:opacity-50 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {contactId ? (
            <form onSubmit={handleCreate} className="space-y-2 border-t border-[#C8FF00]/10 pt-4">
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={form.type}
                  onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as InteractionType }))}
                  className="rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-2 py-1.5 text-sm text-white outline-hidden focus:border-[#C8FF00]"
                >
                  <option value="call">Call</option>
                  <option value="email">Email</option>
                  <option value="meeting">Meeting</option>
                  <option value="note">Note</option>
                  <option value="task">Task</option>
                </select>
                <select
                  value={form.direction}
                  onChange={(e) => setForm((f) => ({ ...f, direction: e.target.value as InteractionDirection }))}
                  className="rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-2 py-1.5 text-sm text-white outline-hidden focus:border-[#C8FF00]"
                >
                  <option value="outbound">Outbound</option>
                  <option value="inbound">Inbound</option>
                </select>
              </div>
              <input
                type="text"
                placeholder="Subject (e.g. Discovery call)"
                value={form.subject}
                onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-sm text-white outline-hidden focus:border-[#C8FF00]"
              />
              <textarea
                placeholder="Notes (optional)"
                rows={2}
                value={form.body}
                onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
                className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-sm text-white outline-hidden focus:border-[#C8FF00]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Outcome (optional)"
                  value={form.outcome}
                  onChange={(e) => setForm((f) => ({ ...f, outcome: e.target.value }))}
                  className="rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-sm text-white outline-hidden focus:border-[#C8FF00]"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Duration (secs)"
                  value={form.duration_secs}
                  onChange={(e) => setForm((f) => ({ ...f, duration_secs: e.target.value }))}
                  className="rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-sm text-white outline-hidden focus:border-[#C8FF00]"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                {saving ? 'Logging…' : 'Log activity'}
              </button>
            </form>
          ) : (
            <p className="text-xs text-[#C8FF00]/30 border-t border-[#C8FF00]/10 pt-3">
              Logging new activity from a deal is read-only here — log it from the related contact instead.
            </p>
          )}
        </div>
      </div>
    </Portal>
  );
}
