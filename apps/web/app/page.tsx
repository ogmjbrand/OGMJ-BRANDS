// app/page.tsx
'use client'

import Link from 'next/link'
import Image from 'next/image'
import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { DM_Sans } from 'next/font/google'
import {
  AnimatePresence,
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type Variants,
} from 'framer-motion'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ArrowRight,
  BadgeDollarSign,
  BarChart3,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  Cpu,
  CreditCard,
  FileText,
  Gauge,
  Globe2,
  GraduationCap,
  Handshake,
  Layers3,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Rocket,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  UsersRound,
  Workflow,
  type LucideIcon,
} from 'lucide-react'
import { SITE, getPublicTestimonials } from '@/lib/marketing/content'
import SceneErrorBoundary from '@/components/three/SceneErrorBoundary'
import { useWebGLSupport } from '@/components/three/useWebGLSupport'
import Wordmark from '@/components/brand/Wordmark'
import Eyebrow from '@/components/brand/Eyebrow'
import RedPhotoBackdrop from '@/components/brand/RedPhotoBackdrop'

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-dm-sans',
})

interface NavItem {
  label: string
  href: string
}

interface Division {
  title: string
  description: string
  icon: LucideIcon
  span: string
  accent: 'default' | 'feature'
}

interface StatItem {
  label: string
  value: string
}

interface CommandSignal {
  label: string
  state: string
  icon: LucideIcon
}

interface ModulePoint {
  name: string
  value: number
}

interface PulsePoint {
  month: string
  value: number
}

interface FunnelPoint {
  stage: string
  value: number
}

interface MarketplaceCard {
  title: string
  description: string
  icon: LucideIcon
  size: 'lg' | 'sm'
}

interface FactItem {
  label: string
  icon: LucideIcon
}

interface FooterColumn {
  title: string
  links: NavItem[]
}

interface PageContent {
  navItems: NavItem[]
  primaryCta: NavItem
  secondaryCta: NavItem
  hero: {
    eyebrow: string
    headline: string
    accent: string
    subtext: string
  }
  pulse: PulsePoint[]
  metrics: { label: string; value: string; detail: string }[]
  stats: StatItem[]
  divisions: Division[]
  commandSignals: CommandSignal[]
  modules: ModulePoint[]
  checklist: string[]
  funnel: FunnelPoint[]
  marketplaceCards: MarketplaceCard[]
  statementFacts: FactItem[]
  footerColumns: FooterColumn[]
}

const content: PageContent = {
  navItems: [
    { label: 'Divisions', href: '#divisions' },
    { label: 'Marketplace', href: '#marketplace' },
    { label: 'Command Center', href: '#command-center' },
    { label: 'Pricing', href: '/pricing' },
    { label: 'Hire OGMJ BRANDS', href: '/agency' },
  ],
  primaryCta: { label: 'Start Your Empire', href: '/signup' },
  secondaryCta: { label: 'Walk through the journey', href: '#divisions' },
  hero: {
    eyebrow: 'From Idea To Empire',
    headline: 'You bring the idea.',
    accent: 'We build the empire.',
    subtext:
      'Every empire starts the same way — one founder, one idea, no team. OGMJ BRANDS gives you the AI operating system that carries you through every chapter: the brand, the funnel, the first sale, the thousandth.',
  },
  pulse: [
    { month: 'Jan', value: 38 },
    { month: 'Feb', value: 44 },
    { month: 'Mar', value: 41 },
    { month: 'Apr', value: 52 },
    { month: 'May', value: 61 },
    { month: 'Jun', value: 58 },
    { month: 'Jul', value: 72 },
    { month: 'Aug', value: 81 },
  ],
  metrics: [
    { label: 'AI marketing tools', value: '13', detail: 'Guided by your brand strategy' },
    { label: 'Business modules', value: '10+', detail: 'CRM, invoicing, marketing, video and more' },
  ],
  stats: [
    { label: 'Business modules', value: '10+' },
    { label: 'Service categories', value: '9' },
    { label: 'Payment rails', value: 'Secure checkout, built in' },
    { label: 'Operating regions', value: 'Global' },
  ],
  divisions: [
    {
      title: 'AI Command Center',
      description: 'Executive dashboard for decisions, revenue, operations, and strategic alerts.',
      icon: Gauge,
      span: 'md:col-span-2 md:row-span-2',
      accent: 'feature',
    },
    {
      title: 'Business Formation',
      description: 'Entity launch, legal workflow, compliance routing, and document generation.',
      icon: Building2,
      span: '',
      accent: 'default',
    },
    {
      title: 'Brand Identity Studio',
      description: 'Premium naming, voice, visual systems, offers, content, and campaign strategy.',
      icon: Sparkles,
      span: '',
      accent: 'default',
    },
    {
      title: 'Website & Funnel Architect',
      description: 'AI-generated sites, funnels, conversion copy, checkout flows, and analytics.',
      icon: Layers3,
      span: '',
      accent: 'default',
    },
    {
      title: 'Automation Engine',
      description: 'Workflow builder for sales, CRM, approvals, fulfillment, support, and finance.',
      icon: Workflow,
      span: '',
      accent: 'default',
    },
    {
      title: 'Global CRM',
      description: 'Pipeline, orders, client intelligence, approvals, follow-ups, and revenue control.',
      icon: UsersRound,
      span: '',
      accent: 'default',
    },
    {
      title: 'AI Ads Manager',
      description: 'Google, Meta, TikTok, YouTube, retargeting, campaign insights, and creative testing.',
      icon: Megaphone,
      span: '',
      accent: 'default',
    },
    {
      title: 'Finance Gateway',
      description: 'Payments, ledgers, payouts, subscriptions, invoices, and financial command visibility.',
      icon: BadgeDollarSign,
      span: '',
      accent: 'default',
    },
    {
      title: 'Legal Architect',
      description: 'AI-guided policies, agreements, compliance packets, and approval-safe document suites.',
      icon: Scale,
      span: '',
      accent: 'default',
    },
    {
      title: 'Academy Hub',
      description: 'Knowledge base, training paths, community intelligence, and founder education.',
      icon: GraduationCap,
      span: '',
      accent: 'default',
    },
    {
      title: 'Startup Launchpad',
      description: 'Validation, pitch decks, GTM plans, investor readiness, and launch sequencing.',
      icon: Rocket,
      span: '',
      accent: 'default',
    },
    {
      title: 'Client Portal',
      description: 'Approvals, files, conversations, invoices, project status, and client-facing clarity.',
      icon: FileText,
      span: 'md:col-span-2',
      accent: 'default',
    },
  ],
  commandSignals: [
    { label: 'Client pipeline intelligence', state: 'Scanning', icon: Search },
    { label: 'Revenue system forecast', state: 'Optimized', icon: BarChart3 },
    { label: 'Workflow execution mesh', state: 'Live', icon: Cpu },
    { label: 'Risk and compliance guardrails', state: 'Protected', icon: ShieldCheck },
  ],
  modules: [
    { name: 'CRM', value: 82 },
    { name: 'Finance', value: 74 },
    { name: 'Ads', value: 65 },
    { name: 'Legal', value: 58 },
    { name: 'Content', value: 70 },
  ],
  checklist: [
    'Hero copy generated',
    'Offer stack configured',
    'Secure checkout attached',
    'WhatsApp nurture sequence live',
  ],
  funnel: [
    { stage: 'Visits', value: 100 },
    { stage: 'Leads', value: 46 },
    { stage: 'Customers', value: 18 },
  ],
  marketplaceCards: [
    {
      title: 'Founder Launchpad',
      description: 'Turn a raw idea into an organized offer, entity, brand, and launch plan.',
      icon: Rocket,
      size: 'lg',
    },
    {
      title: 'Asset Marketplace',
      description: 'Services, templates, and growth infrastructure from vetted partners.',
      icon: Store,
      size: 'sm',
    },
    {
      title: 'Strategic Partnerships',
      description: 'Route investor and collaboration opportunities through one hub.',
      icon: Handshake,
      size: 'sm',
    },
  ],
  statementFacts: [
    { label: 'Secure payments, native to every storefront', icon: CreditCard },
    { label: 'WhatsApp-first client conversations', icon: MessageSquare },
    { label: 'Built for emerging-market founders first', icon: Globe2 },
  ],
  footerColumns: [
    {
      title: 'Platform',
      links: [
        { label: 'Divisions', href: '#divisions' },
        { label: 'Marketplace', href: '#marketplace' },
        { label: 'Command Center', href: '#command-center' },
        { label: 'Pricing', href: '/pricing' },
      ],
    },
    {
      title: 'Company',
      links: [
        { label: 'Hire OGMJ BRANDS', href: '/agency' },
        { label: 'About', href: '/about' },
        { label: 'Contact', href: '/contact' },
        { label: 'Terms', href: '/terms' },
        { label: 'Privacy', href: '/privacy' },
      ],
    },
  ],
}

