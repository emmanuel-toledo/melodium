import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { Spinner } from '@/shared/components/shadcn/ui/spinner'
import { CHORD_LIBRARY_COPY } from '../utils/chordLibraryConstants'

function ChordLibraryFallback() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="flex min-h-[50vh] items-center justify-center"
    >
      <Spinner
        aria-label={CHORD_LIBRARY_COPY.loadingFallback}
        className="size-8 text-primary"
      />
      <span className="sr-only">{CHORD_LIBRARY_COPY.loadingFallback}</span>
    </div>
  )
}

/** Feature layout owning `<Suspense>` for lazy Chord Library pages (`react-feature`). */
export function ChordLibraryLayout() {
  return (
    <Suspense fallback={<ChordLibraryFallback />}>
      <Outlet />
    </Suspense>
  )
}
