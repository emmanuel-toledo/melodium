import { lazy } from 'react'
import type { RouteObject } from 'react-router-dom'
import { RouteErrorBoundary } from '@/shared/components/feedback/RouteErrorBoundary'

const HomePage = lazy(() =>
  import('../pages/HomePage').then((module) => ({
    default: module.HomePage,
  })),
)

/** Protected route of the home feature (`/`). */
export const homeRoutes: RouteObject[] = [
  {
    index: true,
    element: <HomePage />,
    errorElement: <RouteErrorBoundary />,
  },
]
