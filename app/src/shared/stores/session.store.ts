import { create } from 'zustand'
import type { SessionProfile } from '@/shared/interfaces/session.interface'

/**
 * Shared, domain-agnostic session signal (Spec 001 D1/D11 + Spec 002 FR-10/FR-11/D1/D2).
 * - `auth` writes `isAuthenticated` / `profile` / `loading` / `signingOut` and
 *   reacts to `logoutRequestId`.
 * - Any feature may read `profile` / `signingOut` or call `requestLogout()`
 *   without importing `auth`.
 */
export interface SessionState {
  isAuthenticated: boolean
  /** true until the first auth state resolution (avoids redirect flash). */
  loading: boolean
  /** Domain-agnostic display identity for authenticated sessions; null when signed out. */
  profile: SessionProfile | null
  /** true while sign-out is in flight; disables logout and module triggers. */
  signingOut: boolean
  /** Incremented by `requestLogout()`; consumed by the auth feature. */
  logoutRequestId: number
  /** Atomically updates auth status and display profile (D2). */
  setSession: (isAuthenticated: boolean, profile: SessionProfile | null) => void
  setLoading: (loading: boolean) => void
  setSigningOut: (signingOut: boolean) => void
  requestLogout: () => void
}

export const useSessionStore = create<SessionState>((set) => ({
  isAuthenticated: false,
  loading: true,
  profile: null,
  signingOut: false,
  logoutRequestId: 0,
  setSession: (isAuthenticated, profile) =>
    set((state) => ({
      isAuthenticated,
      loading: false,
      profile: isAuthenticated ? profile : null,
      ...(!isAuthenticated || profile?.id !== state.profile?.id
        ? { signingOut: false }
        : {}),
    })),
  setLoading: (loading) => set({ loading }),
  setSigningOut: (signingOut) => set({ signingOut }),
  requestLogout: () =>
    set((state) => ({ logoutRequestId: state.logoutRequestId + 1 })),
}))
