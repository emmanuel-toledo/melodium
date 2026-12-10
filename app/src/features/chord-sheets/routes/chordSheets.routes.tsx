import { lazy } from 'react'
import type { RouteObject } from 'react-router-dom'
import { RouteErrorBoundary } from '@/shared/components/feedback/RouteErrorBoundary'

const ChordSheetsLayout = lazy(() =>
  import('../layouts/ChordSheetsLayout').then((module) => ({
    default: module.ChordSheetsLayout,
  })),
)

const ChordSheetsListPage = lazy(() =>
  import('../pages/ChordSheetsListPage').then((module) => ({
    default: module.ChordSheetsListPage,
  })),
)

const ChordSheetCreatePage = lazy(() =>
  import('../pages/ChordSheetCreatePage').then((module) => ({
    default: module.ChordSheetCreatePage,
  })),
)

const ChordSheetDetailPage = lazy(() =>
  import('../pages/ChordSheetDetailPage').then((module) => ({
    default: module.ChordSheetDetailPage,
  })),
)

const ChordSheetEditPage = lazy(() =>
  import('../pages/ChordSheetEditPage').then((module) => ({
    default: module.ChordSheetEditPage,
  })),
)

const ChordSheetPlaybackPage = lazy(() =>
  import('../pages/ChordSheetPlaybackPage').then((module) => ({
    default: module.ChordSheetPlaybackPage,
  })),
)

/** Protected feature route tree under `/chord-sheets` (Spec 003 FR-1). */
export const chordSheetsRoutes: RouteObject[] = [
  {
    path: 'chord-sheets',
    element: <ChordSheetsLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <ChordSheetsListPage /> },
      {
        path: 'new',
        element: <ChordSheetCreatePage />,
        handle: { layoutMode: 'studio' },
      },
      {
        path: ':chordSheetId',
        element: <ChordSheetDetailPage />,
        handle: { layoutMode: 'studio' },
      },
      {
        path: ':chordSheetId/edit',
        element: <ChordSheetEditPage />,
        handle: { layoutMode: 'studio' },
      },
      {
        path: ':chordSheetId/play',
        element: <ChordSheetPlaybackPage />,
        handle: { layoutMode: 'playback', hideSidebar: true, hideHeader: true },
      },
    ],
  },
]
