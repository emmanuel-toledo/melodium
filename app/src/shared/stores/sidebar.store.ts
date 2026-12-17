import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'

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

function createSafeSidebarStorage(): StateStorage {
  return {
    getItem(name) {
      try {
        const raw = window.localStorage.getItem(name)
        if (raw === null) return null
        JSON.parse(raw)
        return raw
      } catch {
        try {
          window.localStorage.removeItem(name)
        } catch {
          // Storage unavailable or write-restricted; fall back cleanly.
        }
        return null
      }
    },
    setItem(name, value) {
      try {
        window.localStorage.setItem(name, value)
      } catch {
        // Ignore QuotaExceededError / SecurityError without crashing UI handlers.
      }
    },
    removeItem(name) {
      try {
        window.localStorage.removeItem(name)
      } catch {
        // Ignore storage errors cleanly.
      }
    },
  }
}

/**
 * Domain-agnostic persisted UI preference store for the portal left sidebar.
 * Validates hydrated `localStorage` values and wraps storage I/O in `try/catch`
 * so corrupt entries or quota/security errors fall back cleanly without `useEffect`.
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
      storage: createJSONStorage(() => createSafeSidebarStorage()),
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
