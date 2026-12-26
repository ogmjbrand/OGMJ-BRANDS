"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import {
  AlertCircle,
  BarChart3,
  BrainCircuit,
  Briefcase,
  Globe2,
  Layers,
  Mail,
  MessageCircle,
  Package,
  Plus,
  Trophy,
  UserPlus,
  Users,
  Video,
  Wallet,
  Workflow,
} from 'lucide-react';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import { useFeatureFlags } from '@/lib/hooks';
import { listContacts, listDeals, listPipelineStages } from '@/lib/services/crm';
import { getRevenueData } from '@/lib/services/analytics.service';
import { getWebsites, type Website } from '@/lib/services/builder.service';
import { listActivity, type ActivityEntry } from '@/lib/services/team.service';
import { MetricCard, ModuleCard, SectionPanel } from '@/components/dashboard/EmpireCards';
import { OnboardingChecklist } from '@/components/dashboard/OnboardingChecklist';
import { brandButtonClasses } from '@/components/brand/BrandButton';

interface TopDeal {
  id: string;
  title: string;
  value: number;
  currency: string;
  status: string;
  stageName: string | null;
}

interface DashboardMetrics {
  totalContacts: number;
  openDeals: number;
  /** null when deals couldn't be loaded, so the tile says so instead of 0. */
  pipelineValue: number | null;
  /** Open deals in another currency, left out of pipelineValue. */
  otherCurrencyDeals: number;
  /** null when revenue couldn't be loaded, so the tile says so instead of 0. */
  revenue12m: number | null;
  otherCurrencyRevenue: number;
  winRate: number;
  closedDeals: number;
  revenueData: Array<{ month: string; amount: number }>;
  pipelineData: Array<{ name: string; value: number }>;
  topDeals: TopDeal[];
  websites: Website[];
  recentActivities: ActivityEntry[];
}

