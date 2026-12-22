'use client'

import Link from 'next/link'
import { useEffect } from 'react'

// Route-level error boundary for every page under the root layout. Without it,
// any uncaught client-side error shows Next's bare "Application error" screen.
export default function GlobalRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('[app error]', error)
  }, [error])

  return (
    <main className="flex min-h-screen items-center justify-center bg-obsidian px-6 text-center text-white">
      <div className="max-w-md space-y-6">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold">OGMJ BRANDS</p>
        <h1 className="text-2xl font-semibold md:text-3xl">Something went wrong on this page.</h1>
        <p className="text-sm leading-6 text-slate-400">
          Please try again. If it keeps happening, you can still reach our team directly.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-full bg-gold px-6 py-3 text-sm font-semibold text-obsidian transition hover:opacity-90"
          >
            Try again
          </button>
          <Link
            href="/agency"
            className="rounded-full border border-white/15 px-6 py-3 text-sm font-semibold text-white transition hover:border-gold/50"
          >
            Hire OGMJ BRANDS
          </Link>
          <Link
            href="/contact"
            className="rounded-full border border-white/15 px-6 py-3 text-sm font-semibold text-white transition hover:border-gold/50"
          >
            Contact us
          </Link>
        </div>
      </div>
    </main>
  )
}
