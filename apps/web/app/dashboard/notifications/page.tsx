'use client'

import React, { useState } from 'react'
import { useNotifications } from '@/lib/hooks'
import { Bell, Check, CheckCheck, Trash2, Info, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { MetricCard, SectionPanel } from '@/components/dashboard/EmpireCards'
import type { NotificationType } from '@/lib/services/notifications.service'

const TYPE_ICONS: Record<NotificationType, React.ElementType> = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
}

const TYPE_STYLES: Record<NotificationType, string> = {
  info: 'border-[#C8FF00]/20 bg-[#C8FF00]/10 text-[#C8FF00]',
  success: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  warning: 'border-yellow-500/30 bg-yellow-500/10 text-yellow-300',
  error: 'border-red-500/30 bg-red-500/10 text-red-300',
}

export default function NotificationsPage() {
  const [businessId, setBusinessId] = useState<string>('')
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const { notifications, unreadCount, loading, error, markRead, markAllRead, remove } = useNotifications(businessId)

  React.useEffect(() => {
    const fetchBusinessId = async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data: business } = await supabase
        .from('business_users')
        .select('business_id')
        .eq('user_id', user.id)
        .limit(1)
        .single()
      if (business) setBusinessId((business as any).business_id)
    }
    fetchBusinessId()
  }, [])

  const visible = filter === 'unread' ? notifications.filter((n) => !n.is_read) : notifications

  if (!businessId) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-[#C8FF00]" />
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="rounded-4xl border border-[#C8FF00]/10 bg-[radial-gradient(circle_at_top_left,_rgba(200, 255, 0,0.16),_transparent_38%),linear-gradient(135deg,#0E1116_0%,#07070A_100%)] p-6 sm:p-8">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#C8FF00]/20 bg-[#C8FF00]/10 px-4 py-2 text-sm text-[#C8FF00]">
            <Bell className="h-4 w-4" /> Notifications
          </div>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl">Everything that needs your attention, in one feed.</h1>
          <p className="mt-3 text-base leading-7 text-[#F8F9FA]/70">A running log of updates across your business, kept tidy and easy to clear.</p>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-200">{error}</div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <MetricCard title="Total notifications" value={notifications.length.toString()} description="Across your business" icon={Bell} accent="gold" />
        <MetricCard title="Unread" value={unreadCount.toString()} description="Need your attention" icon={Bell} accent="emerald" trend={unreadCount > 0 ? 'Action needed' : 'All caught up'} />
      </div>

      <SectionPanel title="Feed" subtitle="Your most recent notifications, newest first">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex gap-2">
              <button
                onClick={() => setFilter('all')}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${filter === 'all' ? 'bg-[#C8FF00] text-[#07070A]' : 'bg-[#C8FF00]/10 text-[#C8FF00] hover:bg-[#C8FF00]/20'}`}
              >
                All
              </button>
              <button
                onClick={() => setFilter('unread')}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${filter === 'unread' ? 'bg-[#C8FF00] text-[#07070A]' : 'bg-[#C8FF00]/10 text-[#C8FF00] hover:bg-[#C8FF00]/20'}`}
              >
                Unread
              </button>
            </div>
            <button
              onClick={markAllRead}
              disabled={unreadCount === 0}
              className="inline-flex items-center gap-2 rounded-full border border-[#C8FF00]/20 bg-[#C8FF00]/10 px-4 py-2 text-sm font-semibold text-[#C8FF00] transition hover:bg-[#C8FF00]/20 disabled:opacity-40"
            >
              <CheckCheck className="h-4 w-4" /> Mark all read
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="h-6 w-6 animate-spin rounded-full border-b-2 border-[#C8FF00]" />
            </div>
          ) : visible.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#F8F9FA]/60">
              {filter === 'unread' ? 'No unread notifications.' : 'No notifications yet.'}
            </p>
          ) : (
            <div className="space-y-3">
              {visible.map((n) => {
                const Icon = TYPE_ICONS[n.type] || Info
                return (
                  <div
                    key={n.id}
                    className={`flex items-start gap-3 rounded-[1.2rem] border p-4 transition ${
                      n.is_read ? 'border-[#C8FF00]/5 bg-[#11151E]/60' : 'border-[#C8FF00]/15 bg-[#11151E]'
                    }`}
                  >
                    <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${TYPE_STYLES[n.type] || TYPE_STYLES.info}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-white">{n.title}</p>
                        <span className="shrink-0 text-xs text-[#F8F9FA]/50">{new Date(n.created_at).toLocaleString()}</span>
                      </div>
                      <p className="mt-1 text-sm text-[#F8F9FA]/70">{n.message}</p>
                      {n.action_url && (
                        <a href={n.action_url} className="mt-2 inline-block text-sm font-semibold text-[#C8FF00] hover:underline">
                          View
                        </a>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {!n.is_read && (
                        <button
                          onClick={() => markRead(n.id)}
                          className="rounded-full border border-[#C8FF00]/20 bg-[#C8FF00]/10 p-2 text-[#C8FF00] transition hover:bg-[#C8FF00]/20"
                          title="Mark as read"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        onClick={() => remove(n.id)}
                        className="rounded-full border border-red-500/30 bg-red-500/10 p-2 text-red-400 transition hover:bg-red-500/20"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </SectionPanel>
    </div>
  )
}
