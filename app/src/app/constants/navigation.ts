import {
  House,
  ListMusic,
  SixteenthNotes,
  Settings,
  type LucideIcon,
} from 'lucide-react'

export interface PortalNavLinkItem {
  id: 'home' | 'chord-sheets'
  label: string
  to: string
  end: boolean
  icon: LucideIcon
}

export interface PortalNavUpcomingItem {
  id: 'setlists' | 'settings'
  label: string
  badgeLabel: string
  tooltipLabel: string
  toastId: string
  toastMessage: string
  icon: LucideIcon
}

export const PORTAL_SIDEBAR_ID = 'portal-sidebar' as const

export const PORTAL_PRIMARY_NAV_LINKS: readonly PortalNavLinkItem[] = [
  {
    id: 'home',
    label: 'Inicio',
    to: '/',
    end: true,
    icon: House,
  },
  {
    id: 'chord-sheets',
    label: 'Mis hojas de acordes',
    to: '/chord-sheets',
    end: false,
    icon: SixteenthNotes,
  },
] as const

export const PORTAL_PRIMARY_UPCOMING_ITEMS: readonly PortalNavUpcomingItem[] = [
  {
    id: 'setlists',
    label: 'Setlists',
    badgeLabel: 'Pronto',
    tooltipLabel: 'Setlists · Próximamente',
    toastId: 'portal-nav-setlists',
    toastMessage: 'Setlists estará disponible próximamente.',
    icon: ListMusic,
  },
] as const

export const PORTAL_BOTTOM_UPCOMING_ITEMS: readonly PortalNavUpcomingItem[] = [
  {
    id: 'settings',
    label: 'Configuración',
    badgeLabel: 'Pronto',
    tooltipLabel: 'Configuración · Próximamente',
    toastId: 'portal-nav-settings',
    toastMessage: 'Configuración estará disponible próximamente.',
    icon: Settings,
  },
] as const

export const PORTAL_SHELL_COPY = {
  brandName: 'Melodium',
  sidebarAriaLabel: 'Menú lateral',
  primaryNavAriaLabel: 'Principal',
  mobileDrawerTitle: 'Menú de navegación',
  mobileDrawerDescription: 'Navegación principal de Melodium',
  expandSidebarLabel: 'Mostrar menú lateral',
  collapseSidebarLabel: 'Ocultar menú lateral',
  openMobileMenuLabel: 'Abrir menú de navegación',
  upcomingSrSuffix: 'Próximamente',
  logoutLabel: 'Cerrar sesión',
  loggingOutLabel: 'Cerrando sesión…',
  footerTagline: 'Melodium — Composiciones musicales en un solo lugar',
  skipToMain: 'Saltar al contenido principal',
  routeLoading: 'Cargando página…',
} as const
