'use client'

import { useCallback, useEffect, useState } from 'react'
import { UserPlus, X, Search, Users } from 'lucide-react'
import { Portal } from '@/components/ui/portal'
import { listContacts } from '@/lib/services/crm'
import {
  listEnrollments,
  enrollContact,
  updateEnrollmentStatus,
  removeEnrollment,
  type SequenceEnrollmentRow,
  type SequenceEnrollmentStatus,
} from '@/lib/services/sequence-enrollments.service'
import type { Contact } from '@/lib/types'

interface EnrollmentsManagerProps {
  businessId: string
  sequenceId: string
  sequenceName: string
  onClose: () => void
}

const STATUS_OPTIONS: SequenceEnrollmentStatus[] = ['active', 'paused', 'completed', 'unsubscribed', 'bounced', 'failed']

export function EnrollmentsManager({ businessId, sequenceId, sequenceName, onClose }: EnrollmentsManagerProps) {
  const [rows, setRows] = useState<SequenceEnrollmentRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [showPicker, setShowPicker] = useState(false)
  const [pickerSearch, setPickerSearch] = useState('')
  const [pickerResults, setPickerResults] = useState<Contact[]>([])
  const [pickerLoading, setPickerLoading] = useState(false)
  const [enrolling, setEnrolling] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const result = await listEnrollments(businessId, sequenceId)
    if (result.success && result.data) {
      setRows(result.data)
      setError(null)
    } else {
      setError(result.error?.message || 'Failed to load enrollments')
    }
    setLoading(false)
  }, [businessId, sequenceId])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!showPicker) return
    const timer = setTimeout(async () => {
      setPickerLoading(true)
      const result = await listContacts(businessId, { page: 1, pageSize: 20, search: pickerSearch || undefined })
      if (result.success && result.data) {
        const existingIds = new Set(rows.map((r) => r.contact_id))
        setPickerResults(result.data.items.filter((c) => !existingIds.has(c.id)))
      }
      setPickerLoading(false)
    }, 250)
    return () => clearTimeout(timer)
  }, [showPicker, pickerSearch, businessId, rows])

  async function handleEnroll(contactId: string) {
    setEnrolling(true)
    const result = await enrollContact(businessId, sequenceId, contactId)
    if (result.success) {
      setPickerResults((prev) => prev.filter((c) => c.id !== contactId))
      await load()
    } else {
      alert(result.error?.message || 'Failed to enroll contact')
    }
    setEnrolling(false)
  }

  async function handleStatusChange(enrollmentId: string, status: SequenceEnrollmentStatus) {
    const result = await updateEnrollmentStatus(businessId, enrollmentId, sequenceId, status)
    if (result.success) await load()
    else alert(result.error?.message || 'Failed to update status')
  }

  async function handleRemove(enrollmentId: string) {
    if (!confirm('Remove this enrollment? The contact will no longer be in this sequence.')) return
    const result = await removeEnrollment(businessId, enrollmentId, sequenceId)
    if (result.success) setRows((prev) => prev.filter((r) => r.id !== enrollmentId))
    else alert(result.error?.message || 'Failed to remove enrollment')
  }

  return (
    <Portal>
      <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4" onClick={onClose}>
        <div
          className="bg-[#0E1116] border border-[#C8FF00]/20 rounded-lg w-full max-w-2xl max-h-[85vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-[#C8FF00]/10 p-5">
            <div>
              <h2 className="text-lg font-bold text-white">Enrollments — {sequenceName}</h2>
              <p className="text-xs text-[#C8FF00]/50">{rows.length} contact{rows.length === 1 ? '' : 's'} enrolled</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPicker(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-[#C8FF00]/30 bg-[#C8FF00]/10 px-3 py-2 text-xs font-medium text-[#C8FF00] transition hover:bg-[#C8FF00]/20"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Enroll a contact
              </button>
              <button type="button" onClick={onClose} className="text-[#C8FF00]/50 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="p-5">
            {error ? (
              <p className="text-sm text-red-400">{error}</p>
            ) : loading ? (
              <p className="text-sm text-[#C8FF00]/50">Loading…</p>
            ) : rows.length === 0 ? (
              <div className="py-8 text-center text-[#C8FF00]/50">
                <Users className="mx-auto mb-2 h-8 w-8 text-[#C8FF00]/30" />
                <p className="text-sm">No one is enrolled in this sequence yet.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {rows.map((row) => (
                  <div key={row.id} className="flex items-center justify-between gap-3 rounded-lg bg-[#07070A] px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">
                        {row.contact
                          ? `${row.contact.first_name || ''} ${row.contact.last_name || ''}`.trim() || row.contact.email
                          : row.contact_id}
                      </p>
                      <p className="truncate text-xs text-[#C8FF00]/50">
                        {row.contact?.email || '—'} · step {row.current_step}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <select
                        value={row.status}
                        onChange={(e) => handleStatusChange(row.id, e.target.value as SequenceEnrollmentStatus)}
                        className="rounded-md border border-[#C8FF00]/20 bg-[#0E1116] px-2 py-1 text-xs text-white focus:border-[#C8FF00]/40 focus:outline-hidden"
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleRemove(row.id)}
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-red-500/20 text-red-400 transition hover:bg-red-500/10"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {showPicker ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
          onClick={() => setShowPicker(false)}
        >
          <div className="w-full max-w-md rounded-lg border border-[#C8FF00]/20 bg-[#0E1116] p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Enroll a contact</h3>
              <button type="button" onClick={() => setShowPicker(false)} className="text-[#C8FF00]/50 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="relative mb-3">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#C8FF00]/30" />
              <input
                autoFocus
                type="text"
                placeholder="Search contacts…"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] py-2 pl-9 pr-3 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
              />
            </div>
            <div className="max-h-72 space-y-1 overflow-y-auto">
              {pickerLoading ? (
                <p className="py-4 text-center text-xs text-[#C8FF00]/40">Searching…</p>
              ) : pickerResults.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#C8FF00]/40">No matching contacts to enroll.</p>
              ) : (
                pickerResults.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    disabled={enrolling}
                    onClick={() => handleEnroll(c.id)}
                    className="flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm text-white transition hover:bg-white/5 disabled:opacity-50"
                  >
                    <span className="truncate">{`${c.first_name || ''} ${c.last_name || ''}`.trim() || c.email || c.id}</span>
                    <UserPlus className="h-3.5 w-3.5 shrink-0 text-[#C8FF00]" />
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}
    </Portal>
  )
}
