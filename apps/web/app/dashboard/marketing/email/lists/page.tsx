'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Users, Plus, Trash2, ArrowUpRight } from 'lucide-react';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import { SectionPanel } from '@/components/dashboard/EmpireCards';
import {
  listSubscriberLists,
  createSubscriberList,
  updateSubscriberList,
  deleteSubscriberList,
} from '@/lib/services/subscriber-lists.service';
import type { SubscriberList } from '@/lib/types';

export default function SubscriberListsPage() {
  const { currentBusiness } = useBusinessContext();
  const [lists, setLists] = useState<SubscriberList[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: '', description: '' });

  const load = useCallback(async () => {
    if (!currentBusiness) return;
    setLoading(true);
    const result = await listSubscriberLists(currentBusiness.id);
    if (result.success && result.data) setLists(result.data);
    else setError(result.error?.message || 'Failed to load lists');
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
    const result = await createSubscriberList(currentBusiness.id, {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
    });
    if (result.success) {
      setForm({ name: '', description: '' });
      load();
    } else {
      setError(result.error?.message || 'Failed to create list');
    }
    setCreating(false);
  }

  async function handleToggleActive(list: SubscriberList) {
    if (!currentBusiness) return;
    const result = await updateSubscriberList(currentBusiness.id, list.id, { is_active: !list.is_active });
    if (result.success) load();
  }

  async function handleDelete(listId: string) {
    if (!currentBusiness) return;
    if (!confirm('Delete this list? Contacts stay in your CRM, only the list and its membership are removed.')) return;
    const result = await deleteSubscriberList(currentBusiness.id, listId);
    if (result.success) setLists((prev) => prev.filter((l) => l.id !== listId));
    else alert(result.error?.message || 'Failed to delete list');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-white">Subscriber Lists</h1>
        <p className="mt-1 text-sm text-[#F8F9FA]/60">
          Group your contacts into named audiences. Use a list&apos;s recipient filter when you draft a campaign.
        </p>
      </div>

      <SectionPanel title="New list">
        <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <input
            type="text"
            required
            placeholder="List name (e.g. VIP customers)"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
          />
          <input
            type="text"
            placeholder="Description (optional)"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            className="rounded-xl border border-white/10 bg-[#11151E] px-3 py-2 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
          />
          <button
            type="submit"
            disabled={creating || !form.name.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-black transition hover:bg-[#B8EF00] disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {creating ? 'Creating…' : 'Create list'}
          </button>
        </form>
        {error ? <p className="mt-2 text-xs text-red-400">{error}</p> : null}
      </SectionPanel>

      <SectionPanel title="Your lists" subtitle={loading ? undefined : `${lists.length} list${lists.length === 1 ? '' : 's'}`}>
        {loading ? (
          <p className="text-sm text-[#F8F9FA]/50">Loading…</p>
        ) : lists.length === 0 ? (
          <p className="text-sm text-[#F8F9FA]/50">No lists yet. Create one above to start grouping contacts.</p>
        ) : (
          <div className="space-y-2">
            {lists.map((list) => (
              <div key={list.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#11151E] px-4 py-3">
                <Link href={`/dashboard/marketing/email/lists/${list.id}`} className="flex min-w-0 flex-1 items-center gap-3 group">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#C8FF00]/10 text-[#C8FF00]">
                    <Users className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white group-hover:underline">{list.name}</p>
                    <p className="text-xs text-[#F8F9FA]/50">
                      {list.count} subscriber{list.count === 1 ? '' : 's'}
                      {list.double_optin ? ' · double opt-in' : ''}
                      {!list.is_active ? ' · paused' : ''}
                    </p>
                  </div>
                  <ArrowUpRight className="ml-auto h-4 w-4 shrink-0 text-[#F8F9FA]/30 group-hover:text-[#C8FF00]" />
                </Link>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleActive(list)}
                    className={`rounded-lg px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider transition ${
                      list.is_active
                        ? 'border border-[#10B981]/20 bg-[#10B981]/10 text-[#10B981] hover:bg-[#10B981]/20'
                        : 'border border-white/10 bg-white/5 text-[#F8F9FA]/50 hover:bg-white/10'
                    }`}
                  >
                    {list.is_active ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(list.id)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-red-500/20 text-red-400 transition hover:bg-red-500/10"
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
