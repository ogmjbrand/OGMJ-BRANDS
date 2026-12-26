'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, Sparkles } from 'lucide-react';

// Card surface shared by every dashboard page: frosted glass panel
// (see .glass-panel in app/globals.css).
const panelBase = 'glass-panel rounded-[1.5rem] p-5';

// Shared motion: cards rise in, then lift a little when pointed at or touched.
// Everything here is turned off when the device asks for reduced motion.
const EASE = [0.22, 1, 0.36, 1] as const;

// The server can't read the reduced-motion setting, so anything that depends on
// it must not change the first render's markup. useLayoutEffect runs before the
// first paint in the browser (and is skipped on the server), so there is no flash.
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function useMounted() {
  const [mounted, setMounted] = useState(false);
  useIsomorphicLayoutEffect(() => setMounted(true), []);
  return mounted;
}

const liftClass =
  'transition-[translate,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-gold/40 hover:shadow-[0_18px_50px_rgba(0,0,0,0.45),0_0_30px_rgba(225,184,84,0.10)] active:-translate-y-0.5 motion-reduce:translate-none motion-reduce:transition-none';

/**
 * Counts a displayed figure up from zero, keeping its prefix and suffix
 * ("$1,234.50", "42%", "₦12,000"). Values without a number, such as "—",
 * show as they are. Screen readers get the final value only.
 */
export function CountUpValue({ value, durationMs = 900 }: { value: string; durationMs?: number }) {
  const reduce = useReducedMotion();
  const mounted = useMounted();
  const match = value.match(/-?\d[\d,]*(?:\.\d+)?/);
  const target = match ? Number(match[0].replace(/,/g, '')) : NaN;
  const animate = mounted && !reduce && match !== null && Number.isFinite(target) && target !== 0;
  const [shown, setShown] = useState(0);
  const frame = useRef<number | null>(null);

  useEffect(() => {
    if (!animate) return;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(target * eased);
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, [animate, target, durationMs]);

  // Before mount (server HTML and hydration) and whenever motion is off,
  // show the real figure, so both sides render the same markup.
  if (!animate || !match) return <>{value}</>;

  const raw = match[0];
  const decimals = raw.includes('.') ? raw.split('.')[1].length : 0;
  const grouped = raw.includes(',');
  const number = shown.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: grouped,
  });
  const idx = match.index ?? 0;
  return (
    <>
      <span aria-hidden="true">{value.slice(0, idx) + number + value.slice(idx + raw.length)}</span>
      <span className="sr-only">{value}</span>
    </>
  );
}

export function MetricCard({
  title,
  value,
  description,
  icon: Icon,
  accent = 'gold',
  trend,
  index = 0,
}: {
  title: string;
  value: string;
  description: string;
  icon: React.ElementType;
  accent?: 'gold' | 'emerald' | 'crimson' | 'slate';
  trend?: string;
  /** Position in its row, so the cards rise in one after another. */
  index?: number;
}) {
  const reduce = useReducedMotion();
  const accentClass =
    accent === 'emerald'
      ? 'text-emerald-bright bg-emerald-deep'
      : accent === 'crimson'
        ? 'text-crimson-300 bg-crimson-900/60'
        : accent === 'slate'
          ? 'text-stone-300 bg-white/10'
          : 'text-gold bg-gold/10';

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduce ? { duration: 0 } : { duration: 0.55, ease: EASE, delay: index * 0.08 }}
      className={`${panelBase} ${liftClass} flex flex-col gap-4`}
    >
      <div className="flex items-center justify-between">
        <div className={`rounded-2xl p-3 ${accentClass}`}>
          <Icon className="h-5 w-5" />
        </div>
        {trend ? (
          <span className="rounded-full border border-emerald/20 bg-emerald/10 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.24em] text-emerald">
            {trend}
          </span>
        ) : null}
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-stone-400">{title}</p>
        <p className="mt-2 font-brand text-3xl font-semibold tabular-nums text-white">
          <CountUpValue value={value} />
        </p>
      </div>
      <p className="text-sm text-stone-400">{description}</p>
    </motion.div>
  );
}

export function SectionPanel({
  title,
  subtitle,
  children,
  actionLabel,
  actionHref,
}: {
  title: React.ReactNode;
  subtitle?: string;
  children: React.ReactNode;
  actionLabel?: string;
  actionHref?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={reduce ? { duration: 0 } : { duration: 0.6, ease: EASE }}
      className={`${panelBase} space-y-4`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-brand text-lg font-semibold text-white">{title}</h3>
          {subtitle ? <p className="mt-1 text-sm text-stone-400">{subtitle}</p> : null}
        </div>
        {actionLabel && actionHref ? (
          <a href={actionHref} className="inline-flex shrink-0 items-center gap-2 text-sm font-medium text-gold hover:text-white">
            {actionLabel}
            <ArrowUpRight className="h-4 w-4" />
          </a>
        ) : null}
      </div>
      {children}
    </motion.div>
  );
}

export function ModuleCard({
  title,
  description,
  icon: Icon,
  href,
  badge,
}: {
  title: string;
  description: string;
  icon: React.ElementType;
  href: string;
  badge?: string;
}) {
  return (
    <a
      href={href}
      className={`glass-subtle group rounded-[1.25rem] p-4 hover:bg-white/8 ${liftClass}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="rounded-2xl bg-gold/10 p-3 text-gold">
          <Icon className="h-5 w-5" />
        </div>
        {badge ? (
          <span className="rounded-full border border-emerald/20 bg-emerald/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-emerald">
            {badge}
          </span>
        ) : null}
      </div>
      <h4 className="mt-4 text-base font-semibold text-white">{title}</h4>
      <p className="mt-2 text-sm text-stone-400">{description}</p>
      <div className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-gold">
        Open workspace
        <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
      </div>
    </a>
  );
}

export function AgentCard({
  name,
  role,
  focus,
  confidence,
  status,
  icon: Icon,
}: {
  name: string;
  role: string;
  focus: string;
  confidence: string;
  status: string;
  icon: React.ElementType;
}) {
  return (
    <div className="rounded-[1.35rem] border border-gold/10 bg-obsidian-panel p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-gold/10 p-3 text-gold">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white">{name}</h4>
            <p className="text-xs text-gold/70">{role}</p>
          </div>
        </div>
        <span className="rounded-full border border-emerald/20 bg-emerald/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-emerald">
          {status}
        </span>
      </div>
      <p className="mt-4 text-sm text-[#F8F9FA]/60">{focus}</p>
      <div className="mt-4 flex items-center gap-2 text-sm text-gold">
        <Sparkles className="h-4 w-4" />
        Confidence {confidence}
      </div>
    </div>
  );
}