const EASE = [0.16, 1, 0.3, 1] as const

// Client-only (WebGL): loaded lazily off the critical path, never on the server.
const HeroNetworkScene = dynamic(() => import('@/components/three/HeroNetworkScene'), {
  ssr: false,
  loading: () => null,
})

const ServicesCoverflowScene = dynamic(() => import('@/components/three/ServicesCoverflowScene'), {
  ssr: false,
  loading: () => null,
})

const fadeInUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE } },
}

const staggerChildren: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08 } },
}

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(' ')
}

function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode
  className?: string
  delay?: number
}) {
  const prefersReduced = useReducedMotion()

  if (prefersReduced) {
    return <div className={className}>{children}</div>
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.7, delay, ease: EASE }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

function CountUp({ value, duration = 1.4 }: { value: string; duration?: number }) {
  const prefersReduced = useReducedMotion()
  const ref = useRef<HTMLSpanElement>(null)
  const isInView = useInView(ref, { once: true, margin: '-80px' })
  const match = value.match(/^(\D*)([\d,]*\.?\d+)(\D*)$/)
  const [display, setDisplay] = useState(match ? `${match[1]}0${match[3]}` : value)

  useEffect(() => {
    if (!match || prefersReduced || !isInView) return
    const [, prefix, numStr, suffix] = match
    const hasComma = numStr.includes(',')
    const decimals = numStr.includes('.') ? numStr.split('.')[1].length : 0
    const target = parseFloat(numStr.replace(/,/g, ''))

    const controls = animate(0, target, {
      duration,
      ease: EASE,
      onUpdate: (latest) => {
        const rounded = decimals ? latest.toFixed(decimals) : Math.round(latest).toString()
        const formatted = hasComma ? Number(rounded).toLocaleString() : rounded
        setDisplay(`${prefix}${formatted}${suffix}`)
      },
    })

    return () => controls.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInView, prefersReduced, duration, value])

  if (!match || prefersReduced) {
    return <span>{value}</span>
  }

  return <span ref={ref}>{display}</span>
}

function BentoCard({
  children,
  className,
  accent = 'default',
  image,
  imageAlt,
  imageTone = 'natural',
}: {
  children: React.ReactNode
  className?: string
  accent?: 'default' | 'feature' | 'glass'
  image?: string
  imageAlt?: string
  /** 'red' washes the photo in crimson and darkens the top so text above it stays readable. */
  imageTone?: 'natural' | 'red'
}) {
  return (
    <div
      className={cx(
        'glass-subtle group relative rounded-[1.75rem] p-1.5 ring-1 ring-white/10 transition-all duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] hover:ring-gold/30',
        accent === 'glass' && 'animate-glass-pulse',
        className,
      )}
    >
      <div
        className={cx(
          'relative flex h-full flex-col overflow-hidden rounded-[1.4rem] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]',
          image && imageTone === 'red' && 'min-h-60',
          accent === 'feature' ? 'glass-panel bg-linear-to-br from-crimson-900/45 via-white/3 to-gold-950/60' : 'glass-panel',
        )}
      >
        {image && imageTone === 'natural' && (
          <>
            <Image
              src={image}
              alt={imageAlt ?? ''}
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover opacity-45 transition-opacity duration-700 group-hover:opacity-60"
            />
            <div className="absolute inset-0 bg-linear-to-t from-obsidian-soft via-obsidian-soft/55 to-obsidian-soft/10" />
          </>
        )}
        {image && imageTone === 'red' && (
          <>
            <Image
              src={image}
              alt={imageAlt ?? ''}
              fill
              sizes="(min-width: 1024px) 34vw, (min-width: 768px) 50vw, 100vw"
              className="object-cover grayscale opacity-55 transition-[opacity,scale] duration-700 group-hover:scale-105 group-hover:opacity-75 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            />
            <div className="absolute inset-0 bg-crimson mix-blend-color" />
            {/* Multiply keeps bright photos deep red instead of pink. */}
            <div className="absolute inset-0 bg-crimson-800/45 mix-blend-multiply" />
            <div className="absolute inset-0 bg-linear-to-b from-obsidian-soft/95 via-obsidian-soft/65 to-obsidian-soft/25" />
          </>
        )}
        <div className="relative">{children}</div>
      </div>
    </div>
  )
}

function PillButton({
  href,
  children,
  tone = 'crimson',
}: {
  href: string
  children: React.ReactNode
  tone?: 'crimson' | 'gold'
}) {
  return (
    <Link
      href={href}
      className={cx(
        'group inline-flex h-12 items-center gap-3 rounded-full py-1 pl-6 pr-1.5 text-sm font-semibold transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold/60 active:scale-[0.98]',
        tone === 'gold'
          ? 'bg-linear-to-b from-gold-400 to-gold-700 text-ink-950 shadow-gold-glow hover:from-gold-300 hover:to-gold-600'
          : 'bg-crimson text-white shadow-crimson-glow hover:bg-crimson-500',
      )}
    >
      {children}
      <span className="flex size-9 items-center justify-center rounded-full bg-black/20 ring-1 ring-gold/40 transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
        <ArrowRight className="size-4" strokeWidth={2} />
      </span>
    </Link>
  )
}

function GhostButton({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex h-12 items-center justify-center rounded-full border border-white/15 px-7 text-sm font-bold text-content transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:border-gold/50 hover:text-gold active:scale-[0.98]"
    >
      {children}
    </Link>
  )
}

function TopNav({ navItems, primaryCta }: { navItems: NavItem[]; primaryCta: NavItem }) {
  const [open, setOpen] = useState(false)

  return (
    <header className="fixed inset-x-0 top-4 z-50 flex justify-center px-4">
      <nav
        className="flex h-14 w-full max-w-[1400px] items-center justify-between glass-bar rounded-full border px-4 shadow-[0_8px_30px_rgba(0,0,0,0.4)] sm:px-6"
        aria-label="Primary navigation"
      >
        <Wordmark size="sm" priority />

        <ul className="hidden items-center gap-8 lg:flex">
          {navItems.map((item) => (
            <li key={item.label}>
              <Link
                href={item.href}
                className="text-xs font-bold uppercase tracking-wide text-content-muted transition-colors hover:text-gold"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-3 lg:flex">
          <Link
            href="/login"
            aria-label="Account"
            className="flex size-9 items-center justify-center rounded-full border border-white/10 text-content-muted transition-colors hover:border-gold/40 hover:text-gold"
          >
            <CircleUserRound className="size-4" strokeWidth={1.5} />
          </Link>
          <PillButton href={primaryCta.href}>{primaryCta.label}</PillButton>
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open ? 'true' : 'false'}
          className="relative flex size-9 items-center justify-center lg:hidden"
        >
          <motion.span
            animate={open ? { rotate: 45, y: 0 } : { rotate: 0, y: -4 }}
            transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
            className="absolute h-[1.5px] w-5 bg-content"
          />
          <motion.span
            animate={open ? { rotate: -45, y: 0 } : { rotate: 0, y: 4 }}
            transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
            className="absolute h-[1.5px] w-5 bg-content"
          />
        </button>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 top-0 z-40 flex flex-col bg-obsidian/95 backdrop-blur-2xl lg:hidden"
          >
            <div className="flex h-20 items-center justify-end px-6">
              <span className="text-xs uppercase tracking-widest text-content-muted">Menu</span>
            </div>
            <ul className="flex flex-1 flex-col items-start justify-center gap-6 px-8">
              {[...navItems, { label: 'Account', href: '/login' }].map((item, index) => (
                <motion.li
                  key={item.label}
                  initial={{ opacity: 0, y: 32 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.1 + index * 0.06, ease: EASE }}
                >
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="text-3xl font-bold text-content"
                  >
                    {item.label}
                  </Link>
                </motion.li>
              ))}
              <motion.li
                initial={{ opacity: 0, y: 32 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.1 + navItems.length * 0.06, ease: EASE }}
                className="pt-4"
              >
                <PillButton href={primaryCta.href}>{primaryCta.label}</PillButton>
              </motion.li>
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}

function PulsePanel({
  pulse,
  metrics,
}: {
  pulse: PulsePoint[]
  metrics: { label: string; value: string; detail: string }[]
}) {
  return (
    <div className="relative">
      <BentoCard accent="glass" className="shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)]">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-content-muted">Business OS Pulse</p>
            <p className="mt-1 text-xl font-bold text-content">Revenue &amp; Automation</p>
          </div>
          <span className="flex items-center gap-1.5 rounded-full bg-gold/10 px-2.5 py-1 text-[11px] font-bold text-gold">
            <span className="size-1.5 rounded-full bg-gold" />
            Live
          </span>
        </div>

        <div className="mt-6 h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={pulse} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="pulseFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E1B854" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="#E1B854" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="month"
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 11 }}
              />
              <YAxis hide domain={[0, 100]} />
              <Tooltip
                cursor={{ stroke: 'rgba(255,255,255,0.15)' }}
                contentStyle={{
                  background: '#0E100F',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 12,
                  fontSize: 12,
                }}
                labelStyle={{ color: 'rgba(255,255,255,0.6)' }}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke="#E1B854"
                strokeWidth={2}
                fill="url(#pulseFill)"
                isAnimationActive
                animationDuration={1200}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </BentoCard>

      <motion.div
        initial="hidden"
        animate="visible"
        variants={staggerChildren}
        className="mt-4 grid grid-cols-2 gap-4"
      >
        {metrics.map((metric) => (
          <motion.div key={metric.label} variants={fadeInUp}>
            <BentoCard accent="glass">
              <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-content-muted">{metric.label}</p>
              <p className="mt-2 font-brand text-2xl font-semibold text-gold">
                <CountUp value={metric.value} />
              </p>
              <p className="mt-1 text-xs leading-5 text-content-muted">{metric.detail}</p>
            </BentoCard>
          </motion.div>
        ))}
      </motion.div>
    </div>
  )
}

function Hero({
  eyebrow,
  headline,
  accent,
  subtext,
  primaryCta,
  secondaryCta,
  pulse,
  metrics,
}: {
  eyebrow: string
  headline: string
  accent: string
  subtext: string
  primaryCta: NavItem
  secondaryCta: NavItem
  pulse: PulsePoint[]
  metrics: { label: string; value: string; detail: string }[]
}) {
  const prefersReduced = useReducedMotion()
  const webglSupported = useWebGLSupport()
  const mouseX = useMotionValue(0)
  const mouseY = useMotionValue(0)
  const smoothX = useSpring(mouseX, { stiffness: 60, damping: 20 })
  const smoothY = useSpring(mouseY, { stiffness: 60, damping: 20 })
  const rotateX = useTransform(smoothY, [-0.5, 0.5], [4, -4])
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-4, 4])

  return (
    <section
      className="relative flex min-h-dvh w-full flex-col justify-center overflow-hidden bg-obsidian px-4 pb-16 pt-24"
      onMouseMove={(event) => {
        if (prefersReduced) return
        const bounds = event.currentTarget.getBoundingClientRect()
        mouseX.set((event.clientX - bounds.left) / bounds.width - 0.5)
        mouseY.set((event.clientY - bounds.top) / bounds.height - 0.5)
      }}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <Image
          src="/site/service-business.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-60 grayscale"
        />
        {/* Wash the hero photo in OGMJ crimson. */}
        <div className="absolute inset-0 bg-crimson mix-blend-color" />
        <div className="absolute inset-0 bg-crimson-800/30 mix-blend-multiply" />
        <div className="absolute inset-0 bg-linear-to-r from-obsidian via-obsidian/60 to-obsidian/15" />
        <div className="absolute inset-0 bg-linear-to-t from-obsidian via-transparent to-obsidian/50" />
        {!prefersReduced && webglSupported === true && (
          <div className="absolute inset-0 opacity-70 mix-blend-screen">
            <SceneErrorBoundary>
              <HeroNetworkScene pointerX={smoothX} pointerY={smoothY} />
            </SceneErrorBoundary>
          </div>
        )}
        <div className="absolute -left-40 -top-40 size-[520px] rounded-full bg-gold/10 blur-[140px]" />
        <div className="absolute -bottom-40 right-0 size-[480px] rounded-full bg-crimson/20 blur-[140px]" />
        <div className="absolute right-1/3 top-0 size-[280px] rounded-full bg-heritage/10 blur-[120px]" />
      </div>

      <div className="relative z-10 mx-auto grid w-full max-w-[1400px] gap-14 lg:grid-cols-12 lg:items-center">
        <motion.div
          initial={prefersReduced ? false : 'hidden'}
          animate="visible"
          variants={staggerChildren}
          className="flex flex-col items-start gap-6 lg:col-span-7"
        >
          <motion.p
            variants={fadeInUp}
            className="rounded-full border border-gold/25 bg-gold/5 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.28em] text-gold"
          >
            {eyebrow}
          </motion.p>

          <motion.h1
            variants={fadeInUp}
            className="font-brand text-4xl font-semibold leading-[1.1] text-content sm:text-5xl lg:text-6xl"
          >
            <span className="block">{headline}</span>
            <span className="block bg-linear-to-r from-gold-300 via-gold to-gold-600 bg-clip-text text-transparent">{accent}</span>
          </motion.h1>

          <motion.p variants={fadeInUp} className="max-w-lg text-lg leading-8 text-content-muted">
            {subtext}
          </motion.p>

          <motion.div variants={fadeInUp} className="flex flex-col gap-4 pt-2 sm:flex-row sm:items-center">
            <PillButton href={primaryCta.href}>{primaryCta.label}</PillButton>
            <GhostButton href={secondaryCta.href}>{secondaryCta.label}</GhostButton>
          </motion.div>
        </motion.div>

        <motion.div
          style={prefersReduced ? undefined : { rotateX, rotateY, transformPerspective: 1000 }}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.2, ease: EASE }}
          className="relative lg:col-span-5"
        >
          <PulsePanel pulse={pulse} metrics={metrics} />
        </motion.div>
      </div>
    </section>
  )
}

