import type {
  HomeModuleIconKey,
  HomeModuleId,
} from '../types/home.type'

interface HomeModuleBase {
  id: HomeModuleId
  title: string
  description: string
  badgeLabel: string
  icon: HomeModuleIconKey
  /** Monospace preview shown on navigable cards (chord progression on Hero, instruments on Library). */
  decorativePreview?: string
  /** True when `decorativePreview` is purely decorative and should be hidden from screen readers. */
  decorativePreviewAriaHidden?: boolean
}

/** Active module card that navigates to a feature route. */
export interface HomeNavModuleItem extends HomeModuleBase {
  variant: 'hero' | 'active'
  to: string
}

/** Upcoming module card that displays a Sonner info toast without navigation. */
export interface HomeUpcomingModuleItem extends HomeModuleBase {
  variant: 'upcoming'
  to?: undefined
  toastId: string
  toastMessage: string
}

export type HomeModuleItem = HomeNavModuleItem | HomeUpcomingModuleItem
