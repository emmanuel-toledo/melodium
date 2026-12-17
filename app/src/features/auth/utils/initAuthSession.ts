import { toast } from 'sonner'
import type { SessionProfile } from '@/shared/interfaces/session.interface'
import { useSessionStore } from '@/shared/stores/session.store'
import {
  hasCurrentAuthUser,
  signOutUser,
  subscribeAuth,
} from '../apis/services/auth.service'
import { useAuthStore } from '../stores/auth.store'

const LOGOUT_ERROR_TOAST_ID = 'auth-logout-error'
const LOGOUT_ERROR_MESSAGE = 'No se pudo cerrar sesión. Intenta de nuevo.'

let dispose: (() => void) | null = null

interface InitAuthSessionOptions {
  /** Called when an active session ends (logout or expiry) — clears caches/toasts. */
  onSignOut?: () => void
}

/**
 * Wires Firebase auth to the stores, outside React (no effects):
 * - `onAuthStateChanged` → `auth.store` + atomic `session.store.setSession` (FR-11, D2).
 * - `session.store.requestLogout()` → guarded `signOut` with error feedback (FR-10, D6).
 *
 * Idempotent: returns the existing cleanup if already initialized.
 */
export function initAuthSession(
  options: InitAuthSessionOptions = {},
): () => void {
  if (dispose) return dispose

  let previousUid: string | null = useAuthStore.getState().user?.uid ?? null

  const unsubscribeAuth = subscribeAuth(
    (user) => {
      const nextUid = user?.uid ?? null
      const sessionChangedOrEnded =
        previousUid !== null && previousUid !== nextUid
      previousUid = nextUid

      const profile: SessionProfile | null = user
        ? {
            id: user.uid,
            displayName: user.displayName,
            email: user.email,
            photoURL: user.photoURL,
          }
        : null

      const authStore = useAuthStore.getState()
      authStore.setUser(user)
      authStore.setError(null)
      authStore.setLoading(false)

      // Clear prior user caches/toasts before synchronous subscribers observe the next session.
      if (sessionChangedOrEnded) options.onSignOut?.()

      useSessionStore.getState().setSession(user !== null, profile)
    },
    () => {
      // Auth initialization failed (e.g., blocked storage or invalid config):
      // settle loading so RequireAuth redirects cleanly instead of hanging.
      previousUid = null
      const authStore = useAuthStore.getState()
      authStore.setUser(null)
      authStore.setError(null)
      authStore.setLoading(false)
      options.onSignOut?.()
      useSessionStore.getState().setSession(false, null)
    },
  )

  const unsubscribeLogout = useSessionStore.subscribe((state, previous) => {
    if (state.logoutRequestId <= previous.logoutRequestId) return
    if (state.signingOut || !state.isAuthenticated) return

    const hadCurrentUserBeforeSignOut = hasCurrentAuthUser()
    useSessionStore.getState().setSigningOut(true)
    void signOutUser()
      .then(() => {
        // Guard multi-tab race: if Firebase already had no currentUser before signOut,
        // onAuthStateChanged will not fire again, so release signingOut cleanly.
        if (
          useSessionStore.getState().signingOut &&
          (useAuthStore.getState().user === null || !hadCurrentUserBeforeSignOut)
        ) {
          useSessionStore.getState().setSigningOut(false)
        }
      })
      .catch(() => {
        useSessionStore.getState().setSigningOut(false)
        if (useAuthStore.getState().user === null) return
        toast.error(LOGOUT_ERROR_MESSAGE, { id: LOGOUT_ERROR_TOAST_ID })
      })
  })

  dispose = () => {
    unsubscribeAuth()
    unsubscribeLogout()
    dispose = null
  }
  return dispose
}
