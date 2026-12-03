import { lazy } from 'react'
import type { RouteObject } from 'react-router-dom'

const LoginPage = lazy(() =>
  import('../pages/LoginPage').then((module) => ({
    default: module.LoginPage,
  })),
)

/** Public routes of the auth feature (Spec 001 FR-1; Spec 004 FR-1 omits portal sidebar). */
export const authRoutes: RouteObject[] = [
  { path: 'login', element: <LoginPage />, handle: { hideSidebar: true } },
]
