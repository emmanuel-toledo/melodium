import type {
  HomeModuleIconKey,
  HomeModuleId,
  HomeModuleVariant,
} from '../types/home.type'

export interface HomeModuleItem {
  id: HomeModuleId
  toastId: string
  title: string
  description: string
  badgeLabel: string
  toastMessage: string
  variant: HomeModuleVariant
  icon: HomeModuleIconKey
  /** Decorative monospace chord progression shown on the Hero card (FR-6). */
  decorativePreview?: string
}
