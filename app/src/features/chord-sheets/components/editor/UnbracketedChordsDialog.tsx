import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/components/shadcn/ui/alert-dialog'
import { Button } from '@/shared/components/shadcn/ui/button'
import { CHORD_SHEET_COPY } from '../../utils/chordSheetConstants'
import {
  formatUnbracketedChordsPreview,
  type UnbracketedChordsDetection,
} from '../../utils/detectUnbracketedChords'

export interface UnbracketedChordsDialogProps {
  open: boolean
  detection: UnbracketedChordsDetection | null
  disabled?: boolean
  onAccept: () => void
  onDecline: () => void
  onCancel: () => void
}

/**
 * Accessible submit-time confirmation dialog (Spec 011 v1.2.3 FR-5):
 * evaluates first in the atomic staged submit chain, offering wrapping detected
 * unbracketed chords before saving, saving without adjusting, or cancelling
 * (including via Escape) to return to the editor with zero mutations.
 */
export function UnbracketedChordsDialog({
  open,
  detection,
  disabled = false,
  onAccept,
  onDecline,
  onCancel,
}: UnbracketedChordsDialogProps) {
  if (detection === null || detection.count === 0) return null

  const preview = formatUnbracketedChordsPreview(detection.uniqueSymbols)

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel()
      }}
    >
      <AlertDialogContent data-slot="unbracketed-chords-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {CHORD_SHEET_COPY.unbracketedDialogTitle}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {CHORD_SHEET_COPY.unbracketedDialogDescription(
              detection.count,
              detection.lineCount,
              preview,
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
          <AlertDialogCancel disabled={disabled} onClick={onCancel}>
            {CHORD_SHEET_COPY.cancel}
          </AlertDialogCancel>

          <Button
            type="button"
            variant="secondary"
            disabled={disabled}
            onClick={onDecline}
          >
            {CHORD_SHEET_COPY.unbracketedDialogDecline}
          </Button>

          <AlertDialogAction
            disabled={disabled}
            onClick={(event) => {
              event.preventDefault()
              onAccept()
            }}
          >
            {CHORD_SHEET_COPY.unbracketedDialogAccept}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
