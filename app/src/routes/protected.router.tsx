import type { RouteObject } from 'react-router-dom'
import { chordLibraryRoutes } from '@/features/chord-library'
import { chordSheetsRoutes } from '@/features/chord-sheets'
import { homeRoutes } from '@/features/home'
import { settingsRoutes } from '@/features/settings'
import { RequireAuth } from '@/shared/components/routes/RequireAuth'

/**
 * Centralizes route guards (react-routing): everything declared here requires
 * an authenticated session; unauthenticated users are redirected to `/login`.
 */
export const protectedRoutes: RouteObject[] = [
  {
    element: <RequireAuth />,
    children: [
      ...homeRoutes,
      ...chordSheetsRoutes,
      ...chordLibraryRoutes,
      ...settingsRoutes,
    ],
  },
]
