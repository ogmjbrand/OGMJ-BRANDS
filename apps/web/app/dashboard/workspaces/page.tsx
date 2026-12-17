'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { LayoutGrid, Plus, Trash2, Star, ArrowUpRight } from 'lucide-react';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import { SectionPanel } from '@/components/dashboard/EmpireCards';
import {
  listWorkspaces,
  createWorkspace,
  deleteWorkspace,
  setDefaultWorkspace,
} from '@/lib/services/workspaces.service';
import type { Workspace } from '@/lib/types';

const COLOR_PRESETS = ['#10B981', '#C8FF00', '#3B82F6', '#A855F7', '#F97316', '#EC4899'];

export default function WorkspacesPage() {
  const { currentBusiness } = useBusinessContext();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', color: COLOR_PRESETS[0] });

  const load = useCallback(async () => {
    if (!currentBusiness) return;
    setLoading(true);
    const result = await listWorkspaces(currentBusiness.id);
    if (result.success && result.data) setWorkspaces(result.data);
    else setError(result.error?.message || 'Failed to load workspaces');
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
    const result = await createWorkspace(currentBusiness.id, {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      color: form.color,
    });
    if (result.success) {
      setForm({ name: '', description: '', color: COLOR_PRESETS[0] });
      load();
    } else {
      setError(result.error?.message || 'Failed to create workspace');
    }
    setCreating(false);
  }

  async function handleSetDefault(workspaceId: string) {
    if (!currentBusiness) return;
    const result = await setDefaultWorkspace(currentBusiness.id, workspaceId);
    if (result.success) load();
    else alert(result.error?.message || 'Failed to set default workspace');
  }

  async function handleDelete(workspaceId: string) {
    if (!currentBusiness) return;
    if (!confirm('Delete this workspace? Its members will be removed from it. Business members themselves are unaffected.')) return;
    const result = await deleteWorkspace(currentBusiness.id, workspaceId);
    if (result.success) setWorkspaces((prev) => prev.filter((w) => w.id !== workspaceId));
    else alert(result.error?.message || 'Failed to delete workspace');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-white">Workspaces</h1>
        <p className="mt-1 text-sm text-[#F8F9FA]/60">
          Split your team into departments, projects, or client groups — each with its own members and roles.
        </p>
      </div>

      <SectionPanel title="New workspace">
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              placeholder="Workspace name (e.g. Design Team)"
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
          </div>
          <div className="flex items-center gap-2">
            {COLOR_PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setForm((f) => ({ ...f, color: c }))}
                className={`h-6 w-6 rounded-full border-2 transition ${form.color === c ? 'border-white' : 'border-transparent'}`}
                style={{ backgroundColor: c }}
                aria-label={`Color ${c}`}
              />
            ))}
            <button
              type="submit"
              disabled={creating || !form.name.trim()}
              className="ml-auto inline-flex items-center gap-2 rounded-2xl bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-black transition hover:bg-[#B8EF00] disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {creating ? 'Creating…' : 'Create workspace'}
            </button>
          </div>
          {error ? <p className="text-xs text-red-400">{error}</p> : null}
        </form>
      </SectionPanel>

      <SectionPanel title="Your workspaces" subtitle={loading ? undefined : `${workspaces.length} workspace${workspaces.length === 1 ? '' : 's'}`}>
        {loading ? (
          <p className="text-sm text-[#F8F9FA]/50">Loading…</p>
        ) : workspaces.length === 0 ? (
          <p className="text-sm text-[#F8F9FA]/50">No workspaces yet. Create one above.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {workspaces.map((ws) => (
              <div key={ws.id} className="rounded-xl bg-[#11151E] p-4">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/dashboard/workspaces/${ws.id}`} className="group flex min-w-0 items-center gap-2.5">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                      style={{ backgroundColor: `${ws.color}1a`, color: ws.color }}
                    >
                      <LayoutGrid className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 truncate text-sm font-medium text-white group-hover:underline">
                        {ws.name}
                        {ws.is_default ? <Star className="h-3 w-3 shrink-0 fill-[#C8FF00] text-[#C8FF00]" /> : null}
                      </p>
                      {ws.description ? <p className="truncate text-xs text-[#F8F9FA]/50">{ws.description}</p> : null}
                    </div>
                  </Link>
                  <Link href={`/dashboard/workspaces/${ws.id}`} className="shrink-0 text-[#F8F9FA]/30 hover:text-[#C8FF00]">
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  {!ws.is_default ? (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(ws.id)}
                      className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#F8F9FA]/60 transition hover:bg-white/10"
                    >
                      Set default
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => handleDelete(ws.id)}
                    className="ml-auto flex h-7 w-7 items-center justify-center rounded-lg border border-red-500/20 text-red-400 transition hover:bg-red-500/10"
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