function StatBand({ stats }: { stats: StatItem[] }) {
  const prefersReduced = useReducedMotion()

  return (
    <section className="border-t border-white/5 px-4 py-14 md:px-10">
      <motion.div
        initial={prefersReduced ? false : 'hidden'}
        whileInView="visible"
        viewport={{ once: true, margin: '-60px' }}
        variants={staggerChildren}
        className="mx-auto grid max-w-[1400px] grid-cols-2 divide-x divide-white/5 md:grid-cols-4"
      >
        {stats.map((stat) => (
          <motion.div
            key={stat.label}
            variants={fadeInUp}
            className="px-4 py-2 text-center first:pl-0 md:text-left md:first:pl-4"
          >
            <p className="font-brand text-3xl font-semibold text-gold md:text-4xl">
              <CountUp value={stat.value} />
            </p>
            <p className="mt-2 text-xs font-medium uppercase tracking-wide text-content-muted">{stat.label}</p>
          </motion.div>
        ))}
      </motion.div>
    </section>
  )
}

/** Photo behind each journey card, by title. The feature card keeps its own natural-colour photo. */
const DIVISION_PHOTOS: Record<string, string> = {
  'Business Formation': '/site/business-formation.jpg',
  'Brand Identity Studio': '/site/branding.jpg',
  'Website & Funnel Architect': '/site/web-funnel.jpg',
  'Automation Engine': '/site/capabilities.jpg',
  'Global CRM': '/site/crm-pipeline.jpg',
  'AI Ads Manager': '/site/social-marketing.jpg',
  'Finance Gateway': '/site/finance-payments.jpg',
  'Legal Architect': '/site/legal-signing.jpg',
  'Academy Hub': '/site/academy-workshop.jpg',
  'Startup Launchpad': '/site/startup-pitch.jpg',
  'Client Portal': '/site/client-portal.jpg',
}

