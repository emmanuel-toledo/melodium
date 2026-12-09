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
import { transposeMusicalKey } from '../../utils/chordSheetContent'
import { transposeChordSymbol } from '@/shared/utils/chordTheory'

export interface GuitarToPianoCapoDialogProps {
  open: boolean
  capo: number
  sampleChord: string
  currentKey: MusicalKey | null
  onTransposeAndSwitch: () => void
  onKeepOriginalAndSwitch: () => void
  onCancel: () => void
}

/**
 * Accessible `AlertDialog` triggered when switching `Instrumento original`
 * from Guitar (`1 <= capo <= 11`, `>= 1` bracketed chord) to Piano (Spec 008 FR-5).
 * Offers a live concrete example from the sheet's first chord (`[Am] → [Em]`),
 * previews any automatic `Tonalidad` shift, and supports 3 clear choices:
 * `"Transponer acordes"`, `"Mantener acordes originales"`, or `"Cancelar"`.
 */
export function GuitarToPianoCapoDialog({
  open,
  capo,
  sampleChord,
  currentKey,
  onTransposeAndSwitch,
  onKeepOriginalAndSwitch,
  onCancel,
}: GuitarToPianoCapoDialogProps) {
  if (capo <= 0 || capo % 12 === 0 || sampleChord.trim().length === 0) {
    return null
  }

  const transposedExample = transposeChordSymbol(sampleChord, capo)
  const nextKey = currentKey ? transposeMusicalKey(currentKey, capo) : null

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel()
      }}
    >
      <AlertDialogContent data-slot="guitar-to-piano-capo-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {CHORD_SHEET_COPY.capoConversionTitle}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-1.5 text-sm text-muted-foreground">
              <p>
                {CHORD_SHEET_COPY.capoConversionDescription(
                  capo,
                  sampleChord,
                  transposedExample,
                )}
              </p>
              {currentKey && nextKey && nextKey !== currentKey && (
                <p className="font-medium text-foreground">
                  {CHORD_SHEET_COPY.capoConversionKeyNote(currentKey, nextKey)}
                </p>
              )}
              <p>{CHORD_SHEET_COPY.capoConversionSaveReminder}</p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
          <AlertDialogCancel>{CHORD_SHEET_COPY.cancel}</AlertDialogCancel>

          <Button
            type="button"
            variant="secondary"
            onClick={onKeepOriginalAndSwitch}
          >
            {CHORD_SHEET_COPY.capoConversionKeepAction}
          </Button>

          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault()
              onTransposeAndSwitch()
            }}
          >
            {CHORD_SHEET_COPY.capoConversionTransposeAction}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
