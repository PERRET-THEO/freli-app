import type { LucideIcon } from 'lucide-react'
import {
  CirclePlus,
  FileText,
  FilePenLine,
  FolderOpen,
  History,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  Receipt,
  Pin,
  Puzzle,
  ReceiptText,
  Search,
  Settings,
  UserRound,
  UsersRound,
} from 'lucide-react'

/** Seul badge actionnable : projets en `action_required`. */
export type NavBadgeKey = 'actionProjects'

export type NavDestination = {
  id: string
  label: string
  shortLabel?: string
  to: string
  icon: LucideIcon
  end?: boolean
  badgeKey?: NavBadgeKey
  /** Autres chemins où l'entrée reste active (ex. fiche client sous « Clients »). */
  activePrefixes?: string[]
  /** Primary destinations shown in the main sidebar list */
  placement: 'primary' | 'footer' | 'mobile' | 'mobile-more' | 'action'
}

export const NAV_THEME_COOKIE = 'freli_nav_theme'
export const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

export const PRIMARY_NAV: NavDestination[] = [
  {
    id: 'overview',
    label: "Vue d'ensemble",
    shortLabel: 'Accueil',
    to: '/dashboard?view=action_required',
    icon: LayoutDashboard,
    end: true,
    badgeKey: 'actionProjects',
    placement: 'primary',
  },
  {
    id: 'clients',
    label: 'Clients',
    to: '/dashboard/clients',
    icon: UsersRound,
    activePrefixes: ['/dashboard/client/'],
    placement: 'primary',
  },
  {
    id: 'sales',
    label: 'Devis & factures',
    shortLabel: 'Factures',
    to: '/dashboard/documents',
    icon: ReceiptText,
    placement: 'primary',
  },
  {
    id: 'contracts',
    label: 'Modèles',
    to: '/dashboard/templates',
    icon: FilePenLine,
    placement: 'primary',
  },
  {
    id: 'integrations',
    label: 'Intégrations',
    to: '/dashboard/integrations',
    icon: Puzzle,
    placement: 'primary',
  },
]

export const FOOTER_NAV: NavDestination[] = [
  {
    id: 'settings',
    label: 'Paramètres',
    to: '/dashboard/settings',
    icon: Settings,
    placement: 'footer',
  },
]

/** Bottom bar slots (excluding FAB and overflow). */
export const MOBILE_PRIMARY_NAV: NavDestination[] = [
  PRIMARY_NAV[0],
  PRIMARY_NAV[1],
  PRIMARY_NAV[2],
]

export const MOBILE_MORE_NAV: NavDestination[] = [
  PRIMARY_NAV[3],
  PRIMARY_NAV[4],
  FOOTER_NAV[0],
]

export const NEW_PROJECT_NAV: NavDestination = {
  id: 'new-project',
  label: 'Nouveau projet',
  shortLabel: 'Nouveau',
  to: '/dashboard/new',
  icon: CirclePlus,
  placement: 'action',
}

/** Créations proposées par la palette ⌘K (les clients se créent avec leur premier projet). */
export const PALETTE_ACTIONS: NavDestination[] = [
  NEW_PROJECT_NAV,
  {
    id: 'new-quote',
    label: 'Nouveau devis',
    to: '/dashboard/documents/nouveau?type=devis',
    icon: FileText,
    placement: 'action',
  },
  {
    id: 'new-invoice',
    label: 'Nouvelle facture',
    to: '/dashboard/documents/nouveau?type=facture',
    icon: Receipt,
    placement: 'action',
  },
]

export const NAV_ICONS = {
  search: Search,
  logout: LogOut,
  history: History,
  project: FolderOpen,
  document: FileText,
  client: UserRound,
  panelCollapse: PanelLeftClose,
  pin: Pin,
} as const

export function matchesActivePrefix(item: NavDestination, pathname: string): boolean {
  return (item.activePrefixes ?? []).some((prefix) => pathname.startsWith(prefix))
}

export function allNavigableDestinations(): NavDestination[] {
  return [...PRIMARY_NAV, ...FOOTER_NAV, NEW_PROJECT_NAV]
}
