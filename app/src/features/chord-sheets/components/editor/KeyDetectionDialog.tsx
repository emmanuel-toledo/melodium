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
import type { MusicalKey } from '../../types/chordSheet.type'
import { CHORD_SHEET_COPY } from '../../utils/chordSheetConstants'

interface KeyDetectionDialogProps {
  open: boolean
  detectedKey: MusicalKey | null
  onAccept: (key: MusicalKey) => void
  onDecline: () => void
  onCancel: () => void
}

/**
 * Submit-time opt-in confirmation dialog (FR-9, D13):
 * offers applying the detected key, saving without a key, or cancelling
 * (including via Escape) to return to the form without saving.
 */
export function KeyDetectionDialog({
  open,
  detectedKey,
  onAccept,
  onDecline,
  onCancel,
}: KeyDetectionDialogProps) {
  if (detectedKey === null) return null

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel()
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {CHORD_SHEET_COPY.keyDetectedLabel(detectedKey)}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {CHORD_SHEET_COPY.keyDialogDescription(detectedKey)}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
          <AlertDialogCancel onClick={onCancel}>
            {CHORD_SHEET_COPY.cancel}
          </AlertDialogCancel>
          <Button type="button" variant="secondary" onClick={onDecline}>
            {CHORD_SHEET_COPY.keyDialogDecline}
          </Button>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault()
              onAccept(detectedKey)
            }}
          >
            {CHORD_SHEET_COPY.keyDialogAccept(detectedKey)}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
