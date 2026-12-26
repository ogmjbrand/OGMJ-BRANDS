import React from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Sparkles } from 'lucide-react';

// Card surface shared by every dashboard page: ink panel, hairline gold border.
const panelBase =
  'rounded-[1.5rem] border border-gold/10 bg-ink-800/90 p-5 shadow-[0_22px_60px_rgba(0,0,0,0.35)] backdrop-blur-xl';

export function MetricCard({
  title,
  value,
  description,
  icon: Icon,
  accent = 'gold',
  trend,
}: {
  title: string;
  value: string;
  description: string;
  icon: React.ElementType;
  accent?: 'gold' | 'emerald' | 'crimson' | 'slate';
  trend?: string;
}) {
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
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      className={`${panelBase} flex flex-col gap-4`}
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
        <p className="mt-2 font-brand text-3xl font-semibold text-white">{value}</p>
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
  return (
    <div className={`${panelBase} space-y-4`}>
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
    </div>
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
      className="group rounded-[1.25rem] border border-gold/10 bg-ink-900 p-4 transition hover:-translate-y-1 hover:border-gold/40 hover:bg-ink-700"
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

