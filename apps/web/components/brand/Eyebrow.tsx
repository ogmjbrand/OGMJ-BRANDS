import type { ReactNode } from 'react'

/** The small gold label above a heading, led by a thin gold rule. */
export default function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={`inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.28em] text-gold ${className ?? ''}`}
    >
      <span aria-hidden className="h-px w-8 bg-linear-to-r from-gold/0 to-gold" />
      {children}
    </p>
  )
}
