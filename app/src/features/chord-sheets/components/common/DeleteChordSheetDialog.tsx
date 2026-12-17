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
import { Spinner } from '@/shared/components/shadcn/ui/spinner'
import { CHORD_SHEET_COPY } from '../../utils/chordSheetConstants'

interface DeleteChordSheetDialogProps {
  open: boolean
  sheetName: string
  isPending: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}

export function DeleteChordSheetDialog({
  open,
  sheetName,
  isPending,
  onOpenChange,
  onConfirm,
}: DeleteChordSheetDialogProps) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isPending) onOpenChange(nextOpen)
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader className="min-w-0">
          <AlertDialogTitle className="min-w-0 break-words [overflow-wrap:anywhere]">
            {CHORD_SHEET_COPY.deleteDialogTitle(sheetName)}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {CHORD_SHEET_COPY.deleteDialogDescription}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>
            {CHORD_SHEET_COPY.cancel}
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={isPending}
            onClick={(event) => {
              // Prevent Radix auto-close so the pending spinner and error
              // recovery remain visible inside the dialog (FR-12).
              event.preventDefault()
              onConfirm()
            }}
          >
            {isPending && <Spinner data-icon="inline-start" aria-hidden="true" />}
            {isPending
              ? CHORD_SHEET_COPY.deletingAction
              : CHORD_SHEET_COPY.deleteAction}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
