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
import {
  formatSemitoneOffset,
  transposeMusicalKey,
} from '../../utils/chordSheetContent'

export interface ApplyTranspositionDialogProps {
  open: boolean
  mode: 'apply' | 'submit'
  semitones: number
  currentKey: MusicalKey | null
  onConfirmApply: () => void
  onKeepOriginal?: () => void
  onCancel: () => void
}

/**
 * Accessible `AlertDialog` confirming permanent chord-sheet transposition
 * (Spec 003 v1.5.0 FR-24 / D37 / EC-45):
 * - `mode="apply"`: triggered from the Read-view `"Aplicar transposición"` action.
 * - `mode="submit"`: triggered when submitting with an unapplied visual transposition,
 *   letting the musician choose `"Aplicar y guardar"`, `"Guardar tono original"`, or `"Cancelar"`.
 */
export function ApplyTranspositionDialog({
  open,
  mode,
  semitones,
  currentKey,
  onConfirmApply,
  onKeepOriginal,
  onCancel,
}: ApplyTranspositionDialogProps) {
  if (semitones === 0) return null

  const offsetLabel = formatSemitoneOffset(semitones)
  const nextKey = currentKey ? transposeMusicalKey(currentKey, semitones) : null

  const title =
    mode === 'submit'
      ? CHORD_SHEET_COPY.transposeSubmitDialogTitle
      : CHORD_SHEET_COPY.transposeApplyDialogTitle

  const primaryDescription =
    mode === 'submit'
      ? CHORD_SHEET_COPY.transposeSubmitDialogDescription(offsetLabel)
      : CHORD_SHEET_COPY.transposeApplyDialogDescription(offsetLabel)

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel()
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-1.5 text-sm text-muted-foreground">
              <p>{primaryDescription}</p>
              {currentKey && nextKey && nextKey !== currentKey && (
                <p className="font-medium text-foreground">
                  {CHORD_SHEET_COPY.transposeApplyKeyUpdateNote(
                    currentKey,
                    nextKey,
                  )}
                </p>
              )}
              {mode === 'apply' && (
                <p>{CHORD_SHEET_COPY.transposeApplySaveReminder}</p>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
          <AlertDialogCancel onClick={onCancel}>
            {CHORD_SHEET_COPY.cancel}
          </AlertDialogCancel>

          {mode === 'submit' && onKeepOriginal && (
            <Button type="button" variant="secondary" onClick={onKeepOriginal}>
              {CHORD_SHEET_COPY.transposeSubmitKeepOriginal}
            </Button>
          )}

          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault()
              onConfirmApply()
            }}
          >
            {mode === 'submit'
              ? CHORD_SHEET_COPY.transposeSubmitApplyAndSave
              : CHORD_SHEET_COPY.transposeApplyConfirmAction}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
