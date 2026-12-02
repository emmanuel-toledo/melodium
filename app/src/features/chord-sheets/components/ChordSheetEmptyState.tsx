import { Music2, Plus, RotateCcw, SearchX } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/shared/components/shadcn/ui/button'
import {
  CHORD_SHEET_COPY,
  CHORD_SHEETS_ROUTES,
} from '../utils/chordSheetConstants'

interface ChordSheetEmptyStateProps {
  variant: 'library' | 'filtered'
  onClearFilters?: () => void
}

export function ChordSheetEmptyState({
  variant,
  onClearFilters,
}: ChordSheetEmptyStateProps) {
  const isLibrary = variant === 'library'

  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-border bg-card/50 px-6 py-12 text-center">
      <div className="inline-flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15">
        {isLibrary ? (
          <Music2 aria-hidden="true" className="size-6" />
        ) : (
          <SearchX aria-hidden="true" className="size-6" />
        )}
      </div>

      <div className="flex max-w-md flex-col gap-1.5">
        <h2 className="font-heading text-xl font-semibold text-foreground">
          {isLibrary
            ? CHORD_SHEET_COPY.emptyLibraryTitle
            : CHORD_SHEET_COPY.emptyFilteredTitle}
        </h2>
        <p className="text-sm text-muted-foreground">
          {isLibrary
            ? CHORD_SHEET_COPY.emptyLibraryDescription
            : CHORD_SHEET_COPY.emptyFilteredDescription}
        </p>
      </div>

      {isLibrary ? (
        <Button asChild className="scroll-mt-20">
          <Link to={CHORD_SHEETS_ROUTES.create}>
            <Plus data-icon="inline-start" />
            {CHORD_SHEET_COPY.emptyLibraryCta}
          </Link>
        </Button>
      ) : (
        <Button
          type="button"
          variant="outline"
          onClick={onClearFilters}
          className="scroll-mt-20"
        >
          <RotateCcw data-icon="inline-start" />
          {CHORD_SHEET_COPY.clearFilters}
        </Button>
      )}
    </div>
  )
}