// Chart colours from the brand palette (tailwind.config.js: gold, crimson, ink).
const CHART = {
  gold: '#E1B854',
  grid: 'rgba(225,184,84,0.10)',
  axis: 'rgba(245,245,244,0.45)',
  tooltipBg: '#0E100F',
  tooltipBorder: '1px solid rgba(225,184,84,0.3)',
};

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en', {
      style: 'currency',
      currency,
      notation: amount >= 100000 ? 'compact' : 'standard',
      maximumFractionDigits: amount >= 100000 ? 1 : 0,
    }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString()}`;
  }
}

function greeting(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diffMs / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

function describeActivity(activity: ActivityEntry): string {
  const actorName = activity.actor?.name || activity.actor?.email || 'Someone';
  const entity = activity.entity_name ? ` "${activity.entity_name}"` : '';
  return `${actorName} ${activity.action.replace(/_/g, ' ')}${entity}`;
}

// listDeals returns one page at a time. Read every page so the totals cover
// all deals, not just the newest 100. The cap only guards against a runaway
// loop; at 100 per page it allows 5,000 deals.
const DEALS_PAGE_SIZE = 100;
const DEALS_MAX_PAGES = 50;

async function loadAllDeals(businessId: string): Promise<{ deals: any[]; complete: boolean } | null> {
  const deals: any[] = [];
  for (let page = 1; page <= DEALS_MAX_PAGES; page++) {
    const result = await listDeals(businessId, { page, pageSize: DEALS_PAGE_SIZE });
    if (!result.success || !result.data) return null;
    deals.push(...result.data.items);
    if (!result.data.hasNextPage) return { deals, complete: true };
  }
  return { deals, complete: false };
}

const WEBSITE_STATUS_STYLE: Record<Website['status'], string> = {
  published: 'border-emerald/30 bg-emerald-deep text-emerald-bright',
  draft: 'border-gold/30 bg-gold/10 text-gold',
  archived: 'border-white/10 bg-white/5 text-stone-400',
};

function EmptyState({ text, href, cta }: { text: string; href?: string; cta?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-gold/15 px-4 py-10 text-center">
      <p className="text-sm text-stone-400">{text}</p>
      {href && cta ? (
        <Link href={href} className="text-sm font-semibold text-gold hover:text-white">
          {cta}
        </Link>
      ) : null}
    </div>
  );
}

export default function DashboardPage() {
  const { currentBusiness, user } = useBusinessContext();
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!currentBusiness) return;

    async function loadDashboardMetrics() {
      if (!currentBusiness) return;

      const businessId = currentBusiness.id;
      const businessCurrency = currentBusiness.currency || 'NGN';
      try {
        setLoading(true);
        setError(null);

        const [contactsResult, dealsResult, stagesResult, revenueResult, websitesResult, activityResult] = await Promise.all([
          listContacts(businessId, { pageSize: 1 }),
          loadAllDeals(businessId),
          listPipelineStages(businessId),
          getRevenueData(businessId, '1y', businessCurrency),
          getWebsites(businessId),
          listActivity(businessId, 5),
        ]);

        // Contact count comes from the query's exact count, not the size of
        // one page, so it stays right past the first page of contacts.
        const totalContacts = contactsResult.success && contactsResult.data ? contactsResult.data.total : 0;
        const dealsList: any[] = dealsResult ? dealsResult.deals : [];
        if (dealsResult && !dealsResult.complete) {
          console.warn(`Dashboard: more than ${DEALS_PAGE_SIZE * DEALS_MAX_PAGES} deals; totals cover the newest only.`);
        }
        // A deal with no currency recorded counts as the business's own.
        const inBusinessCurrency = (d: any) => !d.currency || d.currency === businessCurrency;

        const openDealsList = dealsList.filter((d) => d.status !== 'won' && d.status !== 'lost');
        const wonDeals = dealsList.filter((d) => d.status === 'won').length;
        const lostDeals = dealsList.filter((d) => d.status === 'lost').length;
        const closedDeals = wonDeals + lostDeals;
        // Win rate counts closed deals only; an open deal is neither a win nor a loss yet.
        const winRate = closedDeals > 0 ? Math.round((wonDeals / closedDeals) * 100) : 0;
        // Money is only added up within one currency; deals in another
        // currency are counted separately and named under the tile.
        const pipelineValue = dealsResult
          ? openDealsList.filter(inBusinessCurrency).reduce((sum, d) => sum + (d.value || 0), 0)
          : null;
        const otherCurrencyDeals = openDealsList.filter((d) => !inBusinessCurrency(d)).length;

        // Revenue: completed transactions + won deals over the last 12 months,
        // in the business currency, from the same endpoint the Analytics page
        // uses. null means it failed to load; 0 means none recorded.
        const revenueOk = revenueResult.success && revenueResult.data;
        const revenue12m = revenueOk ? revenueResult.data!.total : null;
        const revenueData = revenueOk ? revenueResult.data!.monthlyBreakdown : [];
        const otherCurrencyRevenue = revenueOk ? revenueResult.data!.otherCurrencyCount ?? 0 : 0;

        const stages = stagesResult.success && stagesResult.data ? stagesResult.data.stages : [];
        const stageName = new Map<string, string>(stages.map((stage) => [stage.id, stage.name] as [string, string]));
        const pipelineData = stages.map((stage) => ({
          name: stage.name,
          value: openDealsList.filter((d) => d.stage_id === stage.id).length,
        }));

        // Deals in the business currency first, then by value. Each deal keeps
        // its own currency, so a USD deal is never shown as naira.
        const topDeals: TopDeal[] = [...openDealsList]
          .sort((a, b) =>
            Number(inBusinessCurrency(b)) - Number(inBusinessCurrency(a)) || (b.value || 0) - (a.value || 0))
          .slice(0, 5)
          .map((deal) => ({
            id: deal.id,
            title: deal.title,
            value: deal.value || 0,
            currency: deal.currency || businessCurrency,
            status: deal.status,
            stageName: (deal.stage_id && stageName.get(deal.stage_id)) || deal.stage || null,
          }));

        const websites = websitesResult.success && websitesResult.data
          ? [...websitesResult.data]
              .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
              .slice(0, 4)
          : [];

        // Recent activity — real entries from activity_logs. Empty means none
        // logged yet, not a failed load; the empty state says so.
        const recentActivities = activityResult.success && activityResult.data ? activityResult.data : [];

        setMetrics({
          totalContacts,
          openDeals: openDealsList.length,
          pipelineValue,
          otherCurrencyDeals,
          revenue12m,
          otherCurrencyRevenue,
          winRate,
          closedDeals,
          revenueData,
          pipelineData,
          topDeals,
          websites,
          recentActivities,
        });
      } catch (err) {
        console.error('Failed to load dashboard metrics:', err);
        setError('Failed to load dashboard data');
      } finally {
        setLoading(false);
      }
    }

    loadDashboardMetrics();
  }, [currentBusiness]);

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
        <div className="animate-pulse space-y-6">
          <div className="h-36 rounded-[1.5rem] glass-panel" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-40 rounded-[1.5rem] glass-panel" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-crimson/40 bg-crimson-950/60 p-6 text-crimson-200">
        <AlertCircle className="h-5 w-5" />
        {error}
      </div>
    );
  }

  if (!metrics) {
    return null;
  }

  const currency = currentBusiness?.currency || 'NGN';
  const firstName = user?.full_name?.split(' ')[0];
  const now = new Date();

  return (
    <div className="space-y-8">
      {/* Welcome */}
      <section className="relative overflow-hidden glass-panel rounded-[1.5rem] bg-[radial-gradient(60%_80%_at_0%_0%,rgba(149,27,26,0.35),transparent_60%),radial-gradient(40%_60%_at_100%_0%,rgba(225,184,84,0.14),transparent_70%)] p-6 sm:p-8">
        <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-gold/60 to-transparent" />
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-gold">
              {now.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
            <h1 className="mt-3 font-brand text-3xl font-semibold text-white sm:text-4xl">
              {greeting(now)}{firstName ? `, ${firstName}` : ''}
            </h1>
            <p className="mt-2 text-base text-stone-300">
              {currentBusiness?.name ? `Here is where ${currentBusiness.name} stands today.` : 'Here is where your business stands today.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/dashboard/builder" className={brandButtonClasses('primary', 'md')}>
              <Plus className="h-4 w-4" />
              New website
            </Link>
            <Link href="/dashboard/crm/contacts" className={brandButtonClasses('ghost', 'md')}>
              <UserPlus className="h-4 w-4" />
              Add contact
            </Link>
          </div>
        </div>
      </section>

      {currentBusiness && <OnboardingChecklist businessId={currentBusiness.id} />}

      {/* Stat tiles — every figure is read from the business's own data. */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Revenue, last 12 months"
          index={0}
          value={metrics.revenue12m === null ? '—' : formatMoney(metrics.revenue12m, currency)}
          description={
            metrics.revenue12m === null
              ? "Couldn't load revenue right now"
              : metrics.otherCurrencyRevenue > 0
                ? `Completed payments and won deals in ${currency}; ${metrics.otherCurrencyRevenue} in other currencies not included`
                : 'Completed payments and won deals'
          }
          icon={Wallet}
          accent="gold"
        />
        <MetricCard
          title="Open pipeline"
          index={1}
          value={metrics.pipelineValue === null ? '—' : formatMoney(metrics.pipelineValue, currency)}
          description={
            metrics.pipelineValue === null
              ? "Couldn't load deals right now"
              : metrics.otherCurrencyDeals > 0
                ? `${metrics.openDeals} open; ${metrics.otherCurrencyDeals} in other currencies not included`
                : `${metrics.openDeals} open ${metrics.openDeals === 1 ? 'deal' : 'deals'}`
          }
          icon={Briefcase}
          accent="crimson"
        />
        <MetricCard
          title="Contacts"
          index={2}
          value={metrics.totalContacts.toLocaleString()}
          description="People and companies in your CRM"
          icon={Users}
          accent="slate"
        />
        <MetricCard
          title="Win rate"
          index={3}
          value={metrics.closedDeals > 0 ? `${metrics.winRate}%` : '—'}
          description={
            metrics.pipelineValue === null
              ? "Couldn't load deals right now"
              : metrics.closedDeals > 0 ? `Of ${metrics.closedDeals} closed deals` : 'Shows once a deal is won or lost'
          }
          icon={Trophy}
          accent="emerald"
        />
      </div>

      {/* Analytics + brand projects */}
      <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
        <SectionPanel title="Revenue" subtitle="Last 12 months, by month" actionLabel="Open analytics" actionHref="/dashboard/analytics">
          {metrics.revenue12m === null ? (
            <EmptyState text="Revenue couldn't be loaded right now. Try refreshing the page." />
          ) : metrics.revenueData.length === 0 || metrics.revenue12m === 0 ? (
            <EmptyState text="No revenue recorded yet. Completed payments and won deals show here." href="/dashboard/crm/deals" cta="Open deals" />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={metrics.revenueData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="dashRevenueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={CHART.gold} stopOpacity={0.4} />
                    <stop offset="100%" stopColor={CHART.gold} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} vertical={false} />
                <XAxis dataKey="month" stroke={CHART.axis} tickLine={false} axisLine={false} fontSize={12} />
                <YAxis stroke={CHART.axis} tickLine={false} axisLine={false} fontSize={12} width={64}
                  tickFormatter={(v) => formatMoney(Number(v), currency)} />
                <Tooltip
                  formatter={(v) => formatMoney(Number(v), currency)}
                  contentStyle={{ backgroundColor: CHART.tooltipBg, border: CHART.tooltipBorder, borderRadius: 12 }}
                  labelStyle={{ color: CHART.gold }}
                />
                <Area type="monotone" dataKey="amount" name="Revenue" stroke={CHART.gold} strokeWidth={2.5} fill="url(#dashRevenueFill)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </SectionPanel>

        <SectionPanel title="Brand projects" subtitle="Your most recent websites" actionLabel="All websites" actionHref="/dashboard/builder">
          {metrics.websites.length === 0 ? (
            <EmptyState text="No websites yet." href="/dashboard/builder" cta="Build your first website" />
          ) : (
            <ul className="space-y-3">
              {metrics.websites.map((site) => (
                <li key={site.id}>
                  <Link
                    href="/dashboard/builder"
                    className="flex items-center gap-3 glass-subtle rounded-2xl p-3 transition hover:border-gold/40"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold">
                      <Globe2 className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white">{site.name}</p>
                      <p className="text-xs text-stone-500">
                        {site.pages ?? 0} {site.pages === 1 ? 'page' : 'pages'} · updated {formatRelativeTime(site.updatedAt)}
                      </p>
                    </div>
                    <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] ${WEBSITE_STATUS_STYLE[site.status] ?? WEBSITE_STATUS_STYLE.draft}`}>
                      {site.status}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionPanel>
      </div>

      {/* AI tools + pipeline */}
      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <SectionPanel title="AI tools" subtitle="Create, launch and automate from one place">
          <div className="grid gap-3 sm:grid-cols-2">
            <ModuleCard title="AI assistant" description="Campaign ideas, copy and next steps" icon={BrainCircuit} href="/dashboard/ai" badge="AI" />
            <ModuleCard title="Video studio" description="Make and publish brand videos" icon={Video} href="/dashboard/videos" />
            <ModuleCard title="Website builder" description="Pages, funnels and offers" icon={Layers} href="/dashboard/builder" />
            <ModuleCard title="Automation" description="Workflows, reminders and actions" icon={Workflow} href="/dashboard/workflows" />
          </div>
        </SectionPanel>

        <SectionPanel title="Pipeline by stage" subtitle="Open deals in each stage" actionLabel="Open deals" actionHref="/dashboard/crm/deals">
          {metrics.pipelineValue === null ? (
            <EmptyState text="Deals couldn't be loaded right now. Try refreshing the page." />
          ) : metrics.pipelineData.length === 0 || metrics.openDeals === 0 ? (
            <EmptyState text="No open deals yet." href="/dashboard/crm/deals" cta="Add a deal" />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={metrics.pipelineData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} vertical={false} />
                <XAxis dataKey="name" stroke={CHART.axis} tickLine={false} axisLine={false} fontSize={12} />
                <YAxis stroke={CHART.axis} tickLine={false} axisLine={false} fontSize={12} allowDecimals={false} width={32} />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  contentStyle={{ backgroundColor: CHART.tooltipBg, border: CHART.tooltipBorder, borderRadius: 12 }}
                  labelStyle={{ color: CHART.gold }}
                />
                <Bar dataKey="value" name="Deals" fill="#951B1A" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </SectionPanel>
      </div>

      {/* Top deals + activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionPanel title="Top open deals" subtitle="Highest value first" actionLabel="Open CRM" actionHref="/dashboard/crm/deals">
          {metrics.pipelineValue === null ? (
            <EmptyState text="Deals couldn't be loaded right now. Try refreshing the page." />
          ) : metrics.topDeals.length === 0 ? (
            <EmptyState text="No open deals yet." href="/dashboard/crm/deals" cta="Add a deal" />
          ) : (
            <ul className="space-y-3">
              {metrics.topDeals.map((deal) => (
                <li key={deal.id} className="flex items-center justify-between gap-3 glass-subtle rounded-2xl p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{deal.title}</p>
                    <p className="text-xs text-stone-500">{deal.stageName ?? deal.status.replace(/_/g, ' ')}</p>
                  </div>
                  <p className="shrink-0 font-brand text-sm font-semibold text-gold">{formatMoney(deal.value, deal.currency)}</p>
                </li>
              ))}
            </ul>
          )}
        </SectionPanel>

        <SectionPanel title="Recent activity" subtitle="What changed in your workspace">
          {metrics.recentActivities.length === 0 ? (
            <EmptyState text="No recent activity yet." />
          ) : (
            <ol className="relative space-y-4 border-l border-gold/15 pl-5">
              {metrics.recentActivities.map((activity) => (
                <li key={activity.id} className="relative">
                  <span aria-hidden className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full bg-crimson ring-2 ring-ink-800" />
                  <p className="text-sm text-white">{describeActivity(activity)}</p>
                  <p className="text-xs text-stone-500">{formatRelativeTime(activity.created_at)}</p>
                </li>
              ))}
            </ol>
          )}
        </SectionPanel>
      </div>

      <FeatureGatingSection businessId={currentBusiness?.id || ''} />
    </div>
  );
}

// Feature Gating Section Component
function FeatureGatingSection({ businessId }: { businessId: string }) {
  const router = useRouter();
  const { isFeatureEnabled, loading, planId } = useFeatureFlags(businessId);

  if (!businessId || loading) return null;

  const features = [
    {
      name: 'Leads Management',
      description: 'Track and manage sales leads',
      icon: Users,
      enabled: isFeatureEnabled('leads_management'),
      path: '/dashboard/leads',
      badge: 'Pro+',
    },
    {
      name: 'Appointment Booking',
      description: 'Calendar and meeting management',
      icon: BarChart3,
      enabled: isFeatureEnabled('appointment_booking'),
      path: '/dashboard/appointments',
      badge: 'Pro+',
    },
    {
      name: 'Email Sequences',
      description: 'Automate email campaigns',
      icon: Mail,
      enabled: isFeatureEnabled('email_sequences'),
      path: '/dashboard/sequences',
      badge: 'Pro+',
    },
    {
      name: 'Team Messaging',
      description: 'Collaborate with your team',
      icon: MessageCircle,
      enabled: isFeatureEnabled('team_messaging'),
      path: '/dashboard/inbox',
      badge: 'Business+',
    },
    {
      name: 'Product Catalog',
      description: 'Manage products and inventory',
      icon: Package,
      enabled: isFeatureEnabled('product_catalog'),
      path: '/dashboard/products',
      badge: 'Business+',
    },
  ];

  const enabledFeatures = features.filter(f => f.enabled);
  const disabledFeatures = features.filter(f => !f.enabled);

  return (
    <div className="space-y-6">
      {enabledFeatures.length > 0 && (
        <div>
          <h2 className="mb-4 font-brand text-xl font-semibold text-white">Available features</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {enabledFeatures.map(feature => {
              const Icon = feature.icon;
              return (
                <button
                  key={feature.name}
                  onClick={() => router.push(feature.path)}
                  className="glass-panel group rounded-2xl p-4 text-left transition-[translate,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-gold/50 hover:shadow-[0_18px_50px_rgba(0,0,0,0.45),0_0_30px_rgba(225,184,84,0.10)] active:-translate-y-0.5 motion-reduce:translate-none motion-reduce:transition-none"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="p-2 bg-gold/20 group-hover:bg-gold/30 rounded-sm transition">
                      <Icon className="w-5 h-5 text-gold" />
                    </div>
                    <span className="rounded-sm bg-emerald-deep px-2 py-1 text-xs text-emerald-bright">Active</span>
                  </div>
                  <h3 className="font-semibold text-white text-sm">{feature.name}</h3>
                  <p className="text-xs text-gold/70 mt-1">{feature.description}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {disabledFeatures.length > 0 && (
        <div>
          <h2 className="mb-4 font-brand text-xl font-semibold text-white">Unlock more features</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {disabledFeatures.map(feature => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.name}
                  className="glass-panel rounded-2xl p-4 opacity-80"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="p-2 bg-gold/10 rounded-sm">
                      <Icon className="w-5 h-5 text-gold/50" />
                    </div>
                    <span className="text-xs px-2 py-1 bg-gold/10 text-gold/50 rounded-sm">
                      {feature.badge}
                    </span>
                  </div>
                  <h3 className="font-semibold text-white/50 text-sm">{feature.name}</h3>
                  <p className="text-xs text-gold/50 mt-1">{feature.description}</p>
                  <a
                    href="/dashboard/settings/billing"
                    className="mt-3 inline-block rounded-full bg-linear-to-b from-gold-400 to-gold-700 px-3 py-1 text-xs font-semibold text-ink-950 hover:from-gold-300"
                  >
                    Upgrade Plan
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}