/** Photo behind each smaller marketplace card, by title. */
const MARKETPLACE_PHOTOS: Record<string, string> = {
  'Asset Marketplace': '/site/asset-marketplace.jpg',
  'Strategic Partnerships': '/site/partnerships.jpg',
}

function DivisionsBento({ divisions }: { divisions: Division[] }) {
  const prefersReduced = useReducedMotion()

  return (
    <section id="divisions" className="border-t border-white/5 px-4 py-24 md:px-10 lg:py-32">
      <div className="mx-auto max-w-[1400px]">
        <Reveal className="max-w-2xl">
          <Eyebrow>The Journey — Chapter by Chapter</Eyebrow>
          <h2 className="font-brand font-semibold mt-4 text-3xl leading-tight text-content md:text-4xl">
            Every stage of your story, one system that already knows the plot.
          </h2>
          <p className="mt-6 text-base leading-7 text-content-muted">
            Day one you form the company. Week one you have a brand and a funnel. Month one the CRM is full and
            invoices are moving. Launch, brand, CRM, automation, finance, legal and learning — running on the same
            data instead of a dozen disconnected tools.
          </p>
        </Reveal>

        <motion.div
          initial={prefersReduced ? false : 'hidden'}
          whileInView="visible"
          viewport={{ once: true, margin: '-80px' }}
          variants={staggerChildren}
          className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-4"
        >
          {divisions.map((division) => {
            const Icon = division.icon

            return (
              <motion.div key={division.title} variants={fadeInUp} className={division.span}>
                <BentoCard
                  accent={division.accent}
                  className="h-full"
                  image={division.accent === 'feature' ? '/site/hero-woman.jpg' : DIVISION_PHOTOS[division.title]}
                  imageTone={division.accent === 'feature' ? 'natural' : 'red'}
                  imageAlt=""
                >
                  <Icon
                    className={cx('mb-6 size-7', division.accent === 'feature' ? 'text-gold' : 'text-content-muted')}
                    strokeWidth={1.5}
                  />
                  <h3 className="text-lg font-bold text-content">
                    {division.title}
                  </h3>
                  <p className="mt-3 text-sm leading-6 text-content-muted">{division.description}</p>
                </BentoCard>
              </motion.div>
            )
          })}
        </motion.div>
      </div>
    </section>
  )
}

