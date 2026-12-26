'use client'

import { useEffect, useId, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Menu, Search } from 'lucide-react'
import Wordmark from '@/components/brand/Wordmark'
import { searchPages } from './nav'

interface DashboardTopBarProps {
  onOpenMenu: () => void
  businessName?: string | null
  userEmail?: string | null
}

/**
 * The dashboard's top bar: menu button and logo on phones, a page search that
 * jumps to any dashboard page, and the current business with the account
 * initial. Search only looks through the menu's pages, so it needs no server.
 */
export default function DashboardTopBar({ onOpenMenu, businessName, userEmail }: DashboardTopBarProps) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const listId = useId()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const results = searchPages(query)

  // Ctrl+K or Cmd+K focuses the search from anywhere in the dashboard.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        inputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function go(href: string) {
    setQuery('')
    setOpen(false)
    inputRef.current?.blur()
    router.push(href)
  }

  function onInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setHighlight((i) => Math.min(i + 1, Math.max(results.length - 1, 0)))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlight((i) => Math.max(i - 1, 0))
    } else if (event.key === 'Enter' && results[highlight]) {
      event.preventDefault()
      go(results[highlight].href)
    } else if (event.key === 'Escape') {
      setQuery('')
      setOpen(false)
    }
  }

  const showResults = open && query.trim().length > 0
  const initial = userEmail?.[0]?.toUpperCase() || 'U'

  return (
    <header className="sticky top-0 z-30 border-b border-gold/10 bg-ink-950/85 backdrop-blur-md">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gold/15 bg-white/5 text-white transition hover:bg-white/10 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="hidden sm:block lg:hidden">
          <Wordmark href="/dashboard" size="sm" />
        </div>

        <div className="relative ml-auto w-full max-w-md lg:ml-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setHighlight(0)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={onInputKeyDown}
            placeholder="Search pages"
            aria-label="Search dashboard pages"
            role="combobox"
            aria-expanded={showResults}
            aria-controls={listId}
            aria-autocomplete="list"
            className="h-10 w-full rounded-xl border border-white/10 bg-ink-900 pl-9 pr-14 text-sm text-white placeholder-stone-500 outline-hidden transition focus:border-gold/50 focus:ring-1 focus:ring-gold/30"
          />
          <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-white/10 px-1.5 py-0.5 text-[10px] text-stone-500 md:block">
            Ctrl K
          </kbd>

          {showResults && (
            <ul
              id={listId}
              role="listbox"
              className="absolute left-0 right-0 top-12 z-40 overflow-hidden rounded-xl border border-gold/15 bg-ink-900 py-1 shadow-2xl shadow-black/60"
            >
              {results.length === 0 ? (
                <li className="px-4 py-3 text-sm text-stone-500">No page matches &ldquo;{query.trim()}&rdquo;</li>
              ) : (
                results.map((page, index) => {
                  const Icon = page.icon
                  return (
                    <li key={page.href} role="option" aria-selected={index === highlight}>
                      <Link
                        href={page.href}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={(event) => {
                          event.preventDefault()
                          go(page.href)
                        }}
                        onMouseEnter={() => setHighlight(index)}
                        className={`flex items-center gap-3 px-4 py-2.5 text-sm transition ${
                          index === highlight ? 'bg-crimson-800/60 text-white' : 'text-stone-300'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0 text-gold" />
                        <span className="flex-1">{page.label}</span>
                        {page.group !== page.label && <span className="text-xs text-stone-500">{page.group}</span>}
                      </Link>
                    </li>
                  )
                })
              )}
            </ul>
          )}
        </div>

        <div className="ml-auto hidden items-center gap-3 sm:flex">
          {businessName ? (
            <span className="max-w-[14rem] truncate rounded-full border border-gold/20 bg-gold/5 px-3 py-1.5 text-xs font-semibold text-gold">
              {businessName}
            </span>
          ) : null}
          <Link
            href="/dashboard/settings"
            aria-label="Account settings"
            title={userEmail ?? 'Account settings'}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-crimson-800 text-sm font-semibold text-white ring-1 ring-gold/30 transition hover:ring-gold/60"
          >
            {initial}
          </Link>
        </div>
      </div>
    </header>
  )
}
