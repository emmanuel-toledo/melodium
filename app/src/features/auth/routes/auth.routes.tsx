import { lazy } from 'react'
import type { RouteObject } from 'react-router-dom'
import { RouteErrorBoundary } from '@/shared/components/feedback/RouteErrorBoundary'

const LoginPage = lazy(() =>
  import('../pages/LoginPage').then((module) => ({
    default: module.LoginPage,
  })),
)

/** Public routes of the auth feature (omits portal sidebar). */
export const authRoutes: RouteObject[] = [
  {
    path: 'login',
    element: <LoginPage />,
    errorElement: <RouteErrorBoundary />,
    handle: { hideSidebar: true },
  },
]
