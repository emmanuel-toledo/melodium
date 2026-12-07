import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { Spinner } from '@/shared/components/shadcn/ui/spinner'
import { SETTINGS_COPY } from '../utils/settingsConstants'

function SettingsRouteFallback() {
  return (
    <div
      role="status"
      className="flex min-h-[50vh] items-center justify-center"
    >
      <Spinner
        aria-label={SETTINGS_COPY.routeLoading}
        className="size-8 text-primary"
      />
      <span className="sr-only">{SETTINGS_COPY.routeLoading}</span>
    </div>
  )
}

/**
 * Settings feature layout owning local `<Suspense>` around lazy settings pages
 * (top-level landmarks stay in `RootLayout`, `react-feature`).
 */
export function SettingsLayout() {
  return (
    <Suspense fallback={<SettingsRouteFallback />}>
      <Outlet />
    </Suspense>
  )
}
