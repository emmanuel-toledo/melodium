import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const SIDEBAR_STORAGE_KEY = 'melodium:sidebar-ui'

export interface SidebarUiState {
  /** Persisted desktop (`lg+`) expanded state; ignored in favor of auto-collapsed studio override. */
  desktopExpanded: boolean
  setDesktopExpanded: (expanded: boolean) => void
  toggleDesktop: () => void
}

const DEFAULT_SIDEBAR_STATE = {
  desktopExpanded: true,
} as const

/**
 * Domain-agnostic persisted UI preference store for the portal left sidebar
 * (Spec 004 FR-4, EC-1). Validates hydrated `localStorage` values so corrupt
 * entries fall back cleanly to expanded without throwing or using `useEffect`.
 */
export const useSidebarStore = create<SidebarUiState>()(
  persist(
    (set) => ({
      ...DEFAULT_SIDEBAR_STATE,
      setDesktopExpanded: (desktopExpanded) => set({ desktopExpanded }),
      toggleDesktop: () =>
        set((state) => ({ desktopExpanded: !state.desktopExpanded })),
    }),
    {
      name: SIDEBAR_STORAGE_KEY,
      partialize: (state) => ({ desktopExpanded: state.desktopExpanded }),
      merge: (persisted, current) => {
        const stored = persisted as { desktopExpanded?: unknown } | undefined

        return {
          ...current,
          desktopExpanded:
            typeof stored?.desktopExpanded === 'boolean'
              ? stored.desktopExpanded
              : DEFAULT_SIDEBAR_STATE.desktopExpanded,
        }
      },
    },
  ),
)
