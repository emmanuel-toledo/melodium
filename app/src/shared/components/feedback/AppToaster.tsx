import { useSyncExternalStore } from 'react'
import { Toaster } from 'sonner'
import { useThemeStore } from '@/shared/stores/theme.store'

const DESKTOP_MEDIA_QUERY = '(min-width: 640px)'

function subscribeDesktopMedia(callback: () => void): () => void {
  const media = window.matchMedia(DESKTOP_MEDIA_QUERY)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}

function getDesktopSnapshot(): boolean {
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches
}

/**
 * Single global Sonner Toaster mounted at app root (FR-8, D3, D4, D5):
 * - Syncs `theme` with reactive `resolvedTheme` (no `useEffect`).
 * - Switches position between `bottom-right` (desktop) and `top-center` (mobile)
 *   via `useSyncExternalStore` over `matchMedia`.
 * - Exposes manual `closeButton` for WCAG 2.2 control over transient messages.
 */
export function AppToaster() {
  const resolvedTheme = useThemeStore((state) => state.resolvedTheme)
  const isDesktop = useSyncExternalStore(
    subscribeDesktopMedia,
    getDesktopSnapshot,
  )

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
