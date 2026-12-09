'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { FlaskConical, Plus, Trash2, Play, Square, Trophy, AlertCircle, X } from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import {
  listABTests,
  createABTest,
  startABTest,
  stopABTest,
  deleteABTest,
  type ABTest,
  type ABTestEntityType,
  type ABTestVariant,
} from '@/lib/services/ab-tests.service';

const ENTITY_TYPES: { value: ABTestEntityType; label: string }[] = [
  { value: 'email_subject', label: 'Email subject line' },
  { value: 'campaign', label: 'Campaign' },
  { value: 'email', label: 'Email content' },
];

const STATUS_STYLES: Record<string, string> = {
  draft: 'bg-[#F8F9FA]/10 text-[#F8F9FA]/60',
  running: 'bg-[#C8FF00]/20 text-[#C8FF00]',
  completed: 'bg-emerald-500/20 text-emerald-300',
  stopped: 'bg-red-500/20 text-red-300',
};

const EMPTY_FORM = {
  name: '',
  description: '',
  entity_type: 'email_subject' as ABTestEntityType,
  entity_id: '',
  variants: [
    { name: 'A', value: '' },
    { name: 'B', value: '' },
  ] as ABTestVariant[],
};

export default function ABTestsPage() {
  const { currentBusiness } = useBusinessContext();
  const [tests, setTests] = useState<ABTest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [actioningId, setActioningId] = useState<string | null>(null);
  const [outcomeFor, setOutcomeFor] = useState<string | null>(null);
  const [winnerChoice, setWinnerChoice] = useState('');
  const [confidenceInput, setConfidenceInput] = useState('');

  const load = useCallback(async () => {
    if (!currentBusiness) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const result = await listABTests(currentBusiness.id);
    if (result.success && result.data) {
      setTests(result.data);
    } else {
      setError(result.error?.message || 'Failed to load A/B tests');
    }
    setLoading(false);
  }, [currentBusiness]);

  useEffect(() => {
    load();
  }, [load]);

  function openCreateModal() {
    setForm(EMPTY_FORM);
    setShowModal(true);
  }

  function updateVariant(index: number, field: 'name' | 'value', value: string) {
    setForm((f) => ({
      ...f,
      variants: f.variants.map((v, i) => (i === index ? { ...v, [field]: value } : v)),
    }));
  }

  function addVariant() {
    setForm((f) => ({
      ...f,
      variants: [...f.variants, { name: String.fromCharCode(65 + f.variants.length), value: '' }],
    }));
  }

  function removeVariant(index: number) {
    setForm((f) => ({ ...f, variants: f.variants.filter((_, i) => i !== index) }));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!currentBusiness || !form.name.trim() || !form.entity_id.trim()) return;

    setSaving(true);
    setError(null);
    const result = await createABTest(currentBusiness.id, {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      entity_type: form.entity_type,
      entity_id: form.entity_id.trim(),
      variants: form.variants.filter((v) => v.name.trim() && v.value.trim()),
    });
    setSaving(false);

    if (!result.success) {
      setError(result.error?.message || 'Failed to create test');
      return;
    }
    setShowModal(false);
    setForm(EMPTY_FORM);
    load();
  }

  async function handleStart(testId: string) {
    if (!currentBusiness) return;
    setActioningId(testId);
    const result = await startABTest(currentBusiness.id, testId);
    if (result.success && result.data) {
      setTests((prev) => prev.map((t) => (t.id === testId ? (result.data as ABTest) : t)));
    } else {
      alert(result.error?.message || 'Failed to start test');
    }
    setActioningId(null);
  }

  async function handleStop(testId: string, declareWinner: boolean) {
    if (!currentBusiness) return;
    setActioningId(testId);
    const result = await stopABTest(currentBusiness.id, testId, {
      winner_variant: declareWinner && winnerChoice ? winnerChoice : undefined,
      confidence: declareWinner && confidenceInput ? Number(confidenceInput) : undefined,
    });
    if (result.success && result.data) {
      setTests((prev) => prev.map((t) => (t.id === testId ? (result.data as ABTest) : t)));
      setOutcomeFor(null);
      setWinnerChoice('');
      setConfidenceInput('');
    } else {
      alert(result.error?.message || 'Failed to stop test');
    }
    setActioningId(null);
  }

  async function handleDelete(testId: string, name: string) {
    if (!currentBusiness) return;
    if (!window.confirm(`Delete the "${name}" test? This cannot be undone.`)) return;
    setActioningId(testId);
    const result = await deleteABTest(currentBusiness.id, testId);
    if (result.success) {
      setTests((prev) => prev.filter((t) => t.id !== testId));
    } else {
      alert(result.error?.message || 'Failed to delete test (only owners and admins can delete tests)');
    }
    setActioningId(null);
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold text-white">A/B Testing</h1>
          <p className="text-[#C8FF00]/70 mt-2">
            Test variants of email subject lines, campaigns, and content to see what performs best
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="flex items-center gap-2 px-4 py-2 bg-[#C8FF00] text-[#07070A] rounded-lg font-semibold hover:bg-[#C8FF00]/90 transition"
        >
          <Plus className="w-5 h-5" />
          New Test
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
            <p className="text-[#C8FF00]/70">Loading tests...</p>
          </div>
        </div>
      ) : tests.length === 0 ? (
        <div className="p-12 text-center bg-[#0E1116] border border-[#C8FF00]/10 rounded-xl">
          <FlaskConical className="mx-auto mb-4 h-12 w-12 text-[#C8FF00]/30" />
          <p className="text-[#C8FF00]/70 mb-4">No A/B tests yet</p>
          <button
            onClick={openCreateModal}
            className="px-4 py-2 bg-[#C8FF00]/20 text-[#C8FF00] rounded-lg font-medium hover:bg-[#C8FF00]/30 transition"
          >
            Create your first test
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tests.map((test) => (
            <div key={test.id} className="p-4 bg-[#0E1116] border border-[#C8FF00]/10 rounded-xl space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-white">{test.name}</p>
                  {test.description ? <p className="text-xs text-[#C8FF00]/50 mt-0.5">{test.description}</p> : null}
                  <p className="text-xs text-[#C8FF00]/40 mt-1">
                    {ENTITY_TYPES.find((e) => e.value === test.entity_type)?.label || test.entity_type}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${STATUS_STYLES[test.status] || ''}`}>
                    {test.status}
                  </span>
                  <button
                    onClick={() => handleDelete(test.id, test.name)}
                    disabled={actioningId === test.id}
                    className="text-red-400/70 hover:text-red-400 transition disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {test.variants.map((v, i) => (
                  <span
                    key={i}
                    className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                      test.winner_variant === v.name ? 'bg-[#C8FF00]/30 text-[#C8FF00]' : 'bg-[#C8FF00]/10 text-[#C8FF00]/70'
                    }`}
                  >
                    {v.name}: {v.value}
                    {test.winner_variant === v.name ? ' 🏆' : ''}
                  </span>
                ))}
              </div>

              {test.confidence != null && (
                <p className="text-xs text-[#C8FF00]/50 flex items-center gap-1">
                  <Trophy className="w-3 h-3" /> {test.confidence}% confidence
                </p>
              )}

              <div className="border-t border-[#C8FF00]/10 pt-3">
                {test.status === 'draft' && (
                  <button
                    onClick={() => handleStart(test.id)}
                    disabled={actioningId === test.id}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C8FF00] hover:text-[#C8FF00]/80 transition disabled:opacity-50"
                  >
                    <Play className="w-3.5 h-3.5" /> Start test
                  </button>
                )}

                {test.status === 'running' && outcomeFor !== test.id && (
                  <button
                    onClick={() => setOutcomeFor(test.id)}
                    disabled={actioningId === test.id}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C8FF00] hover:text-[#C8FF00]/80 transition disabled:opacity-50"
                  >
                    <Square className="w-3.5 h-3.5" /> Stop test
                  </button>
                )}

                {test.status === 'running' && outcomeFor === test.id && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <select
                        value={winnerChoice}
                        onChange={(e) => setWinnerChoice(e.target.value)}
                        className="flex-1 rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-2 py-1.5 text-xs text-white outline-hidden focus:border-[#C8FF00]"
                      >
                        <option value="">No winner / inconclusive</option>
                        {test.variants.map((v) => (
                          <option key={v.name} value={v.name}>
                            Winner: {v.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        placeholder="Confidence %"
                        value={confidenceInput}
                        onChange={(e) => setConfidenceInput(e.target.value)}
                        className="w-28 rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-2 py-1.5 text-xs text-white outline-hidden focus:border-[#C8FF00]"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setOutcomeFor(null)}
                        className="flex-1 rounded-lg bg-[#C8FF00]/10 px-3 py-1.5 text-xs font-medium text-[#C8FF00]/70 transition hover:bg-[#C8FF00]/20"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handleStop(test.id, true)}
                        disabled={actioningId === test.id}
                        className="flex-1 rounded-lg bg-[#C8FF00] px-3 py-1.5 text-xs font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:opacity-50"
                      >
                        Confirm stop
                      </button>
                    </div>
                  </div>
                )}

                {(test.status === 'completed' || test.status === 'stopped') && (
                  <p className="text-xs text-[#C8FF00]/40">
                    {test.status === 'completed' ? 'Completed' : 'Stopped'}
                    {test.ended_at ? ` on ${new Date(test.ended_at).toLocaleDateString()}` : ''}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <Portal>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md space-y-4 rounded-xl border border-[#C8FF00]/20 bg-[#0E1116] p-6 max-h-[90vh] overflow-y-auto">
              <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                <FlaskConical className="w-5 h-5 text-[#C8FF00]" />
                New A/B test
              </h2>
              <form onSubmit={handleCreate} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Test name (e.g. Welcome email subject line)"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                />
                <textarea
                  placeholder="Description (optional)"
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                />
                <select
                  value={form.entity_type}
                  onChange={(e) => setForm((f) => ({ ...f, entity_type: e.target.value as ABTestEntityType }))}
                  className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                >
                  {ENTITY_TYPES.map((e) => (
                    <option key={e.value} value={e.value}>
                      {e.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Entity ID (the campaign/email this test runs against)"
                  value={form.entity_id}
                  onChange={(e) => setForm((f) => ({ ...f, entity_id: e.target.value }))}
                  className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                />

                <div className="space-y-2">
                  <label className="block text-xs text-[#C8FF00]/70">Variants</label>
                  {form.variants.map((v, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Name"
                        value={v.name}
                        onChange={(e) => updateVariant(i, 'name', e.target.value)}
                        className="w-16 rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-2 py-1.5 text-sm text-white outline-hidden focus:border-[#C8FF00]"
                      />
                      <input
                        type="text"
                        placeholder="Value (e.g. subject line text)"
                        value={v.value}
                        onChange={(e) => updateVariant(i, 'value', e.target.value)}
                        className="flex-1 rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-2 py-1.5 text-sm text-white outline-hidden focus:border-[#C8FF00]"
                      />
                      {form.variants.length > 2 && (
                        <button type="button" onClick={() => removeVariant(i)} className="text-red-400/60 hover:text-red-400 transition">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={addVariant}
                    className="text-xs font-medium text-[#C8FF00] hover:text-[#C8FF00]/80 transition"
                  >
                    + Add variant
                  </button>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="flex-1 rounded-lg bg-[#C8FF00]/10 px-4 py-2 text-sm font-medium text-[#C8FF00]/70 transition hover:bg-[#C8FF00]/20"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 rounded-lg bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:opacity-50"
                  >
                    {saving ? 'Creating…' : 'Create test'}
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
