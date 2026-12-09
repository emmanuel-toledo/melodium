import { lazy } from 'react'
import type { RouteObject } from 'react-router-dom'
import { RouteErrorBoundary } from '@/shared/components/feedback/RouteErrorBoundary'

const ChordLibraryLayout = lazy(() =>
  import('../layouts/ChordLibraryLayout').then((module) => ({
    default: module.ChordLibraryLayout,
  })),
)

const ChordLibraryPage = lazy(() =>
  import('../pages/ChordLibraryPage').then((module) => ({
    default: module.ChordLibraryPage,
  })),
)

/** Protected feature route tree under `/chord-library` (`Spec 009 FR-1`). */
export const chordLibraryRoutes: RouteObject[] = [
  {
    path: 'chord-library',
    element: <ChordLibraryLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [{ index: true, element: <ChordLibraryPage /> }],
  },
]
