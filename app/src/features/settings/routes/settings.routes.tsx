import { lazy } from 'react'
import type { RouteObject } from 'react-router-dom'
import { RouteErrorBoundary } from '@/shared/components/feedback/RouteErrorBoundary'

const SettingsLayout = lazy(() =>
  import('../layouts/SettingsLayout').then((m) => ({
    default: m.SettingsLayout,
  })),
)

const SettingsPage = lazy(() =>
  import('../pages/SettingsPage').then((m) => ({
    default: m.SettingsPage,
  })),
)

export const settingsRoutes: RouteObject[] = [
  {
    path: 'settings',
    element: <SettingsLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [{ index: true, element: <SettingsPage /> }],
  },
]
