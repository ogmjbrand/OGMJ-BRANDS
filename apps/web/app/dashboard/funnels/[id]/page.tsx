'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { Plus, Trash2, ArrowUp, ArrowDown, Mail, FileText } from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import { SectionPanel } from '@/components/dashboard/EmpireCards';
import {
  listFunnelSteps,
  createFunnelStep,
  updateFunnelStep,
  deleteFunnelStep,
  reorderFunnelSteps,
  listFunnelSubmissions,
  type FunnelStep,
  type FunnelSubmission,
  type FunnelStepType,
} from '@/lib/services/funnels.service';

const STEP_TYPES: FunnelStepType[] = ['optin', 'sales', 'upsell', 'downsell', 'thank_you'];

export default function FunnelDetailPage() {
  const params = useParams();
  const funnelId = params?.id as string;
  const { currentBusiness } = useBusinessContext();
  const [steps, setSteps] = useState<FunnelStep[]>([]);
  const [submissions, setSubmissions] = useState<FunnelSubmission[]>([]);
  const [tab, setTab] = useState<'steps' | 'submissions'>('steps');
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newType, setNewType] = useState<FunnelStepType>('optin');

  const refresh = useCallback(async () => {
    if (!currentBusiness || !funnelId) return;
    setLoading(true);
    const [stepsResult, submissionsResult] = await Promise.all([
      listFunnelSteps(currentBusiness.id, funnelId),
      listFunnelSubmissions(currentBusiness.id, funnelId),
    ]);
    if (stepsResult.success && stepsResult.data) setSteps(stepsResult.data);
    if (submissionsResult.success && submissionsResult.data) setSubmissions(submissionsResult.data);
    setLoading(false);
  }, [currentBusiness, funnelId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function handleAddStep() {
    if (!currentBusiness || !newName.trim() || !newSlug.trim()) return;
    await createFunnelStep(currentBusiness.id, funnelId, { name: newName.trim(), slug: newSlug.trim(), type: newType }, steps.length);
    setNewName('');
    setNewSlug('');
    setNewType('optin');
    setShowAddModal(false);
    refresh();
  }

  async function handleDeleteStep(id: string) {
    if (!currentBusiness) return;
    await deleteFunnelStep(currentBusiness.id, id);
    refresh();
  }

  async function handleMove(index: number, direction: -1 | 1) {
    if (!currentBusiness) return;
    const target = index + direction;
    if (target < 0 || target >= steps.length) return;
    const reordered = [...steps];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    setSteps(reordered);
    await reorderFunnelSteps(currentBusiness.id, reordered.map((s) => s.id));
    refresh();
  }

  if (!currentBusiness || loading) return <div className="p-6 text-[#F8F9FA]/60">Loading...</div>;

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-3">
        <button onClick={() => setTab('steps')} className={`rounded-full px-4 py-2 text-sm font-semibold transition ${tab === 'steps' ? 'bg-[#C8FF00] text-[#07070A]' : 'border border-[#C8FF00]/20 text-[#F8F9FA]/70 hover:bg-[#C8FF00]/10'}`}>
          Steps
        </button>
        <button onClick={() => setTab('submissions')} className={`rounded-full px-4 py-2 text-sm font-semibold transition ${tab === 'submissions' ? 'bg-[#C8FF00] text-[#07070A]' : 'border border-[#C8FF00]/20 text-[#F8F9FA]/70 hover:bg-[#C8FF00]/10'}`}>
          Submissions ({submissions.length})
        </button>
      </div>

      {tab === 'steps' ? (
        <SectionPanel title="Funnel steps" subtitle="Order the path a visitor takes through this funnel">
          <div className="space-y-3">
            {steps.map((step, index) => (
              <div key={step.id} className="flex items-center justify-between gap-4 rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#11151E] p-4">
                <div className="flex items-center gap-4">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#C8FF00]/10 text-sm font-semibold text-[#C8FF00]">{index + 1}</span>
                  <div>
                    <p className="font-semibold text-white">{step.name}</p>
                    <p className="text-sm text-[#F8F9FA]/60">{step.type.replace('_', ' ')} · /{step.slug}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => handleMove(index, -1)} disabled={index === 0} className="rounded-full border border-[#C8FF00]/20 p-2 text-[#F8F9FA]/70 transition hover:bg-[#C8FF00]/10 disabled:opacity-30">
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button onClick={() => handleMove(index, 1)} disabled={index === steps.length - 1} className="rounded-full border border-[#C8FF00]/20 p-2 text-[#F8F9FA]/70 transition hover:bg-[#C8FF00]/10 disabled:opacity-30">
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button onClick={() => handleDeleteStep(step.id)} className="rounded-full border border-red-500/30 bg-red-500/10 p-2 text-red-400 transition hover:bg-red-500/20">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button onClick={() => setShowAddModal(true)} className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#C8FF00]/20 px-4 py-2 text-sm font-semibold text-[#C8FF00] transition hover:bg-[#C8FF00]/10">
            <Plus className="h-4 w-4" /> Add step
          </button>

          {steps.length === 0 ? (
            <p className="mt-4 text-sm text-[#F8F9FA]/50">No steps yet — add an opt-in step to get started.</p>
          ) : null}
        </SectionPanel>
      ) : (
        <SectionPanel title="Captured submissions" subtitle="Leads who submitted a form on this funnel">
          {submissions.length === 0 ? (
            <div className="rounded-[1.35rem] border border-[#C8FF00]/10 bg-[#11151E] p-12 text-center">
              <FileText className="mx-auto mb-4 h-12 w-12 text-[#C8FF00]/30" />
              <p className="text-[#F8F9FA]/60">No submissions yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {submissions.map((submission) => (
                <div key={submission.id} className="flex items-center justify-between gap-4 rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#11151E] p-4">
                  <div className="flex items-center gap-3">
                    <div className="rounded-2xl bg-[#C8FF00]/10 p-2.5 text-[#C8FF00]">
                      <Mail className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="font-semibold text-white">{submission.full_name || submission.email || 'Anonymous'}</p>
                      <p className="text-sm text-[#F8F9FA]/60">{submission.email}{submission.utm_source ? ` · via ${submission.utm_source}` : ''}</p>
                    </div>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.24em] ${submission.is_converted ? 'bg-[#C8FF00]/10 text-[#C8FF00]' : 'bg-white/5 text-[#F8F9FA]/60'}`}>
                    {submission.is_converted ? 'Converted' : 'New'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </SectionPanel>
      )}

      {showAddModal && (
        <Portal>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-[1.6rem] border border-[#C8FF00]/20 bg-[#0E1116] p-6">
              <h2 className="mb-4 text-2xl font-bold text-white">Add step</h2>
              <div className="space-y-4">
                <input type="text" placeholder="Step name" value={newName} onChange={(e) => setNewName(e.target.value)} className="w-full rounded-[1.1rem] border border-[#C8FF00]/20 bg-[#07070A] px-4 py-2.5 text-white outline-hidden focus:border-[#C8FF00]" />
                <input type="text" placeholder="Slug (e.g. optin)" value={newSlug} onChange={(e) => setNewSlug(e.target.value)} className="w-full rounded-[1.1rem] border border-[#C8FF00]/20 bg-[#07070A] px-4 py-2.5 text-white outline-hidden focus:border-[#C8FF00]" />
                <select value={newType} onChange={(e) => setNewType(e.target.value as FunnelStepType)} className="w-full rounded-[1.1rem] border border-[#C8FF00]/20 bg-[#07070A] px-4 py-2.5 text-white outline-hidden focus:border-[#C8FF00]">
                  {STEP_TYPES.map((type) => (
                    <option key={type} value={type}>{type.replace('_', ' ')}</option>
                  ))}
                </select>
              </div>
              <div className="mt-6 flex gap-4">
                <button onClick={() => setShowAddModal(false)} className="flex-1 rounded-full border border-[#C8FF00]/20 px-4 py-2 text-white transition hover:bg-[#C8FF00]/10">
                  Cancel
                </button>
                <button onClick={handleAddStep} className="flex-1 rounded-full bg-[#C8FF00] px-4 py-2 font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90">
                  Add
                </button>
              </div>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
}
