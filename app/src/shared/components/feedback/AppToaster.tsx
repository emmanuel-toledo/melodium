import { Toaster } from 'sonner'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { usePreferencesStore } from '@/shared/stores/preferences.store'

const DESKTOP_MEDIA_QUERY = '(min-width: 640px)'

/**
 * Single global Sonner Toaster mounted at app root (FR-8, D3, D4, D5):
 * - Syncs `theme` with reactive `resolvedTheme` (no `useEffect`).
 * - Switches position between `bottom-right` (desktop) and `top-center` (mobile)
 *   via shared `useMediaQuery` (`useSyncExternalStore` over `matchMedia`).
 * - Exposes manual `closeButton` for WCAG 2.2 control over transient messages.
 */
export function AppToaster() {
  const resolvedTheme = usePreferencesStore((state) => state.resolvedTheme)
  const isDesktop = useMediaQuery(DESKTOP_MEDIA_QUERY)

  return (
    <Toaster
      theme={resolvedTheme}
      position={isDesktop ? 'bottom-right' : 'top-center'}
      closeButton
      containerAriaLabel="Notificaciones"
      toastOptions={{
        closeButtonAriaLabel: 'Cerrar notificación',
      }}
    />
  )
}
