import { toast } from 'sonner'
import { initAuthSession } from '@/features/auth'
import { initTheme } from '@/shared/stores/theme.store'
import { queryClient } from './queryClient'

let disposeBootstrap: (() => void) | null = null

/**
 * Wires app-wide listeners outside React (no effects, plan D15):
 * - theme: applies and syncs the light/dark preference (FR-8, FR-12).
 * - auth: syncs Firebase auth with the stores, clears React Query cache, and
 *   dismisses active toasts when a session ends (FR-10, D6, EC-11, EC-12).
 *
 * Idempotent; called once from `main.tsx` before rendering.
 */
export function bootstrapApp(): void {
  if (disposeBootstrap) return

  initTheme()
  const disposeAuth = initAuthSession({
    onSignOut: () => {
      queryClient.clear()
      toast.dismiss()
    },
  })

  disposeBootstrap = () => {
    disposeAuth()
    disposeBootstrap = null
  }
}
