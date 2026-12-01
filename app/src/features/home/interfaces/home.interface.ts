import type {
  HomeModuleIconKey,
  HomeModuleId,
  HomeModuleVariant,
} from '../types/home.type'

interface HomeModuleBase {
  id: HomeModuleId
  title: string
  description: string
  badgeLabel: string
  variant: HomeModuleVariant
  icon: HomeModuleIconKey
  /** Decorative monospace chord progression shown on the Hero card (Spec 002 FR-6). */
  decorativePreview?: string
}

/** Active module card that navigates to a feature route (Spec 003 FR-2 / D15). */
export interface HomeNavModuleItem extends HomeModuleBase {
  to: string
}

/** Upcoming module card that displays a Sonner info toast without navigation. */
export interface HomeUpcomingModuleItem extends HomeModuleBase {
  to?: undefined
  toastId: string
  toastMessage: string
}

export type HomeModuleItem = HomeNavModuleItem | HomeUpcomingModuleItem
