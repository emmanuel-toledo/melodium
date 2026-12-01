import { useCallback, useRef } from 'react'
import { useBeforeUnload, useBlocker } from 'react-router-dom'
import { useSessionStore } from '@/shared/stores/session.store'

interface UseUnsavedChangesOptions {
  isDirty: boolean
  isSubmitting: boolean
}

/**
 * Guards dirty forms against accidental navigation and tab close without raw
 * `useEffect` (Spec 003 FR-13 / D14):
 * - Disables automatically while submitting or when session expires.
 * - `bypassNextNavigation()` sets a synchronous ref so post-save `navigate()`
 *   never races with React 19 batched `form.reset()`.
 */
export function useUnsavedChanges({
  isDirty,
  isSubmitting,
}: UseUnsavedChangesOptions) {
  const isAuthenticated = useSessionStore((state) => state.isAuthenticated)
  const allowNavigationRef = useRef(false)

  const shouldBlock = isAuthenticated && isDirty && !isSubmitting

  const blocker = useBlocker(
    useCallback(
      ({ currentLocation, nextLocation }) => {
        if (allowNavigationRef.current) return false
        if (!shouldBlock) return false
        return (
          currentLocation.pathname !== nextLocation.pathname ||
          currentLocation.search !== nextLocation.search
        )
      },
      [shouldBlock],
    ),
  )

  useBeforeUnload(
    useCallback(
      (event) => {
        if (!shouldBlock || allowNavigationRef.current) return
        event.preventDefault()
      },
      [shouldBlock],
    ),
  )

  const bypassNextNavigation = useCallback(() => {
    allowNavigationRef.current = true
  }, [])

  const resetBypass = useCallback(() => {
    allowNavigationRef.current = false
  }, [])

  const isBlocked = blocker.state === 'blocked' && shouldBlock

  const proceed = useCallback(() => {
    if (blocker.state === 'blocked') {
      blocker.proceed()
    }
  }, [blocker])

  const stay = useCallback(() => {
    if (blocker.state === 'blocked') {
      blocker.reset()
    }
  }, [blocker])

  return {
    isBlocked,
    proceed,
    stay,
    bypassNextNavigation,
    resetBypass,
  }
}
