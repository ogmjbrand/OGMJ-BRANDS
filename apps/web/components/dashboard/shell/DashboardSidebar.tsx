'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronDown, Crown, LogOut, X } from 'lucide-react'
import Wordmark from '@/components/brand/Wordmark'
import BrandButton from '@/components/brand/BrandButton'
import { signOut } from '@/lib/auth'
import { DASHBOARD_NAV, isGroupActive, isNavActive, type DashboardNavGroup } from './nav'

interface DashboardSidebarProps {
  pathname: string
  open: boolean
  onClose: () => void
  userEmail?: string | null
}

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(' ')
}

const ITEM_BASE = 'group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition'
const ITEM_ACTIVE = 'bg-crimson-800 text-white ring-1 ring-inset ring-crimson/60 shadow-crimson-glow'
const ITEM_IDLE = 'text-stone-300 hover:bg-white/5 hover:text-white'

function NavGroupEntry({
  group,
  pathname,
  expanded,
  onToggle,
}: {
  group: DashboardNavGroup
  pathname: string
  expanded: boolean
  onToggle: () => void
}) {
  const Icon = group.icon
  const active = isGroupActive(pathname, group)

  if (group.href) {
    return (
      <Link
        href={group.href}
        aria-current={active ? 'page' : undefined}
        className={cx(ITEM_BASE, active ? ITEM_ACTIVE : ITEM_IDLE)}
      >
        <Icon className={cx('h-[18px] w-[18px] shrink-0', active ? 'text-white' : 'text-gold')} />
        <span>{group.label}</span>
      </Link>
    )
  }

  const panelId = `dashboard-nav-${group.id}`

  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={panelId}
        className={cx(ITEM_BASE, active ? 'text-gold' : ITEM_IDLE, active && 'hover:bg-white/5')}
      >
        <Icon className="h-[18px] w-[18px] shrink-0 text-gold" />
        <span className="flex-1 text-left">{group.label}</span>
        <ChevronDown
          className={cx('h-4 w-4 shrink-0 text-stone-500 transition-transform', expanded && 'rotate-180')}
          aria-hidden
        />
      </button>
      {expanded && (
        <div id={panelId} className="ml-5 mt-1 space-y-1 border-l border-gold/10 pl-3">
          {(group.items ?? []).map((item) => {
            const ItemIcon = item.icon
            const itemActive = isNavActive(pathname, item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={itemActive ? 'page' : undefined}
                className={cx(
                  'flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition',
                  itemActive ? ITEM_ACTIVE : 'text-stone-400 hover:bg-white/5 hover:text-white',
                )}
              >
                <ItemIcon className={cx('h-4 w-4 shrink-0', itemActive ? 'text-white' : 'text-stone-500')} />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default function DashboardSidebar({ pathname, open, onClose, userEmail }: DashboardSidebarProps) {
  const router = useRouter()
  const [signingOut, setSigningOut] = useState(false)
  // The group holding the current page starts open; others start closed.
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(DASHBOARD_NAV.map((group) => [group.id, isGroupActive(pathname, group)])),
  )

  // Opening a page in another group (from search or a link) opens that group too.
  useEffect(() => {
    const activeGroup = DASHBOARD_NAV.find((group) => !group.href && isGroupActive(pathname, group))
    if (activeGroup) setExpanded((prev) => (prev[activeGroup.id] ? prev : { ...prev, [activeGroup.id]: true }))
  }, [pathname])

  async function handleSignOut() {
    setSigningOut(true)
    const { error } = await signOut()
    if (error) {
      // Stay signed in and let them try again rather than leaving a half-signed-out page.
      console.error('Sign out failed:', error)
      setSigningOut(false)
      return
    }
    router.push('/login')
    router.refresh()
  }

  const initial = userEmail?.[0]?.toUpperCase() || 'U'

  return (
    <aside
      aria-label="Dashboard navigation"
      className={cx(
        'fixed left-0 top-0 z-50 flex h-screen w-72 transform flex-col border-r border-gold/10 bg-ink-900 transition-transform duration-200 ease-out lg:translate-x-0',
        open ? 'translate-x-0' : '-translate-x-full',
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-gold/10 px-5 py-5">
        <Wordmark href="/dashboard" size="md" tagline="Business OS" />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation"
          className="flex h-9 w-9 items-center justify-center rounded-xl text-stone-400 transition hover:bg-white/5 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {DASHBOARD_NAV.map((group) => (
          <NavGroupEntry
            key={group.id}
            group={group}
            pathname={pathname}
            expanded={Boolean(expanded[group.id])}
            onToggle={() => setExpanded((prev) => ({ ...prev, [group.id]: !prev[group.id] }))}
          />
        ))}
      </nav>

      <div className="space-y-3 border-t border-gold/10 p-4">
        <div className="relative overflow-hidden rounded-2xl border border-gold/30 bg-gold-950 p-4">
          <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-gold/60 to-transparent" />
          <div className="flex items-center gap-2">
            <Crown className="h-5 w-5 text-gold" />
            <p className="font-brand text-base font-semibold text-gold">Go Premium</p>
          </div>
          <p className="mt-1.5 text-xs leading-5 text-stone-400">
            More websites, contacts and AI features on a higher plan.
          </p>
          <BrandButton href="/dashboard/settings/billing" variant="gold" size="sm" className="mt-3 w-full">
            See plans
          </BrandButton>
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-ink-800 p-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-crimson-800 text-sm font-semibold text-white ring-1 ring-gold/30">
            {initial}
          </div>
          <p className="min-w-0 flex-1 truncate text-sm text-stone-200">{userEmail}</p>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            aria-label="Sign out"
            title="Sign out"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 transition hover:bg-white/5 hover:text-gold disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  )
}
