import { toast } from 'sonner'
import type { SessionProfile } from '@/shared/interfaces/session.interface'
import { useSessionStore } from '@/shared/stores/session.store'
import { signOutUser, subscribeAuth } from '../apis/services/auth.service'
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

  let hadUser = useAuthStore.getState().user !== null

  const unsubscribeAuth = subscribeAuth((user) => {
    const sessionEnded = hadUser && user === null
    hadUser = user !== null

    const profile: SessionProfile | null = user
      ? {
          id: user.uid,
          displayName: user.displayName,
          email: user.email,
          photoURL: user.photoURL,
        }
      : null

    useAuthStore.getState().setUser(user)
    useSessionStore.getState().setSession(user !== null, profile)
    useSessionStore.getState().setLoading(false)

    if (sessionEnded) options.onSignOut?.()
  })

  const unsubscribeLogout = useSessionStore.subscribe((state, previous) => {
    if (state.logoutRequestId <= previous.logoutRequestId) return
    if (state.signingOut) return

    useSessionStore.getState().setSigningOut(true)
    void signOutUser().catch(() => {
      useSessionStore.getState().setSigningOut(false)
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
