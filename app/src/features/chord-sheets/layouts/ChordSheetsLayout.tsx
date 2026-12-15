import { Suspense, useCallback } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Spinner } from '@/shared/components/shadcn/ui/spinner'
import { prunePlaybackDetailReturnState } from '../utils/playbackDetailHandoff'

function ChordSheetsFallback() {
  return (
    <div
      role="status"
      className="flex min-h-[50vh] items-center justify-center"
    >
      <Spinner
        aria-label="Cargando hojas de acordes…"
        className="size-8 text-primary"
      />
      <span className="sr-only">Cargando hojas de acordes…</span>
    </div>
  )
}

/**
 * Feature layout owning `<Suspense>` for lazy Chord Sheets pages (`react-feature`, `FR-1`)
 * and zero-`useEffect` pruning of orphaned `playbackDetailHandoff` entries when landing on
 * any `/chord-sheets/*` route other than the handoff song's Detail or Play route
 * (`Spec 010 v1.4.2 FR-1`, `EC-10`).
 */
export function ChordSheetsLayout() {
  const location = useLocation()
  const handoffPruneRef = useCallback(
    (node: HTMLElement | null) => {
      if (!node) return
      prunePlaybackDetailReturnState(location.pathname)
    },
    [location.pathname],
  )

  return (
    <div ref={handoffPruneRef} className="contents">
      <Suspense fallback={<ChordSheetsFallback />}>
        <Outlet />
      </Suspense>
    </div>
  )
}
