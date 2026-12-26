import {
  BarChart3,
  Briefcase,
  CheckSquare,
  ClipboardList,
  Cpu,
  Handshake,
  Images,
  LayoutDashboard,
  Layers,
  LifeBuoy,
  Megaphone,
  MessageSquare,
  Plug,
  Receipt,
  Settings2,
  Sparkles,
  Store,
  Tag,
  Users,
  UsersRound,
  Video,
  Webhook,
  Workflow,
  type LucideIcon,
} from 'lucide-react'

export interface DashboardNavLink {
  href: string
  label: string
  icon: LucideIcon
}

/**
 * One entry in the sidebar. A group with `href` is a single link; a group with
 * `items` opens to show its pages. Every dashboard page that the old flat menu
 * linked to is listed exactly once, so nothing becomes unreachable.
 */
export interface DashboardNavGroup {
  id: string
  label: string
  icon: LucideIcon
  href?: string
  items?: DashboardNavLink[]
}

export const DASHBOARD_NAV: DashboardNavGroup[] = [
  { id: 'home', label: 'Dashboard', icon: LayoutDashboard, href: '/dashboard' },
  {
    id: 'crm',
    label: 'CRM',
    icon: Users,
    items: [
      { href: '/dashboard/crm/contacts', label: 'Contacts', icon: Users },
      { href: '/dashboard/crm/deals', label: 'Deals', icon: Briefcase },
      { href: '/dashboard/tasks', label: 'Tasks', icon: CheckSquare },
      { href: '/dashboard/forms', label: 'Forms', icon: ClipboardList },
    ],
  },
  { id: 'websites', label: 'Website Builder', icon: Layers, href: '/dashboard/builder' },
  {
    id: 'marketing',
    label: 'Marketing',
    icon: Megaphone,
    items: [
      { href: '/dashboard/marketing', label: 'Campaigns', icon: Megaphone },
      { href: '/dashboard/social', label: 'Social', icon: MessageSquare },
      { href: '/dashboard/discounts', label: 'Discounts', icon: Tag },
    ],
  },
  {
    id: 'ai',
    label: 'AI Studio',
    icon: Sparkles,
    items: [
      { href: '/dashboard/ai', label: 'AI Tools', icon: Cpu },
      { href: '/dashboard/videos', label: 'Videos', icon: Video },
      { href: '/dashboard/media', label: 'Media Library', icon: Images },
    ],
  },
  {
    id: 'automation',
    label: 'Automation',
    icon: Workflow,
    items: [
      { href: '/dashboard/workflows', label: 'Workflows', icon: Workflow },
      { href: '/dashboard/integrations', label: 'Integrations', icon: Plug },
      { href: '/dashboard/webhooks', label: 'Webhooks', icon: Webhook },
    ],
  },
  { id: 'invoices', label: 'Invoices', icon: Receipt, href: '/dashboard/invoices' },
  { id: 'analytics', label: 'Analytics', icon: BarChart3, href: '/dashboard/analytics' },
  {
    id: 'marketplace',
    label: 'Marketplace',
    icon: Store,
    items: [
      { href: '/dashboard/marketplace', label: 'Marketplace', icon: Store },
      { href: '/dashboard/partner', label: 'Partner Hub', icon: Handshake },
    ],
  },
  {
    id: 'workspace',
    label: 'Workspace',
    icon: Settings2,
    items: [
      { href: '/dashboard/team', label: 'Team', icon: UsersRound },
      { href: '/dashboard/settings', label: 'Settings', icon: Settings2 },
      { href: '/dashboard/support', label: 'Support', icon: LifeBuoy },
    ],
  },
]

export function isNavActive(pathname: string, href: string): boolean {
  if (href === '/dashboard') return pathname === '/dashboard'
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function isGroupActive(pathname: string, group: DashboardNavGroup): boolean {
  if (group.href) return isNavActive(pathname, group.href)
  return (group.items ?? []).some((item) => isNavActive(pathname, item.href))
}

export interface SearchablePage extends DashboardNavLink {
  group: string
}

/** Every page in the menu, flat, for the top bar's page search. */
export const SEARCHABLE_PAGES: SearchablePage[] = DASHBOARD_NAV.flatMap((group) =>
  group.href
    ? [{ href: group.href, label: group.label, icon: group.icon, group: group.label }]
    : (group.items ?? []).map((item) => ({ ...item, group: group.label })),
)

export function searchPages(query: string, limit = 6): SearchablePage[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  return SEARCHABLE_PAGES.filter(
    (page) => page.label.toLowerCase().includes(q) || page.group.toLowerCase().includes(q),
  ).slice(0, limit)
}
