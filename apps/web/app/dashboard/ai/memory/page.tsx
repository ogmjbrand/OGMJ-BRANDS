'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BrainCircuit, Plus, Trash2, Pencil, X } from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import { SectionPanel } from '@/components/dashboard/EmpireCards';
import {
  listAiMemory,
  createAiMemory,
  updateAiMemory,
  deleteAiMemory,
  type AiMemoryEntry,
} from '@/lib/services/ai-memory.service';

const EMPTY_FORM = { category: '', key: '', value: '', summary: '', priority: 0 };

export default function AiMemoryPage() {
  const { currentBusiness } = useBusinessContext();
  const [entries, setEntries] = useState<AiMemoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<AiMemoryEntry | 'new' | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = useCallback(async () => {
    if (!currentBusiness) return;
    setLoading(true);
    const result = await listAiMemory(currentBusiness.id);
    if (result.success && result.data) setEntries(result.data);
    else setError(result.error?.message || 'Failed to load business memory');
    setLoading(false);
  }, [currentBusiness]);

  useEffect(() => {
    load();
  }, [load]);

  function startEdit(entry?: AiMemoryEntry) {
    if (entry) {
      setEditing(entry);
      setForm({
        category: entry.category,
        key: entry.key,
        value: entry.value,
        summary: entry.summary || '',
        priority: entry.priority,
      });
    } else {
      setEditing('new');
      setForm(EMPTY_FORM);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!currentBusiness || !form.category.trim() || !form.key.trim() || !form.value.trim()) return;
    setSaving(true);
    setError(null);

    const result =
      editing && editing !== 'new'
        ? await updateAiMemory(currentBusiness.id, editing.id, {
            category: form.category,
            key: form.key,
            value: form.value,
            summary: form.summary || undefined,
            priority: form.priority,
          })
        : await createAiMemory(currentBusiness.id, {
            category: form.category,
            key: form.key,
            value: form.value,
            summary: form.summary || undefined,
            priority: form.priority,
          });

    if (result.success) {
      setEditing(null);
      load();
    } else {
      setError(result.error?.message || 'Failed to save memory entry');
    }
    setSaving(false);
  }

  async function handleDelete(memoryId: string) {
    if (!currentBusiness) return;
    if (!confirm('Delete this memory entry?')) return;
    const result = await deleteAiMemory(currentBusiness.id, memoryId);
    if (result.success) setEntries((prev) => prev.filter((e) => e.id !== memoryId));
    else alert(result.error?.message || 'Failed to delete memory entry');
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard/ai" className="inline-flex items-center gap-1.5 text-sm text-[#C8FF00] hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to AI
        </Link>
        <div className="mt-2 flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-white">Business Memory</h1>
            <p className="mt-1 text-sm text-[#F8F9FA]/60">
              Durable facts about this business, organized by category and key. Nothing here is read or written
              automatically yet -- this is the memory library for AI features to use going forward.
            </p>
          </div>
          <button
            type="button"
            onClick={() => startEdit()}
            className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-black transition hover:bg-[#B8EF00]"
          >
            <Plus className="h-4 w-4" />
            New memory
          </button>
        </div>
      </div>

      <SectionPanel title="Memory entries" subtitle={loading ? undefined : `${entries.length} entr${entries.length === 1 ? 'y' : 'ies'}`}>
        {error ? <p className="mb-2 text-xs text-red-400">{error}</p> : null}
        {loading ? (
          <p className="text-sm text-[#F8F9FA]/50">Loading…</p>
        ) : entries.length === 0 ? (
          <p className="text-sm text-[#F8F9FA]/50">No memory entries yet.</p>
        ) : (
          <div className="space-y-2">
            {entries.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#11151E] px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#C8FF00]/10 text-[#C8FF00]">
                    <BrainCircuit className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">
                      {entry.category} · {entry.key}
                    </p>
                    <p className="truncate text-xs text-[#F8F9FA]/50">{entry.summary || entry.value}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(entry)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 text-[#F8F9FA]/60 transition hover:bg-white/10"
                    title="Edit"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(entry.id)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-red-500/20 text-red-400 transition hover:bg-red-500/10"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionPanel>

      {editing ? (
        <Portal>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setEditing(null)}>
            <div
              className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#0E1116] p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">{editing === 'new' ? 'New memory entry' : 'Edit memory entry'}</h3>
                <button type="button" onClick={() => setEditing(null)} className="text-[#F8F9FA]/50 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleSave} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    placeholder="Category (e.g. brand_voice)"
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Key (e.g. tone)"
                    value={form.key}
                    onChange={(e) => setForm((f) => ({ ...f, key: e.target.value }))}
                    className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
                  />
                </div>
                <textarea
                  required
                  rows={4}
                  placeholder="Value"
                  value={form.value}
                  onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))}
                  className="w-full rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
                />
                <input
                  type="text"
                  placeholder="Short summary (optional)"
                  value={form.summary}
                  onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
                  className="w-full rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
                />
                <div>
                  <label className="mb-1 block text-xs text-[#F8F9FA]/50">Priority</label>
                  <input
                    type="number"
                    value={form.priority}
                    onChange={(e) => setForm((f) => ({ ...f, priority: Number(e.target.value) || 0 }))}
                    className="w-full rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white focus:border-[#C8FF00]/40 focus:outline-hidden"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-black transition hover:bg-[#B8EF00] disabled:opacity-60"
                >
                  {saving ? 'Saving…' : 'Save memory'}
                </button>
              </form>
            </div>
          </div>
        </Portal>
      ) : null}
    </div>
  );
}
