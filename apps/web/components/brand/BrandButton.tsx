import Link from 'next/link'
import type { ComponentProps } from 'react'

export type BrandButtonVariant = 'primary' | 'gold' | 'ghost'
export type BrandButtonSize = 'sm' | 'md' | 'lg'

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all duration-300 ' +
  'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:ring-offset-2 ' +
  'focus-visible:ring-offset-ink-950 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50'

const VARIANTS: Record<BrandButtonVariant, string> = {
  // Crimson is the main call to action, as in the dashboard design.
  primary: 'bg-crimson text-white shadow-crimson-glow hover:bg-crimson-500',
  // Gold is kept for premium moments (upgrades, "Hire OGMJ", investor access).
  gold: 'bg-linear-to-b from-gold-400 to-gold-700 text-ink-950 shadow-gold-glow hover:from-gold-300 hover:to-gold-600',
  ghost: 'border border-white/15 text-content hover:border-gold/50 hover:text-gold',
}

const SIZES: Record<BrandButtonSize, string> = {
  sm: 'h-10 px-5 text-sm',
  md: 'h-12 px-7 text-sm',
  lg: 'h-14 px-8 text-base',
}

/** Class names for a brand button, for use on a plain <button> or <a>. */
export function brandButtonClasses(
  variant: BrandButtonVariant = 'primary',
  size: BrandButtonSize = 'md',
  className?: string,
) {
  return [BASE, VARIANTS[variant], SIZES[size], className].filter(Boolean).join(' ')
}

type BrandButtonProps = ComponentProps<typeof Link> & {
  variant?: BrandButtonVariant
  size?: BrandButtonSize
}

/** A link styled as an OGMJ BRANDS button. */
export default function BrandButton({ variant = 'primary', size = 'md', className, ...props }: BrandButtonProps) {
  return <Link {...props} className={brandButtonClasses(variant, size, className)} />
}
