'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Plus, Workflow, Trash2, Eye, Users, TrendingUp } from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import { MetricCard, SectionPanel } from '@/components/dashboard/EmpireCards';
import {
  listFunnels,
  createFunnel,
  updateFunnelStatus,
  deleteFunnel,
  type Funnel,
} from '@/lib/services/funnels.service';

export default function FunnelsPage() {
  const { currentBusiness, user } = useBusinessContext();
  const [funnels, setFunnels] = useState<Funnel[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState('');

  const refresh = useCallback(async () => {
    if (!currentBusiness) return;
    setLoading(true);
    const result = await listFunnels(currentBusiness.id);
    if (result.success && result.data) setFunnels(result.data);
    setLoading(false);
  }, [currentBusiness]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function handleCreate() {
    if (!currentBusiness || !user || !name.trim()) return;
    const result = await createFunnel(currentBusiness.id, user.id, { name: name.trim() });
    if (result.success) {
      setName('');
      setShowCreateModal(false);
      refresh();
    }
  }

  async function handleTogglePublish(funnel: Funnel) {
    if (!currentBusiness) return;
    const next = funnel.status === 'published' ? 'draft' : 'published';
    await updateFunnelStatus(currentBusiness.id, funnel.id, next);
    refresh();
  }

  async function handleDelete(id: string) {
    if (!currentBusiness) return;
    await deleteFunnel(currentBusiness.id, id);
    refresh();
  }

  if (!currentBusiness || loading) return <div className="p-6 text-[#F8F9FA]/60">Loading...</div>;

  const publishedCount = funnels.filter((f) => f.status === 'published').length;
  const totalLeads = funnels.reduce((sum, f) => sum + (f.stats?.leads ?? 0), 0);

  return (
    <div className="space-y-8">
      <div className="rounded-4xl border border-[#C8FF00]/10 bg-[radial-gradient(circle_at_top_left,_rgba(200,255,0,0.16),_transparent_38%),linear-gradient(135deg,#0E1116_0%,#07070A_100%)] p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C8FF00]/20 bg-[#C8FF00]/10 px-4 py-2 text-sm text-[#C8FF00]">
              <Workflow className="h-4 w-4" /> Funnels
            </div>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl">Build lead-gen funnels that convert.</h1>
            <p className="mt-3 text-base leading-7 text-[#F8F9FA]/70">Sequence opt-in, sales, and thank-you steps, then track leads as they move through.</p>
          </div>
          <button onClick={() => setShowCreateModal(true)} className="inline-flex items-center gap-2 rounded-full bg-[#C8FF00] px-5 py-3 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90">
            <Plus className="h-4 w-4" /> New funnel
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard title="Funnels" value={funnels.length.toString()} description="Total created" icon={Workflow} accent="gold" />
        <MetricCard title="Published" value={publishedCount.toString()} description="Live right now" icon={Eye} accent="emerald" trend="Live" />
        <MetricCard title="Leads captured" value={totalLeads.toString()} description="Across all funnels" icon={Users} accent="slate" trend="Tracked" />
      </div>

      {showCreateModal && (
        <Portal>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-[1.6rem] border border-[#C8FF00]/20 bg-[#0E1116] p-6">
              <h2 className="mb-4 text-2xl font-bold text-white">New funnel</h2>
              <input
                type="text"
                placeholder="Funnel name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-[1.1rem] border border-[#C8FF00]/20 bg-[#07070A] px-4 py-2.5 text-white outline-hidden focus:border-[#C8FF00]"
              />
              <div className="mt-6 flex gap-4">
                <button onClick={() => { setShowCreateModal(false); setName(''); }} className="flex-1 rounded-full border border-[#C8FF00]/20 px-4 py-2 text-white transition hover:bg-[#C8FF00]/10">
                  Cancel
                </button>
                <button onClick={handleCreate} className="flex-1 rounded-full bg-[#C8FF00] px-4 py-2 font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90">
                  Create
                </button>
              </div>
            </div>
          </div>
        </Portal>
      )}

      <SectionPanel title="Your funnels" subtitle="Each funnel is a sequence of steps you can publish independently">
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {funnels.map((funnel) => (
            <div key={funnel.id} className="rounded-[1.35rem] border border-[#C8FF00]/10 bg-[#11151E] p-6 transition hover:border-[#C8FF00]/30">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="rounded-2xl bg-[#C8FF00]/10 p-3 text-[#C8FF00]">
                    <Workflow className="h-5 w-5" />
                  </div>
                  <div>
                    <Link href={`/dashboard/funnels/${funnel.id}`} className="font-semibold text-white hover:underline">
                      {funnel.name}
                    </Link>
                    <p className="text-sm text-[#F8F9FA]/60">{funnel.type.replace('_', ' ')}</p>
                  </div>
                </div>
                <span className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.24em] ${funnel.status === 'published' ? 'bg-[#C8FF00]/10 text-[#C8FF00]' : 'bg-white/5 text-[#F8F9FA]/60'}`}>
                  {funnel.status}
                </span>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#07070A] p-3">
                  <p className="text-xs text-[#F8F9FA]/50">Visitors</p>
                  <p className="mt-1 text-lg font-semibold text-white">{funnel.stats?.visitors ?? 0}</p>
                </div>
                <div className="rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#07070A] p-3">
                  <p className="text-xs text-[#F8F9FA]/50">Leads</p>
                  <p className="mt-1 text-lg font-semibold text-white">{funnel.stats?.leads ?? 0}</p>
                </div>
                <div className="rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#07070A] p-3">
                  <p className="text-xs text-[#F8F9FA]/50">Conversions</p>
                  <p className="mt-1 text-lg font-semibold text-white">{funnel.stats?.conversions ?? 0}</p>
                </div>
              </div>
              <div className="mt-5 flex gap-2">
                <Link href={`/dashboard/funnels/${funnel.id}`} className="flex-1 rounded-full bg-[#C8FF00] px-3 py-2 text-center text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90">
                  Edit steps
                </Link>
                <button onClick={() => handleTogglePublish(funnel)} className="rounded-full border border-[#C8FF00]/20 p-2 text-[#F8F9FA]/70 transition hover:bg-[#C8FF00]/10" title={funnel.status === 'published' ? 'Unpublish' : 'Publish'}>
                  <TrendingUp className="h-4 w-4" />
                </button>
                <button onClick={() => handleDelete(funnel.id)} className="rounded-full border border-red-500/30 bg-red-500/10 p-2 text-red-400 transition hover:bg-red-500/20">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {funnels.length === 0 ? (
          <div className="rounded-[1.35rem] border border-[#C8FF00]/10 bg-[#11151E] p-12 text-center">
            <Workflow className="mx-auto mb-4 h-12 w-12 text-[#C8FF00]/30" />
            <p className="mb-4 text-[#F8F9FA]/60">No funnels yet</p>
            <button onClick={() => setShowCreateModal(true)} className="rounded-full bg-[#C8FF00] px-6 py-2 font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90">
              Create your first funnel
            </button>
          </div>
        ) : null}
      </SectionPanel>
    </div>
  );
}
