'use client'

import React, { useState } from 'react'
import { useLeads } from '@/lib/hooks'
import { TrendingUp, Plus, Sparkles, Filter, ArrowRightCircle, AlertCircle } from 'lucide-react'
import { Portal } from '@/components/ui/portal'
import { createClient } from '@/lib/supabase/client'
import { MetricCard, SectionPanel } from '@/components/dashboard/EmpireCards'
import { convertLeadToDeal } from '@/lib/services/crm'
import type { Lead } from '@/lib/types/database'

export default function LeadsPage() {
  const [businessId, setBusinessId] = useState<string>('')
  const [filterTemp, setFilterTemp] = useState<string | null>(null)
  const [filterStatus, setFilterStatus] = useState<string | null>(null)
  const [showAddModal, setShowAddModal] = useState(false)
  const [newLead, setNewLead] = useState({ first_name: '', last_name: '', email: '', phone: '', company: '', source: '' })
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [convertingLead, setConvertingLead] = useState<Lead | null>(null)
  const [dealForm, setDealForm] = useState({ title: '', value: '' })
  const [converting, setConverting] = useState(false)
  const [convertError, setConvertError] = useState<string | null>(null)
  const { leads, stats, loading, error, updateLeadStatus, updateLeadTemperature, createLead, refetch } = useLeads(businessId)

  async function handleAddLead(e: React.FormEvent) {
    e.preventDefault()
    if (!newLead.first_name.trim()) {
      setCreateError('First name is required')
      return
    }
    setCreating(true)
    setCreateError(null)
    try {
      await createLead({
        first_name: newLead.first_name.trim(),
        last_name: newLead.last_name.trim() || undefined,
        email: newLead.email.trim() || undefined,
        phone: newLead.phone.trim() || undefined,
        company: newLead.company.trim() || undefined,
        source: newLead.source.trim() || undefined,
      })
      setNewLead({ first_name: '', last_name: '', email: '', phone: '', company: '', source: '' })
      setShowAddModal(false)
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create lead')
    } finally {
      setCreating(false)
    }
  }

  function openConvertModal(lead: Lead) {
    const name = `${lead.contact?.first_name ?? lead.first_name ?? ''} ${lead.contact?.last_name ?? lead.last_name ?? ''}`.trim()
    const company = lead.contact?.company_name ?? lead.company
    setConvertingLead(lead)
    setDealForm({ title: [name, company].filter(Boolean).join(' — ') || 'New opportunity', value: '' })
    setConvertError(null)
  }

  async function handleConvertToDeal(e: React.FormEvent) {
    e.preventDefault()
    if (!convertingLead) return

    const value = parseFloat(dealForm.value)
    if (!dealForm.title.trim()) {
      setConvertError('Deal title is required')
      return
    }
    if (isNaN(value) || value <= 0) {
      setConvertError('Enter a valid deal value')
      return
    }

    setConverting(true)
    setConvertError(null)
    try {
      const result = await convertLeadToDeal(
        businessId,
        {
          id: convertingLead.id,
          contact_id: convertingLead.contact_id,
          first_name: convertingLead.contact?.first_name ?? convertingLead.first_name,
          last_name: convertingLead.contact?.last_name ?? convertingLead.last_name,
          email: convertingLead.contact?.email ?? convertingLead.email,
          phone: convertingLead.contact?.phone ?? convertingLead.phone,
          company: convertingLead.contact?.company_name ?? convertingLead.company,
        },
        { title: dealForm.title.trim(), value }
      )

      if (!result.success) {
        setConvertError(result.error?.message || 'Failed to convert lead to deal')
        return
      }

      setConvertingLead(null)
      await refetch()
    } catch (err) {
      setConvertError(err instanceof Error ? err.message : 'Failed to convert lead to deal')
    } finally {
      setConverting(false)
    }
  }

  React.useEffect(() => {
    const fetchBusinessId = async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data: business } = await supabase
          .from('business_users')
          .select('business_id')
          .eq('user_id', user.id)
          .limit(1)
          .single()
        if (business) setBusinessId((business as any).business_id)
      }
    }
    fetchBusinessId()
  }, [])

  const filteredLeads = leads.filter((lead) => {
    if (filterTemp && lead.temperature !== filterTemp) return false
    if (filterStatus && lead.status !== filterStatus) return false
    return true
  })

  if (!businessId) return <div className="p-6">Loading...</div>
  if (loading) return <div className="p-6">Loading leads...</div>
  if (error) return <div className="p-6 text-red-500">Error: {error}</div>

  return (
    <div className="space-y-8">
      <div className="rounded-4xl border border-[#C8FF00]/10 bg-[radial-gradient(circle_at_top_left,_rgba(200, 255, 0,0.16),_transparent_38%),linear-gradient(135deg,#0E1116_0%,#07070A_100%)] p-6 sm:p-8">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#C8FF00]/20 bg-[#C8FF00]/10 px-4 py-2 text-sm text-[#C8FF00]">
            <Sparkles className="h-4 w-4" /> Revenue pipeline intelligence
          </div>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl">Track every opportunity with calm precision and clear momentum.</h1>
          <p className="mt-3 text-base leading-7 text-[#F8F9FA]/70">Stay close to your best leads without losing sight of the bigger picture.</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <MetricCard title="Total leads" value={(stats?.total_leads || 0).toString()} description="All leads currently tracked" icon={TrendingUp} accent="gold" />
        <MetricCard title="Active" value={(stats?.active_count || 0).toString()} description="Leads still in motion" icon={TrendingUp} accent="emerald" trend="Warm" />
        <MetricCard title="Hot" value={(stats?.hot_count || 0).toString()} description="High-intent opportunities" icon={TrendingUp} accent="slate" trend="Fast" />
        <MetricCard title="Warm" value={(stats?.warm_count || 0).toString()} description="Prospects requiring nurture" icon={TrendingUp} accent="gold" trend="Nurture" />
        <MetricCard title="Cold" value={(stats?.cold_count || 0).toString()} description="Longer-tail prospects" icon={TrendingUp} accent="slate" trend="Revisit" />
      </div>

      <SectionPanel title="Lead workspace" subtitle="Refine your pipeline by temperature and stage">
        <div className="flex flex-wrap gap-3">
          <label className="flex items-center gap-2 rounded-full border border-[#C8FF00]/10 bg-[#11151E] px-3 py-2 text-sm text-[#C8FF00]">
            <Filter className="h-4 w-4" />
            <select value={filterTemp || ''} onChange={(e) => setFilterTemp(e.target.value || null)} className="bg-transparent outline-hidden">
              <option className="bg-[#11151E] text-white" value="">All temperatures</option>
              <option className="bg-[#11151E] text-white" value="hot">Hot</option>
              <option className="bg-[#11151E] text-white" value="warm">Warm</option>
              <option className="bg-[#11151E] text-white" value="cold">Cold</option>
            </select>
          </label>
          <label className="flex items-center gap-2 rounded-full border border-[#C8FF00]/10 bg-[#11151E] px-3 py-2 text-sm text-[#C8FF00]">
            <Filter className="h-4 w-4" />
            <select value={filterStatus || ''} onChange={(e) => setFilterStatus(e.target.value || null)} className="bg-transparent outline-hidden">
              <option className="bg-[#11151E] text-white" value="">All statuses</option>
              <option className="bg-[#11151E] text-white" value="new">New</option>
              <option className="bg-[#11151E] text-white" value="contacted">Contacted</option>
              <option className="bg-[#11151E] text-white" value="qualified">Qualified</option>
              <option className="bg-[#11151E] text-white" value="unqualified">Unqualified</option>
              <option className="bg-[#11151E] text-white" value="converted">Converted</option>
              <option className="bg-[#11151E] text-white" value="lost">Lost</option>
            </select>
          </label>
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 rounded-full bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90"
          >
            <Plus className="h-4 w-4" /> Add lead
          </button>
        </div>

        <div className="overflow-x-auto rounded-[1.35rem] border border-[#C8FF00]/10 bg-[#11151E]">
          <table className="w-full">
            <thead className="border-b border-[#C8FF00]/10 bg-[#07070A]">
              <tr>
                <th className="px-6 py-4 text-left text-sm font-semibold text-[#C8FF00]">Contact</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-[#C8FF00]">Email</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-[#C8FF00]">Company</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-[#C8FF00]">Score</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-[#C8FF00]">Temperature</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-[#C8FF00]">Status</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-[#C8FF00]">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredLeads.map((lead) => (
                <tr key={lead.id} className="border-b border-[#C8FF00]/5 transition hover:bg-[#0E1116]/50">
                  <td className="px-6 py-4 text-white">{lead.contact?.first_name ?? lead.first_name} {lead.contact?.last_name ?? lead.last_name}</td>
                  <td className="px-6 py-4 text-[#F8F9FA]/60">{lead.contact?.email ?? lead.email}</td>
                  <td className="px-6 py-4 text-[#F8F9FA]/60">{lead.contact?.company_name ?? lead.company ?? '—'}</td>
                  <td className="px-6 py-4 font-semibold text-white">{lead.lead_score || 0}</td>
                  <td className="px-6 py-4">
                    <select value={lead.temperature} onChange={(e) => updateLeadTemperature(lead.id, e.target.value as any)} className={`rounded-full px-3 py-1 text-sm font-semibold text-white ${lead.temperature === 'hot' ? 'border border-red-500/40 bg-red-500/20' : lead.temperature === 'warm' ? 'border border-yellow-500/40 bg-yellow-500/20' : 'border border-cyan-500/40 bg-cyan-500/20'}`}>
                      <option value="hot">Hot</option>
                      <option value="warm">Warm</option>
                      <option value="cold">Cold</option>
                    </select>
                  </td>
                  <td className="px-6 py-4">
                    <select value={lead.status} onChange={(e) => updateLeadStatus(lead.id, e.target.value as any)} className="rounded-full border border-[#C8FF00]/20 bg-[#C8FF00]/10 px-3 py-1 text-sm text-white">
                      <option value="new">New</option>
                      <option value="contacted">Contacted</option>
                      <option value="qualified">Qualified</option>
                      <option value="unqualified">Unqualified</option>
                      <option value="converted">Converted</option>
                      <option value="lost">Lost</option>
                    </select>
                  </td>
                  <td className="px-6 py-4">
                    {lead.status === 'converted' ? (
                      <span className="text-sm text-[#F8F9FA]/40">Converted</span>
                    ) : (
                      <button
                        onClick={() => openConvertModal(lead)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#C8FF00]/20 px-3 py-1.5 text-xs font-medium text-[#C8FF00] transition hover:bg-[#C8FF00]/10"
                      >
                        <ArrowRightCircle className="h-3.5 w-3.5" /> Convert to deal
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredLeads.length === 0 ? (
            <div className="px-6 py-12 text-center text-[#F8F9FA]/60">No leads found matching your filters.</div>
          ) : null}
        </div>
      </SectionPanel>

      {showAddModal && (
        // Portaled: see components/ui/portal.tsx's doc comment.
        <Portal>
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md space-y-4 rounded-xl border border-[#C8FF00]/20 bg-[#0E1116] p-6">
            <h2 className="text-xl font-semibold text-white">Add lead</h2>
            {createError && (
              <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-200">{createError}</div>
            )}
            <form onSubmit={handleAddLead} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="First name *"
                  value={newLead.first_name}
                  onChange={(e) => setNewLead((prev) => ({ ...prev, first_name: e.target.value }))}
                  className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                />
                <input
                  type="text"
                  placeholder="Last name"
                  value={newLead.last_name}
                  onChange={(e) => setNewLead((prev) => ({ ...prev, last_name: e.target.value }))}
                  className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                />
              </div>
              <input
                type="email"
                placeholder="Email"
                value={newLead.email}
                onChange={(e) => setNewLead((prev) => ({ ...prev, email: e.target.value }))}
                className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
              />
              <input
                type="tel"
                placeholder="Phone"
                value={newLead.phone}
                onChange={(e) => setNewLead((prev) => ({ ...prev, phone: e.target.value }))}
                className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
              />
              <input
                type="text"
                placeholder="Company"
                value={newLead.company}
                onChange={(e) => setNewLead((prev) => ({ ...prev, company: e.target.value }))}
                className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
              />
              <input
                type="text"
                placeholder="Source (e.g. referral, website)"
                value={newLead.source}
                onChange={(e) => setNewLead((prev) => ({ ...prev, source: e.target.value }))}
                className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
              />
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowAddModal(false); setCreateError(null) }}
                  className="flex-1 rounded-lg bg-[#C8FF00]/10 px-4 py-2 text-sm font-medium text-[#C8FF00]/70 transition hover:bg-[#C8FF00]/20"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex-1 rounded-lg bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:opacity-50"
                >
                  {creating ? 'Adding...' : 'Add lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
        </Portal>
      )}

      {convertingLead && (
        // Portaled: see components/ui/portal.tsx's doc comment.
        <Portal>
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md space-y-4 rounded-xl border border-[#C8FF00]/20 bg-[#0E1116] p-6">
            <h2 className="text-xl font-semibold text-white">Convert to deal</h2>
            <p className="text-sm text-[#F8F9FA]/60">
              Creates a CRM deal for this lead{convertingLead.contact_id ? '' : ' (and a contact, since it has none yet)'}, and marks the lead converted.
            </p>
            {convertError && (
              <div className="flex items-start gap-2 rounded-2xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {convertError}
              </div>
            )}
            <form onSubmit={handleConvertToDeal} className="space-y-3">
              <input
                type="text"
                placeholder="Deal title *"
                value={dealForm.title}
                onChange={(e) => setDealForm((prev) => ({ ...prev, title: e.target.value }))}
                className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
              />
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="Deal value *"
                value={dealForm.value}
                onChange={(e) => setDealForm((prev) => ({ ...prev, value: e.target.value }))}
                className="w-full rounded-lg border border-[#C8FF00]/20 bg-[#07070A] px-3 py-2 text-white outline-hidden focus:border-[#C8FF00]"
              />
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => { setConvertingLead(null); setConvertError(null) }}
                  className="flex-1 rounded-lg bg-[#C8FF00]/10 px-4 py-2 text-sm font-medium text-[#C8FF00]/70 transition hover:bg-[#C8FF00]/20"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={converting}
                  className="flex-1 rounded-lg bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:opacity-50"
                >
                  {converting ? 'Converting...' : 'Convert'}
                </button>
              </div>
            </form>
          </div>
        </div>
        </Portal>
      )}
    </div>
  )
}



