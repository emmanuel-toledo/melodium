import {
  BookAudio,
  House,
  ListMusic,
  SixteenthNotes,
  Settings,
  type LucideIcon,
} from 'lucide-react'

export interface PortalNavLinkItem {
  id: 'home' | 'chord-sheets' | 'chord-library' | 'settings'
  label: string
  to: string
  end: boolean
  icon: LucideIcon
}

export interface PortalNavUpcomingItem {
  id: 'setlists'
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
    label: 'Hojas de acordes',
    to: '/chord-sheets',
    end: false,
    icon: SixteenthNotes,
  },
  {
    id: 'chord-library',
    label: 'Biblioteca de acordes',
    to: '/chord-library',
    end: false,
    icon: BookAudio,
  },
] as const

export const PORTAL_PRIMARY_UPCOMING_ITEMS: readonly PortalNavUpcomingItem[] = [
  {
    id: 'setlists',
    label: 'Repertorios',
    badgeLabel: 'Pronto',
    tooltipLabel: 'Repertorios · Próximamente',
    toastId: 'upcoming-module-setlists',
    toastMessage: 'Repertorios estarán disponibles próximamente.',
    icon: ListMusic,
  },
] as const

export const PORTAL_BOTTOM_NAV_LINKS: readonly PortalNavLinkItem[] = [
  {
    id: 'settings',
    label: 'Configuración',
    to: '/settings',
    end: false,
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
