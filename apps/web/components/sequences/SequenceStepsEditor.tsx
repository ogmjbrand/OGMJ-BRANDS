'use client'

import { useCallback, useEffect, useState } from 'react'
import { Plus, Trash2, ChevronUp, ChevronDown, X, Mail } from 'lucide-react'
import { Portal } from '@/components/ui/portal'
import {
  getSequenceSteps,
  createSequenceStep,
  updateSequenceStep,
  deleteSequenceStep,
  swapSequenceStepPositions,
} from '@/lib/services/sequences.service'
import type { EmailSequenceStep } from '@/lib/types/database'

interface SequenceStepsEditorProps {
  sequenceId: string
  sequenceName: string
  onClose: () => void
}

const EMPTY_FORM = { subject: '', html_body: '', delay_days: 0, delay_hours: 0 }

export function SequenceStepsEditor({ sequenceId, sequenceName, onClose }: SequenceStepsEditorProps) {
  const [steps, setSteps] = useState<EmailSequenceStep[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editingStepId, setEditingStepId] = useState<string | 'new' | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)

  const loadSteps = useCallback(async () => {
    setLoading(true)
    const result = await getSequenceSteps(sequenceId)
    if (result.success && result.data) {
      setSteps(result.data)
      setError(null)
    } else {
      setError(result.error?.message || 'Failed to load steps')
    }
    setLoading(false)
  }, [sequenceId])

  useEffect(() => {
    loadSteps()
  }, [loadSteps])

  function startEdit(step?: EmailSequenceStep) {
    if (step) {
      setEditingStepId(step.id)
      setForm({
        subject: step.subject,
        html_body: step.html_body,
        delay_days: step.delay_days ?? 0,
        delay_hours: step.delay_hours ?? 0,
      })
    } else {
      setEditingStepId('new')
      setForm(EMPTY_FORM)
    }
  }

  async function handleSave() {
    if (!form.subject.trim() || !form.html_body.trim()) return

    const result = editingStepId === 'new'
      ? await createSequenceStep(sequenceId, form)
      : await updateSequenceStep(sequenceId, editingStepId as string, form)

    if (result.success) {
      setEditingStepId(null)
      await loadSteps()
    } else {
      alert(result.error?.message || 'Failed to save step')
    }
  }

  async function handleDelete(stepId: string) {
    if (!confirm('Delete this step?')) return
    const result = await deleteSequenceStep(sequenceId, stepId)
    if (result.success) {
      await loadSteps()
    } else {
      alert(result.error?.message || 'Failed to delete step')
    }
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const otherIndex = index + direction
    if (otherIndex < 0 || otherIndex >= steps.length) return
    const result = await swapSequenceStepPositions(sequenceId, steps[index], steps[otherIndex])
    if (result.success) {
      await loadSteps()
    } else {
      alert(result.error?.message || 'Failed to reorder steps')
    }
  }

  return (
    <Portal>
      <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
        <div className="bg-[#0E1116] border border-[#C8FF00]/20 rounded-lg w-full max-w-2xl max-h-[85vh] overflow-y-auto">
          <div className="flex items-center justify-between p-6 border-b border-[#C8FF00]/10">
            <div>
              <h2 className="text-xl font-bold text-white">Edit sequence steps</h2>
              <p className="text-sm text-[#C8FF00]/50">{sequenceName}</p>
            </div>
            <button onClick={onClose} className="text-[#C8FF00]/50 hover:text-[#C8FF00]">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 space-y-3">
            {loading && <p className="text-sm text-[#C8FF00]/50">Loading steps…</p>}
            {error && <p className="text-sm text-red-400">{error}</p>}

            {!loading && steps.length === 0 && editingStepId === null && (
              <p className="text-sm text-[#C8FF00]/50">No steps yet. Add the first one below.</p>
            )}

            {steps.map((step, index) => (
              <div key={step.id} className="border border-[#C8FF00]/10 rounded-sm p-4">
                {editingStepId === step.id ? (
                  <StepForm form={form} setForm={setForm} onSave={handleSave} onCancel={() => setEditingStepId(null)} />
                ) : (
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="p-2 bg-[#C8FF00]/10 rounded-sm">
                        <Mail className="w-4 h-4 text-[#C8FF00]" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-white">
                          Step {index + 1}: {step.subject}
                        </p>
                        <p className="text-xs text-[#C8FF00]/50">
                          Sends {step.delay_days || 0}d {step.delay_hours || 0}h after enrollment
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleMove(index, -1)}
                        disabled={index === 0}
                        className="p-1 text-[#C8FF00]/50 hover:text-[#C8FF00] disabled:opacity-20 disabled:cursor-not-allowed"
                        title="Move up"
                      >
                        <ChevronUp className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleMove(index, 1)}
                        disabled={index === steps.length - 1}
                        className="p-1 text-[#C8FF00]/50 hover:text-[#C8FF00] disabled:opacity-20 disabled:cursor-not-allowed"
                        title="Move down"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => startEdit(step)}
                        className="px-2 py-1 text-xs font-semibold text-[#C8FF00] hover:bg-[#C8FF00]/10 rounded-sm"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(step.id)}
                        className="p-1 text-red-400/70 hover:text-red-400"
                        title="Delete step"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}

            {editingStepId === 'new' ? (
              <div className="border border-[#C8FF00]/10 rounded-sm p-4">
                <StepForm form={form} setForm={setForm} onSave={handleSave} onCancel={() => setEditingStepId(null)} />
              </div>
            ) : (
              <button
                onClick={() => startEdit()}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 border border-dashed border-[#C8FF00]/20 rounded-sm text-sm font-semibold text-[#C8FF00] hover:bg-[#C8FF00]/5 transition"
              >
                <Plus className="w-4 h-4" />
                Add step
              </button>
            )}
          </div>
        </div>
      </div>
    </Portal>
  )
}

