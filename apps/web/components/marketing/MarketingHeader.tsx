'use client'

import { useState } from 'react'
import Link from 'next/link'
import Wordmark from '@/components/brand/Wordmark'
import { Menu, X } from 'lucide-react'
import { SITE } from '@/lib/marketing/content'

const NAV_LINKS = [
  { label: 'Services', href: '/#services' },
  { label: 'Hire OGMJ BRANDS', href: '/agency' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'About', href: '/about' },
  { label: 'Blog', href: '/blog' },
  { label: 'FAQ', href: '/faq' },
  { label: 'Contact', href: '/contact' },
]

export default function MarketingHeader() {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <header className="sticky top-0 z-30 border-b border-gold/10 bg-ink-950/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-4">
        <Wordmark size="md" tagline={SITE.tagline} priority />

        <nav className="hidden items-center gap-7 text-sm text-stone-300 lg:flex" aria-label="Main">
          {NAV_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="transition hover:text-gold">
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="hidden text-sm text-stone-300 transition hover:text-white sm:inline"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="inline-flex items-center gap-2 rounded-full bg-crimson px-5 py-3 text-sm font-semibold text-white shadow-crimson-glow transition duration-300 hover:bg-crimson-500"
          >
            Get Started
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="rounded-lg border border-white/10 p-2 text-white lg:hidden"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="border-t border-white/10 px-6 py-4 lg:hidden">
          <div className="flex flex-col gap-4 text-sm text-stone-300">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="transition hover:text-white"
              >
                {link.label}
              </Link>
            ))}
            <Link href="/login" onClick={() => setMobileOpen(false)} className="transition hover:text-white">
              Sign in
            </Link>
          </div>
        </nav>
      )}
    </header>
  )
}