function CommandCenterSplit({
  signals,
  modules,
}: {
  signals: CommandSignal[]
  modules: ModulePoint[]
}) {
  return (
    <section
      id="command-center"
      className="relative overflow-hidden border-t border-white/5 bg-obsidian-soft/40 px-4 py-24 md:px-10 lg:py-32"
    >
      <Image
        src="/site/documents-certs.jpg"
        alt=""
        fill
        sizes="100vw"
        className="object-cover opacity-50"
      />
      <div className="absolute inset-0 bg-linear-to-r from-obsidian-soft via-obsidian-soft/55 to-obsidian-soft/10" />
      <div className="relative mx-auto grid max-w-[1400px] gap-12 lg:grid-cols-2 lg:items-center">
        <Reveal>
          <Eyebrow>Command Center</Eyebrow>
          <h2 className="font-brand font-semibold mt-4 text-3xl leading-tight text-content md:text-4xl">
            See the whole business at once.
          </h2>
          <p className="mt-6 max-w-md text-base leading-7 text-content-muted">
            Revenue, pipeline, compliance, and automation status collapse into one live view, so decisions do not
            wait on five different logins.
          </p>
        </Reveal>

        <Reveal delay={0.1}>
          <BentoCard accent="glass">
            <div className="mb-6 flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-content-muted">Automation coverage</p>
              <span className="flex items-center gap-1.5 rounded-full bg-emerald/10 px-2.5 py-1 text-[11px] font-bold text-emerald-bright">
                <Cpu className="size-3" strokeWidth={1.5} />
                Live
              </span>
            </div>

            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={modules} barCategoryGap="28%">
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 11 }}
                  />
                  <YAxis hide domain={[0, 100]} />
                  <Tooltip
                    cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                    contentStyle={{
                      background: '#0E100F',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                    labelStyle={{ color: 'rgba(255,255,255,0.6)' }}
                  />
                  <Bar dataKey="value" fill="#5FA65F" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <ul className="mt-6 divide-y divide-white/5 border-t border-white/5">
              {signals.map((signal) => {
                const Icon = signal.icon

                return (
                  <li key={signal.label} className="flex items-center gap-3 py-3">
                    <Icon className="size-4 shrink-0 text-gold" strokeWidth={1.5} />
                    <span className="flex-1 text-sm font-medium text-content">{signal.label}</span>
                    <span className="text-xs font-bold uppercase tracking-wide text-content-muted">
                      {signal.state}
                    </span>
                  </li>
                )
              })}
            </ul>
          </BentoCard>
        </Reveal>
      </div>
    </section>
  )
}

