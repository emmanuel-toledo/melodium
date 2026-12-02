import { useCallback, useSyncExternalStore } from 'react'

/**
 * Reactive CSS media query subscription backed by `useSyncExternalStore`
 * (zero `useEffect`; shared across `AppToaster` and responsive layouts).
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', onStoreChange)
      return () => media.removeEventListener('change', onStoreChange)
    },
    [query],
  )

  const getSnapshot = useCallback(
    () => window.matchMedia(query).matches,
    [query],
  )

  return useSyncExternalStore(subscribe, getSnapshot)
}