function StepForm({
  form,
  setForm,
  onSave,
  onCancel,
}: {
  form: typeof EMPTY_FORM
  setForm: (form: typeof EMPTY_FORM) => void
  onSave: () => void
  onCancel: () => void
}) {
  return (
    <div className="space-y-3">
      <input
        type="text"
        placeholder="Subject line"
        value={form.subject}
        onChange={(e) => setForm({ ...form, subject: e.target.value })}
        className="w-full px-3 py-2 bg-[#07070A] border border-[#C8FF00]/20 rounded-sm text-white text-sm"
      />
      <textarea
        placeholder="Email body (HTML)"
        value={form.html_body}
        onChange={(e) => setForm({ ...form, html_body: e.target.value })}
        rows={4}
        className="w-full px-3 py-2 bg-[#07070A] border border-[#C8FF00]/20 rounded-sm text-white text-sm"
      />
      <div className="flex items-center gap-3">
        <label className="text-xs text-[#C8FF00]/50">Send after</label>
        <input
          type="number"
          min={0}
          value={form.delay_days}
          onChange={(e) => setForm({ ...form, delay_days: Number(e.target.value) })}
          className="w-16 px-2 py-1 bg-[#07070A] border border-[#C8FF00]/20 rounded-sm text-white text-sm"
        />
        <span className="text-xs text-[#C8FF00]/50">days</span>
        <input
          type="number"
          min={0}
          max={23}
          value={form.delay_hours}
          onChange={(e) => setForm({ ...form, delay_hours: Number(e.target.value) })}
          className="w-16 px-2 py-1 bg-[#07070A] border border-[#C8FF00]/20 rounded-sm text-white text-sm"
        />
        <span className="text-xs text-[#C8FF00]/50">hours</span>
      </div>
      <div className="flex gap-2">
        <button
          onClick={onCancel}
          className="flex-1 px-3 py-2 border border-[#C8FF00]/20 rounded-sm text-white text-sm hover:bg-[#C8FF00]/10"
        >
          Cancel
        </button>
        <button
          onClick={onSave}
          disabled={!form.subject.trim() || !form.html_body.trim()}
          className="flex-1 px-3 py-2 bg-[#C8FF00] text-black rounded-sm font-semibold text-sm hover:bg-[#C8FF00]/90 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Save step
        </button>
      </div>
    </div>
  )
}