function BuilderSplit({ checklist, funnel }: { checklist: string[]; funnel: FunnelPoint[] }) {
  const prefersReduced = useReducedMotion()

  return (
    <section className="relative overflow-hidden border-t border-white/5 px-4 py-24 md:px-10 lg:py-32">
      <Image
        src="/site/pricing.jpg"
        alt=""
        fill
        sizes="100vw"
        className="object-cover opacity-50"
      />
      <div className="absolute inset-0 bg-linear-to-l from-obsidian via-obsidian/55 to-obsidian/15" />
      <div className="relative mx-auto grid max-w-[1400px] gap-12 lg:grid-cols-2 lg:items-center">
        <Reveal className="order-2 lg:order-1">
          <BentoCard accent="glass">
            <p className="mb-6 text-xs font-bold uppercase tracking-[0.2em] text-content-muted">Visit to customer</p>

            <div className="h-32 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={funnel} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }}>
                  <XAxis type="number" hide domain={[0, 100]} />
                  <YAxis
                    type="category"
                    dataKey="stage"
                    axisLine={false}
                    tickLine={false}
                    width={80}
                    tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 12 }}
                  />
                  <Bar dataKey="value" fill="#E1B854" radius={[0, 6, 6, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <ul className="mt-6 space-y-3">
              {checklist.map((item, index) => (
                <motion.li
                  key={item}
                  initial={prefersReduced ? false : { opacity: 0, x: -12 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: index * 0.1, ease: EASE }}
                  className="flex items-center gap-3 text-sm font-medium text-content-muted"
                >
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-bright" strokeWidth={1.5} />
                  {item}
                </motion.li>
              ))}
            </ul>
          </BentoCard>
        </Reveal>

        <Reveal delay={0.1} className="order-1 lg:order-2">
          <h2 className="font-brand font-semibold text-3xl leading-tight text-content md:text-4xl">
            Websites that convert, not just render.
          </h2>
          <p className="mt-6 max-w-md text-base leading-7 text-content-muted">
            One prompt turns a business idea into a live site, a funnel, and a checkout, wired into the same CRM as
            everything else.
          </p>
        </Reveal>
      </div>
    </section>
  )
}

