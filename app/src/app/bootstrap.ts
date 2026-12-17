import { toast } from 'sonner'
import { initAuthSession } from '@/features/auth'
import { initPreferencesSync } from '@/features/settings'
import { router } from '@/routes/app.router'
import {
  initPreferencesDom,
  syncPreferencesDom,
} from '@/shared/stores/preferences.store'
import { queryClient } from './queryClient'

let disposeBootstrap: (() => void) | null = null

/**
 * Wires app-wide listeners outside React (zero `useEffect`, Spec 007 FR-12):
 * - preferences DOM: applies `.dark`, `colorScheme`, `<meta name="theme-color">`,
 *   auth-gated `data-accent`, `prefers-color-scheme`, and cross-tab `storage`.
 * - auth: syncs Firebase auth with the stores, clears React Query cache, and
 *   dismisses active toasts when a session ends.
 * - preferences sync: lazily subscribes to Firestore `userPreferences/{uid}`
 *   when authenticated and flushes optimistic preference edits across devices.
 *
 * Idempotent; called once from `main.tsx` before rendering.
 */
export function bootstrapApp(): void {
  if (disposeBootstrap) return

  const disposePreferencesDom = initPreferencesDom()
  const unsubscribeRouter = router.subscribe((state) => {
    syncPreferencesDom(state.location.pathname)
  })
  const disposeAuth = initAuthSession({
    onSignOut: () => {
      queryClient.clear()
      toast.dismiss()
    },
  })
  const disposePreferencesSync = initPreferencesSync()

  disposeBootstrap = () => {
    disposePreferencesSync()
    disposeAuth()
    unsubscribeRouter()
    disposePreferencesDom()
    disposeBootstrap = null
  }

  import.meta.hot?.dispose(() => {
    disposeBootstrap?.()
  })
}

/** Tears down all app-wide bootstrap subscriptions (HMR and test cleanup). */
export function disposeBootstrapApp(): void {
  disposeBootstrap?.()
}
