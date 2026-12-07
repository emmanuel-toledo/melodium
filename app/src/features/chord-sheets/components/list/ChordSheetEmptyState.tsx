import { Music2, RotateCcw, SearchX } from 'lucide-react'
import { Button } from '@/shared/components/shadcn/ui/button'
import { CHORD_SHEET_COPY } from '../../utils/chordSheetConstants'

interface ChordSheetEmptyStateProps {
  variant: 'library' | 'filtered'
  onClearFilters?: () => void
}

/**
 * Integrated empty state inside the table surface (Spec 005 FR-9):
 * - `library`: invites the musician without duplicating the create banner CTA above.
 * - `filtered`: offers a one-click reset of active search & key filters.
 */
export function ChordSheetEmptyState({
  variant,
  onClearFilters,
}: ChordSheetEmptyStateProps) {
  const isLibrary = variant === 'library'

  return (
    <div className="flex flex-col items-center justify-center gap-4 px-6 py-14 text-center sm:py-16">
      <div className="inline-flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary ring-1 ring-primary/15">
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
        <p className="text-sm leading-relaxed text-muted-foreground">
          {isLibrary
            ? CHORD_SHEET_COPY.emptyLibraryDescription
            : CHORD_SHEET_COPY.emptyFilteredDescription}
        </p>
      </div>

      {!isLibrary && (
        <Button
          type="button"
          variant="outline"
          onClick={onClearFilters}
          className="flex justify-center items-center gap-2 text-center"
        >
          <RotateCcw />
          {CHORD_SHEET_COPY.clearFilters}
        </Button>
      )}
    </div>
  )
}
