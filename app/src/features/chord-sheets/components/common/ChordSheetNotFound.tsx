import { ArrowLeft, FileQuestion } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/shared/components/shadcn/ui/button'
import {
  CHORD_SHEET_COPY,
  CHORD_SHEETS_ROUTES,
} from '../../utils/chordSheetConstants'

interface ChordSheetNotFoundProps {
  backTo?: string
}

/**
 * Neutral non-enumerable Spanish view rendered identically for non-existent,
 * non-chord-sheet, and unauthorized document IDs (FR-14, D7, EC-16).
 */
export function ChordSheetNotFound({
  backTo = CHORD_SHEETS_ROUTES.list,
}: ChordSheetNotFoundProps) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center justify-center gap-4 rounded-2xl border border-border bg-card px-6 py-12 text-center">
      <div className="inline-flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <FileQuestion aria-hidden="true" className="size-6" />
      </div>

      <div className="flex max-w-md flex-col gap-1.5">
        <h1 className="font-heading text-2xl font-semibold text-foreground">
          {CHORD_SHEET_COPY.notFoundTitle}
        </h1>
        <p className="text-sm text-muted-foreground">
          {CHORD_SHEET_COPY.notFoundDescription}
        </p>
      </div>

      <Button asChild variant="outline" className="scroll-mt-20">
        <Link to={backTo}>
          <ArrowLeft data-icon="inline-start" />
          {CHORD_SHEET_COPY.backToList}
        </Link>
      </Button>
    </div>
  )
}