function MarketplaceCluster({ cards }: { cards: MarketplaceCard[] }) {
  return (
    <section id="marketplace" className="border-t border-white/5 px-4 py-24 md:px-10 lg:py-32">
      <div className="mx-auto max-w-[1400px]">
        <Reveal className="max-w-2xl">
          <h2 className="font-brand font-semibold text-3xl leading-tight text-content md:text-4xl">
            Where founders find what is next.
          </h2>
        </Reveal>

        <div className="mt-14 grid gap-5 lg:grid-cols-3 lg:grid-rows-2">
          {cards.map((card, index) => {
            const Icon = card.icon

            return (
              <Reveal
                key={card.title}
                delay={index * 0.08}
                className={card.size === 'lg' ? 'lg:col-span-2 lg:row-span-2' : ''}
              >
                <BentoCard
                  accent={card.size === 'lg' ? 'feature' : 'default'}
                  className="h-full"
                  image={card.size === 'lg' ? '/site/service-designer.jpg' : MARKETPLACE_PHOTOS[card.title]}
                  imageTone={card.size === 'lg' ? 'natural' : 'red'}
                  imageAlt=""
                >
                  <Icon className="mb-6 size-7 text-gold" strokeWidth={1.5} />
                  <h3 className="text-xl font-bold text-content">{card.title}</h3>
                  <p className="mt-3 max-w-sm text-sm leading-6 text-content-muted">{card.description}</p>
                </BentoCard>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}

const SERVICE_PHOTOS = [
  {
    src: '/site/service-business.jpg',
    title: 'Business Operations',
    enquiry: 'ai-automation',
    description: 'Run registration, compliance, and day-to-day operations from one command layer.',
  },
  {
    src: '/site/branding.jpg',
    title: 'Branding',
    enquiry: 'brand-development',
    description: 'Identity systems, brand guidelines, and creative direction built for global markets.',
  },
  {
    src: '/site/capabilities.jpg',
    title: 'Analytics & Automation',
    enquiry: 'ai-automation',
    description: 'Live dashboards and AI-assisted workflows that turn activity into decisions.',
  },
  {
    src: '/site/launch-plan.jpg',
    title: 'Launch',
    enquiry: 'social-digital-marketing',
    description: 'Go-to-market strategy, positioning, and a launch sequence that ships on time.',
  },
  {
    src: '/site/support.jpg',
    title: 'Support',
    enquiry: 'growth-audit',
    description: 'A dedicated team on call for every stage, from onboarding to scale.',
  },
  {
    src: '/site/dashboard.jpg',
    title: 'Track Everything',
    enquiry: 'ai-automation',
    description: 'Revenue, pipeline, and team performance visible in real time, no spreadsheets.',
  },
] as const

const SERVICE_WHATSAPP = `https://wa.me/${SITE.whatsapp.replace(/[^\d]/g, '')}`

// "Start this service" opens the agency enquiry form with the matching service
// already picked (the form reads #enquiry-<id>); "Ask on WhatsApp" opens a chat
// that names the service.
function ServiceActions({ title, enquiry, align = 'start' }: { title: string; enquiry: string; align?: 'start' | 'center' }) {
  return (
    <div className={`flex flex-wrap items-center gap-3 ${align === 'center' ? 'justify-center' : ''}`}>
      <Link
        href={`/agency#enquiry-${enquiry}`}
        className="group/cta inline-flex h-10 items-center gap-2 rounded-full bg-crimson px-5 text-sm font-semibold text-white transition-colors hover:bg-crimson-500"
      >
        Start this service
        <ArrowRight className="size-4 transition-transform group-hover/cta:translate-x-0.5" />
      </Link>
      <a
        href={`${SERVICE_WHATSAPP}?text=${encodeURIComponent(`Hi OGMJ BRANDS, I'd like to talk about ${title}.`)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-10 items-center gap-2 rounded-full border border-white/15 bg-obsidian/40 px-5 text-sm font-semibold text-content backdrop-blur-md transition-colors hover:border-gold/50 hover:text-gold"
      >
        <MessageCircle className="size-4" />
        Ask on WhatsApp
      </a>
    </div>
  )
}

function ServicesShowcase() {
  const prefersReduced = useReducedMotion()
  const webglSupported = useWebGLSupport()
  const [sceneFailed, setSceneFailed] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const active = SERVICE_PHOTOS[activeIndex]
  // Without WebGL (or after the scene fails) show the static photo grid that
  // reduced-motion visitors already get, instead of an empty 3D stage.
  const showStaticGrid = prefersReduced || webglSupported === false || sceneFailed

  function goTo(delta: number) {
    setActiveIndex((prev) => (prev + delta + SERVICE_PHOTOS.length) % SERVICE_PHOTOS.length)
  }

  return (
    <section id="services" className="border-t border-white/5 px-4 py-24 md:px-10 lg:py-32">
      <div className="mx-auto max-w-[1400px]">
        <Reveal className="max-w-2xl">
          <Eyebrow>Services</Eyebrow>
          <h2 className="font-brand font-semibold mt-4 text-3xl leading-tight text-content md:text-4xl">
            Everything a founder needs to look, and run, like the real thing.
          </h2>
        </Reveal>

        {showStaticGrid ? (
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {SERVICE_PHOTOS.map((service, index) => (
              <Reveal key={service.title} delay={index * 0.06}>
                <div className="group relative aspect-4/5 overflow-hidden rounded-3xl border border-white/10">
                  <Image
                    src={service.src}
                    alt={service.title}
                    fill
                    sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                    className="object-cover transition duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-linear-to-t from-obsidian via-obsidian/20 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-6">
                    <h3 className="text-lg font-bold text-content">{service.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-content-muted">{service.description}</p>
                    <div className="mt-4">
                      <ServiceActions title={service.title} enquiry={service.enquiry} />
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        ) : (
          <div className="mt-14">
            <div className="relative h-[420px] select-none sm:h-[480px] lg:h-[560px]">
              {webglSupported === true && (
                <SceneErrorBoundary onError={() => setSceneFailed(true)}>
                  <ServicesCoverflowScene photos={SERVICE_PHOTOS} activeIndex={activeIndex} onSelect={setActiveIndex} />
                </SceneErrorBoundary>
              )}
            </div>

            <div className="mt-4 flex flex-col items-center gap-6 text-center">
              <AnimatePresence mode="wait">
                <motion.div
                  key={active.title}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25, ease: EASE }}
                  className="max-w-lg"
                >
                  <h3 className="text-xl font-bold text-content">{active.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-content-muted">{active.description}</p>
                  <div className="mt-5">
                    <ServiceActions title={active.title} enquiry={active.enquiry} align="center" />
                  </div>
                </motion.div>
              </AnimatePresence>

              <div className="flex items-center gap-5">
                <button
                  type="button"
                  onClick={() => goTo(-1)}
                  aria-label="Previous service"
                  className="flex size-9 items-center justify-center rounded-full border border-white/10 text-content-muted transition hover:border-gold/40 hover:text-gold"
                >
                  <ChevronLeft className="size-4" />
                </button>

                <div className="flex items-center gap-2">
                  {SERVICE_PHOTOS.map((service, index) => (
                    <button
                      key={service.title}
                      type="button"
                      onClick={() => setActiveIndex(index)}
                      aria-label={`Show ${service.title}`}
                      className={`h-1.5 rounded-full transition-all ${
                        index === activeIndex ? 'w-6 bg-gold' : 'w-1.5 bg-white/20 hover:bg-white/40'
                      }`}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => goTo(1)}
                  aria-label="Next service"
                  className="flex size-9 items-center justify-center rounded-full border border-white/10 text-content-muted transition hover:border-gold/40 hover:text-gold"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

const TESTIMONIAL_PHOTOS: Record<string, string> = {
  MS: '/site/testimonial-2.jpg',
  AM: '/site/testimonial-1.jpg',
  JO: '/site/testimonial-3.jpg',
}

function TestimonialsSection() {
  // Only founder-verified testimonials are shown; the section hides itself otherwise.
  const testimonials = getPublicTestimonials()
  if (testimonials.length === 0) return null

  return (
    <section id="testimonials" className="border-t border-white/5 bg-obsidian-soft/40 px-4 py-24 md:px-10 lg:py-32">
      <div className="mx-auto max-w-[1400px]">
        <Reveal className="max-w-2xl">
          <Eyebrow>Testimonials</Eyebrow>
          <h2 className="font-brand font-semibold mt-4 text-3xl leading-tight text-content md:text-4xl">
            Founders who moved faster with OGMJ.
          </h2>
        </Reveal>

        <div className="mt-14 grid gap-6 lg:grid-cols-3">
          {testimonials.map((testimonial, index) => (
            <Reveal key={testimonial.name} delay={index * 0.08}>
              <BentoCard className="h-full">
                <p className="text-base leading-7 text-content-muted">&ldquo;{testimonial.quote}&rdquo;</p>
                <div className="mt-6 flex items-center gap-3">
                  <div className="relative size-11 shrink-0 overflow-hidden rounded-full border border-white/10">
                    <Image
                      src={TESTIMONIAL_PHOTOS[testimonial.initials] || '/site/testimonial-1.jpg'}
                      alt={testimonial.name}
                      fill
                      sizes="44px"
                      className="object-cover"
                    />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-content">{testimonial.name}</p>
                    <p className="text-xs text-content-muted">{testimonial.role}, {testimonial.company}</p>
                  </div>
                </div>
              </BentoCard>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

function StatementBand({ facts }: { facts: FactItem[] }) {
  return (
    <section className="relative isolate overflow-hidden border-t border-white/5 bg-obsidian-soft/40 px-4 py-24 md:px-10 lg:py-32">
      {/* Red-washed dashboard photo, faded to the left so the text stays readable. */}
      <Image
        src="/site/dashboard.jpg"
        alt=""
        fill
        sizes="100vw"
        className="-z-10 object-cover object-right grayscale opacity-50"
      />
      <div className="absolute inset-0 -z-10 bg-crimson mix-blend-color" />
      <div className="absolute inset-0 -z-10 bg-linear-to-r from-obsidian via-obsidian/85 to-obsidian/30" />
      <div className="mx-auto max-w-[1400px]">
        <Reveal className="max-w-3xl">
          <h2 className="font-brand font-semibold text-3xl leading-tight text-content md:text-4xl">
            Twelve tools. One workspace.
          </h2>
          <p className="mt-6 text-lg leading-8 text-content-muted">
            Most founders stitch together a website builder, a CRM, an ads dashboard, a payment processor, and a
            compliance folder just to run one business. OGMJ replaces the stitching with a single operating layer,
            so every department reads the same data and moves on the same day.
          </p>
        </Reveal>

        <Reveal
          delay={0.1}
          className="mt-12 flex flex-col gap-6 border-t border-white/5 pt-10 sm:flex-row sm:flex-wrap sm:gap-10"
        >
          {facts.map((fact) => {
            const Icon = fact.icon

            return (
              <div key={fact.label} className="flex items-center gap-3">
                <Icon className="size-5 text-gold" strokeWidth={1.5} />
                <span className="text-sm font-semibold text-content-muted">{fact.label}</span>
              </div>
            )
          })}
        </Reveal>
      </div>
    </section>
  )
}

function InvestorBanner() {
  return (
    <section id="investors" className="px-4 py-20 md:px-10">
      <Reveal className="relative mx-auto flex max-w-[1400px] flex-col gap-8 overflow-hidden rounded-4xl border border-white/10 p-10 md:flex-row md:items-center md:justify-between">
        <Image
          src="/site/cta-bg.jpg"
          alt=""
          fill
          sizes="(min-width: 1400px) 1400px, 100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-linear-to-r from-obsidian via-obsidian/80 to-obsidian/50" />
        <h2 className="font-brand font-semibold relative max-w-xl text-2xl leading-tight text-content md:text-[2.5rem]">
          Track the business from idea to scale.
        </h2>
        <div className="relative">
          <PillButton href="/contact" tone="gold">Request Access</PillButton>
        </div>
      </Reveal>
    </section>
  )
}

function Footer({ columns }: { columns: FooterColumn[] }) {
  return (
    <footer className="border-t border-white/5 px-4 py-20 md:px-10 lg:py-24">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-12 md:flex-row md:justify-between">
        <div className="max-w-sm">
          <Wordmark size="md" tagline="Business OS" />
          <p className="mt-4 text-sm leading-7 text-content-muted">
            The operating system African and global founders use to launch, run, and grow a business without
            stitching together a dozen tools.
          </p>
        </div>

        <nav className="grid grid-cols-2 gap-10" aria-label="Footer navigation">
          {columns.map((column) => (
            <div key={column.title} className="flex flex-col gap-3">
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-content-muted">{column.title}</h3>
              {column.links.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className="text-sm text-content-muted transition-colors hover:text-content"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
      </div>

      <div className="mx-auto mt-16 max-w-[1400px] border-t border-white/5 pt-8 text-xs text-content-muted/70">
        Copyright {new Date().getFullYear()} OGMJ Brands. All rights reserved.
      </div>
    </footer>
  )
}

function PathwaysBand() {
  const paths = [
    {
      eyebrow: 'For platform users',
      title: 'Explore OGMJ Business OS',
      description: 'Run and grow your business with CRM, website builder, automation and AI in one operating system.',
      href: '#divisions',
      cta: 'Explore the platform',
      tone: 'crimson' as const,
      image: '/site/dashboard.jpg',
    },
    {
      eyebrow: 'For businesses seeking professional services',
      title: 'Hire OGMJ BRANDS',
      description: 'Our agency team builds your brand, website, content and marketing for you. Start with a free Growth Audit.',
      href: '/agency',
      cta: 'Hire OGMJ BRANDS',
      tone: 'gold' as const,
      image: '/site/process-strategy.jpg',
    },
  ]

  return (
    <section aria-label="Choose your path" className="relative z-10 px-4 pb-8 md:px-10">
      <div className="mx-auto grid max-w-[1400px] gap-5 md:grid-cols-2">
        {paths.map((path) => (
          <Link
            key={path.title}
            href={path.href}
            className={cx(
              'group relative isolate flex flex-col justify-between gap-6 overflow-hidden rounded-[2rem] border bg-white/3 p-7 transition-colors duration-500 sm:flex-row sm:items-center',
              path.tone === 'gold' ? 'border-gold/25 hover:border-gold/60' : 'border-crimson/40 hover:border-crimson-400/70',
            )}
          >
            {/* Red-washed photo, faded behind the text. */}
            <Image
              src={path.image}
              alt=""
              fill
              sizes="(min-width: 768px) 50vw, 100vw"
              className="-z-10 object-cover object-right grayscale opacity-50 transition-[scale] duration-700 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            />
            <div className="absolute inset-0 -z-10 bg-crimson mix-blend-color" />
            <div className="absolute inset-0 -z-10 bg-linear-to-r from-obsidian via-obsidian/85 to-obsidian/35" />
            <div>
              <p className={cx('text-xs font-bold uppercase tracking-[0.2em]', path.tone === 'gold' ? 'text-gold' : 'text-crimson-400')}>
                {path.eyebrow}
              </p>
              <p className="mt-2 text-2xl font-bold text-content">{path.title}</p>
              <p className="mt-2 max-w-md text-sm leading-6 text-content-muted">{path.description}</p>
            </div>
            <span
              className={cx(
                'inline-flex shrink-0 items-center gap-2 text-sm font-bold transition-transform duration-500 group-hover:translate-x-1',
                path.tone === 'gold' ? 'text-gold' : 'text-crimson-400',
              )}
            >
              {path.cta} <ArrowRight className="size-4" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}

export default function Home() {
  return (
    <div
      className={`${dmSans.variable} relative isolate min-h-screen bg-obsidian font-(family-name:--font-dm-sans) text-content`}
    >
      {/* Red-washed studio photo behind the sections below the hero. */}
      <RedPhotoBackdrop src="/site/branding.jpg" position="60% 35%" />
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-60 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(0,0,0,0.55)_100%)]"
      />

      <TopNav navItems={content.navItems} primaryCta={content.primaryCta} />

      <Hero
        eyebrow={content.hero.eyebrow}
        headline={content.hero.headline}
        accent={content.hero.accent}
        subtext={content.hero.subtext}
        primaryCta={content.primaryCta}
        secondaryCta={content.secondaryCta}
        pulse={content.pulse}
        metrics={content.metrics}
      />

      <PathwaysBand />
      <StatBand stats={content.stats} />
      <DivisionsBento divisions={content.divisions} />
      <CommandCenterSplit signals={content.commandSignals} modules={content.modules} />
      <BuilderSplit checklist={content.checklist} funnel={content.funnel} />
      <MarketplaceCluster cards={content.marketplaceCards} />
      <ServicesShowcase />
      <TestimonialsSection />
      <StatementBand facts={content.statementFacts} />
      <InvestorBanner />
      <Footer columns={content.footerColumns} />
    </div>
  )
}


