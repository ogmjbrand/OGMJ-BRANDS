'use client'

import React, { useState } from 'react'
import { useDiscountCodes } from '@/lib/hooks'
import { Plus, Trash2, Tag, Sparkles, Percent, CheckCircle2, XCircle } from 'lucide-react'
import { Portal } from '@/components/ui/portal'
import { createClient } from '@/lib/supabase/client'
import { MetricCard, SectionPanel } from '@/components/dashboard/EmpireCards'
import type { DiscountType } from '@/lib/types/database'

const emptyDiscountForm: {
  code: string
  name: string
  type: DiscountType
  value: number
  minimumOrder: string
  usageLimit: string
  expiresAt: string
} = {
  code: '',
  name: '',
  type: 'percentage',
  value: 0,
  minimumOrder: '',
  usageLimit: '',
  expiresAt: '',
}

function formatValue(type: string, value: number) {
  if (type === 'percentage') return `${value}%`
  if (type === 'fixed') return `$${value.toFixed(2)}`
  if (type === 'free_shipping') return 'Free shipping'
  return `${value}`
}

export default function DiscountsPage() {
  const [businessId, setBusinessId] = useState<string>('')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState(emptyDiscountForm)
  const { discountCodes, createDiscountCode, updateDiscountCode, toggleActive, deleteDiscountCode } = useDiscountCodes(businessId)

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

  const handleSaveDiscount = async () => {
    if (!form.code.trim()) return

    const payload = {
      code: form.code.trim().toUpperCase(),
      name: form.name || undefined,
      type: form.type,
      value: form.value,
      minimum_order: form.minimumOrder ? parseFloat(form.minimumOrder) : undefined,
      usage_limit: form.usageLimit ? parseInt(form.usageLimit, 10) : undefined,
      expires_at: form.expiresAt ? new Date(form.expiresAt).toISOString() : undefined,
      currency: 'USD',
      applies_to: 'all' as const,
      is_active: true,
      starts_at: new Date().toISOString(),
    }

    if (editingId) {
      await updateDiscountCode(editingId, payload)
    } else {
      await createDiscountCode({ ...payload, business_id: businessId })
    }
    setForm(emptyDiscountForm)
    setEditingId(null)
    setShowCreateModal(false)
  }

  function handleEditDiscount(discount: typeof discountCodes[number]) {
    setEditingId(discount.id)
    setForm({
      code: discount.code,
      name: discount.name || '',
      type: (discount.type as any) || 'percentage',
      value: discount.value,
      minimumOrder: discount.minimum_order != null ? String(discount.minimum_order) : '',
      usageLimit: discount.usage_limit != null ? String(discount.usage_limit) : '',
      expiresAt: discount.expires_at ? discount.expires_at.slice(0, 10) : '',
    })
    setShowCreateModal(true)
  }

  const activeCount = discountCodes.filter((d) => d.is_active).length
  const totalRedemptions = discountCodes.reduce((sum, d) => sum + (d.times_used || 0), 0)

  if (!businessId) return <div className="p-6">Loading...</div>

  return (
    <div className="space-y-8">
      <div className="rounded-4xl border border-[#C8FF00]/10 bg-[radial-gradient(circle_at_top_left,_rgba(200, 255, 0,0.16),_transparent_38%),linear-gradient(135deg,#0E1116_0%,#07070A_100%)] p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C8FF00]/20 bg-[#C8FF00]/10 px-4 py-2 text-sm text-[#C8FF00]">
              <Sparkles className="h-4 w-4" /> Promotions
            </div>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl">Run discount codes that move your catalog.</h1>
            <p className="mt-3 text-base leading-7 text-[#F8F9FA]/70">Create, track, and retire promo codes without touching a spreadsheet.</p>
          </div>
          <button onClick={() => setShowCreateModal(true)} className="inline-flex items-center gap-2 rounded-full bg-[#C8FF00] px-5 py-3 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90">
            <Plus className="h-4 w-4" /> New discount code
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard title="Discount codes" value={discountCodes.length.toString()} description="Codes created for this business" icon={Tag} accent="gold" />
        <MetricCard title="Active" value={activeCount.toString()} description="Currently redeemable" icon={Percent} accent="emerald" trend="Live" />
        <MetricCard title="Redemptions" value={totalRedemptions.toString()} description="Times any code has been used" icon={CheckCircle2} accent="slate" trend="Tracked" />
      </div>

      {showCreateModal && (
        // Portaled: see components/ui/portal.tsx's doc comment.
        <Portal>
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-[1.6rem] border border-[#C8FF00]/20 bg-[#0E1116] p-6">
            <h2 className="mb-4 text-2xl font-bold text-white">{editingId ? 'Edit discount code' : 'New discount code'}</h2>
            <div className="space-y-4">
              <input type="text" placeholder="CODE (e.g. SAVE20)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="w-full rounded-[1.1rem] border border-[#C8FF00]/20 bg-[#07070A] px-4 py-2.5 text-white outline-hidden focus:border-[#C8FF00] uppercase" />
              <input type="text" placeholder="Internal name (optional)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-[1.1rem] border border-[#C8FF00]/20 bg-[#07070A] px-4 py-2.5 text-white outline-hidden focus:border-[#C8FF00]" />
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as any })} className="w-full rounded-[1.1rem] border border-[#C8FF00]/20 bg-[#07070A] px-4 py-2.5 text-white outline-hidden focus:border-[#C8FF00]">
                <option value="percentage">Percentage off</option>
                <option value="fixed">Fixed amount off</option>
                <option value="free_shipping">Free shipping</option>
                <option value="buy_x_get_y">Buy X get Y</option>
              </select>
              {form.type !== 'free_shipping' ? (
                <input type="number" placeholder={form.type === 'percentage' ? 'Percent off (e.g. 20)' : 'Amount off'} value={form.value} onChange={(e) => setForm({ ...form, value: parseFloat(e.target.value) || 0 })} className="w-full rounded-[1.1rem] border border-[#C8FF00]/20 bg-[#07070A] px-4 py-2.5 text-white outline-hidden focus:border-[#C8FF00]" />
              ) : null}
              <input type="number" placeholder="Minimum order (optional)" value={form.minimumOrder} onChange={(e) => setForm({ ...form, minimumOrder: e.target.value })} className="w-full rounded-[1.1rem] border border-[#C8FF00]/20 bg-[#07070A] px-4 py-2.5 text-white outline-hidden focus:border-[#C8FF00]" />
              <input type="number" placeholder="Usage limit (optional)" value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: e.target.value })} className="w-full rounded-[1.1rem] border border-[#C8FF00]/20 bg-[#07070A] px-4 py-2.5 text-white outline-hidden focus:border-[#C8FF00]" />
              <input type="date" placeholder="Expires on (optional)" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} className="w-full rounded-[1.1rem] border border-[#C8FF00]/20 bg-[#07070A] px-4 py-2.5 text-white outline-hidden focus:border-[#C8FF00]" />
            </div>
            <div className="mt-6 flex gap-4">
              <button
                onClick={() => { setShowCreateModal(false); setEditingId(null); setForm(emptyDiscountForm) }}
                className="flex-1 rounded-full border border-[#C8FF00]/20 px-4 py-2 text-white transition hover:bg-[#C8FF00]/10"
              >
                Cancel
              </button>
              <button onClick={handleSaveDiscount} className="flex-1 rounded-full bg-[#C8FF00] px-4 py-2 font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90">
                {editingId ? 'Save changes' : 'Create'}
              </button>
            </div>
          </div>
        </div>
        </Portal>
      )}

      <SectionPanel title="Discount codes" subtitle="Every code you've created, how it's used, and whether it's live">
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {discountCodes.map((discount) => {
            const isExpired = discount.expires_at ? new Date(discount.expires_at) < new Date() : false
            const limitReached = discount.usage_limit != null && discount.times_used >= discount.usage_limit
            return (
              <div key={discount.id} className="rounded-[1.35rem] border border-[#C8FF00]/10 bg-[#11151E] p-6 transition hover:border-[#C8FF00]/30">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="rounded-2xl bg-[#C8FF00]/10 p-3 text-[#C8FF00]">
                      <Tag className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-mono font-semibold text-white">{discount.code}</h3>
                      <p className="text-sm text-[#F8F9FA]/60">{discount.name || discount.type.replace('_', ' ')}</p>
                    </div>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.24em] ${discount.is_active && !isExpired && !limitReached ? 'bg-[#C8FF00]/10 text-[#C8FF00]' : 'bg-red-500/10 text-red-400'}`}>
                    {!discount.is_active ? 'Paused' : isExpired ? 'Expired' : limitReached ? 'Limit reached' : 'Active'}
                  </span>
                </div>
                <div className="mt-5 rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#07070A] p-3">
                  <p className="text-xs uppercase tracking-[0.24em] text-[#C8FF00]/60">Value</p>
                  <p className="mt-1 text-2xl font-semibold text-[#C8FF00]">{formatValue(discount.type, discount.value)}</p>
                </div>
                <p className="mt-4 text-sm text-[#F8F9FA]/60">
                  Used {discount.times_used}{discount.usage_limit != null ? ` / ${discount.usage_limit}` : ''} times
                  {discount.expires_at ? ` · Expires ${new Date(discount.expires_at).toLocaleDateString()}` : ''}
                </p>
                <div className="mt-5 flex gap-2">
                  <button
                    onClick={() => handleEditDiscount(discount)}
                    className="flex-1 rounded-full bg-[#C8FF00] px-3 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => toggleActive(discount.id, !discount.is_active)}
                    className="rounded-full border border-[#C8FF00]/20 p-2 text-[#F8F9FA]/70 transition hover:bg-[#C8FF00]/10"
                    title={discount.is_active ? 'Deactivate' : 'Activate'}
                  >
                    {discount.is_active ? <XCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                  </button>
                  <button onClick={() => deleteDiscountCode(discount.id)} className="rounded-full border border-red-500/30 bg-red-500/10 p-2 text-red-400 transition hover:bg-red-500/20"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            )
          })}
        </div>

        {discountCodes.length === 0 ? (
          <div className="rounded-[1.35rem] border border-[#C8FF00]/10 bg-[#11151E] p-12 text-center">
            <Tag className="mx-auto mb-4 h-12 w-12 text-[#C8FF00]/30" />
            <p className="mb-4 text-[#F8F9FA]/60">No discount codes yet</p>
            <button onClick={() => setShowCreateModal(true)} className="rounded-full bg-[#C8FF00] px-6 py-2 font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90">Create your first code</button>
          </div>
        ) : null}
      </SectionPanel>
    </div>
  )
}
