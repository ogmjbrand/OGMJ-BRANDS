'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { X, Plus, Trash2, Clock3, CheckCircle2 } from 'lucide-react'
import { Portal } from '@/components/ui/portal'
import {
  listCRMActivities,
  createCRMActivity,
  deleteCRMActivity,
  type CRMActivity,
} from '@/lib/services/crm-activities.service'

const ACTIVITY_TYPES = ['note', 'stage_change', 'follow_up', 'task_completed', 'other']

interface ActivityTimelineProps {
  businessId: string
  contactId?: string
  dealId?: string
  title: string
  onClose: () => void
}

export function ActivityTimeline({ businessId, contactId, dealId, title, onClose }: ActivityTimelineProps) {
  const [activities, setActivities] = useState<CRMActivity[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [newType, setNewType] = useState(ACTIVITY_TYPES[0])
  const [newTitle, setNewTitle] = useState('')
  const [newBody, setNewBody] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const res = await listCRMActivities(businessId, { contactId, dealId })
    if (res.success && res.data) {
      setActivities(res.data)
    } else {
      setError(res.error?.message || 'Failed to load activity timeline')
    }
    setLoading(false)
  }, [businessId, contactId, dealId])

  useEffect(() => {
    load()
  }, [load])

  async function handleAdd() {
    if (!newTitle.trim()) return
    setSaving(true)
    const res = await createCRMActivity(businessId, {
      contact_id: contactId,
      deal_id: dealId,
      type: newType,
      title: newTitle.trim(),
      body: newBody.trim() || undefined,
    })
    if (res.success) {
      setNewTitle('')
      setNewBody('')
      await load()
    } else {
      setError(res.error?.message || 'Failed to log activity')
    }
    setSaving(false)
  }

  async function handleDelete(activityId: string) {
    const res = await deleteCRMActivity(businessId, activityId)
    if (res.success) {
      setActivities((prev) => prev.filter((a) => a.id !== activityId))
    } else {
      setError(res.error?.message || 'Failed to delete activity')
    }
  }

  return (
    <Portal>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
        <div
          className="max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-[1.6rem] border border-[#C8FF00]/15 bg-[#0E1116] p-6"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Activity timeline — {title}</h2>
            <button onClick={onClose} className="rounded-full p-2 text-[#F8F9FA]/60 hover:bg-white/5 hover:text-white">
              <X className="h-5 w-5" />
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-2xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-200">{error}</div>
          )}

          <div className="mt-4 space-y-3 rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#07070A] p-4">
            <div className="flex gap-2">
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value)}
                className="rounded-full border border-[#C8FF00]/10 bg-[#11151E] px-3 py-2 text-sm text-white outline-hidden"
              >
                {ACTIVITY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.replace('_', ' ')}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="What happened?"
                className="flex-1 rounded-full border border-[#C8FF00]/10 bg-[#11151E] px-4 py-2 text-sm text-white outline-hidden placeholder:text-[#F8F9FA]/40"
              />
            </div>
            <textarea
              rows={2}
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              placeholder="Details (optional)"
              className="w-full rounded-[0.9rem] border border-[#C8FF00]/10 bg-[#11151E] p-3 text-sm text-white outline-hidden placeholder:text-[#F8F9FA]/40"
            />
            <button
              onClick={handleAdd}
              disabled={saving || !newTitle.trim()}
              className="inline-flex items-center gap-2 rounded-full bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" /> {saving ? 'Logging...' : 'Log activity'}
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="h-6 w-6 animate-spin rounded-full border-b-2 border-[#C8FF00]" />
              </div>
            ) : activities.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#F8F9FA]/60">No activity logged yet.</p>
            ) : (
              activities.map((activity) => (
                <div key={activity.id} className="rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#11151E] p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        {activity.completed_at ? (
                          <CheckCircle2 className="h-4 w-4 text-[#C8FF00]" />
                        ) : (
                          <Clock3 className="h-4 w-4 text-[#C8FF00]/60" />
                        )}
                        <span className="text-sm font-semibold text-white">{activity.title}</span>
                        <span className="rounded-full border border-[#C8FF00]/20 bg-[#C8FF00]/10 px-2 py-0.5 text-[11px] text-[#C8FF00]">
                          {activity.type.replace('_', ' ')}
                        </span>
                      </div>
                      {activity.body && <p className="mt-1 text-sm text-[#F8F9FA]/70">{activity.body}</p>}
                      {activity.outcome && <p className="mt-1 text-xs text-[#F8F9FA]/50">Outcome: {activity.outcome}</p>}
                      <p className="mt-1 text-xs text-[#F8F9FA]/40">{new Date(activity.created_at).toLocaleString()}</p>
                    </div>
                    <button
                      onClick={() => handleDelete(activity.id)}
                      className="rounded-full border border-red-500/30 bg-red-500/10 p-1.5 text-red-400 transition hover:bg-red-500/20"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </Portal>
  )
}
