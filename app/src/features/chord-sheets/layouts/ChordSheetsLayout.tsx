import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { Spinner } from '@/shared/components/shadcn/ui/spinner'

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

/** Feature layout owning `<Suspense>` for lazy Chord Sheets pages (react-feature, FR-1). */
export function ChordSheetsLayout() {
  return (
    <Suspense fallback={<ChordSheetsFallback />}>
      <Outlet />
    </Suspense>
  )
}
