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
import { CHORD_SHEET_COPY } from '../../utils/chordSheetConstants'

interface UnsavedChangesDialogProps {
  open: boolean
  onStay: () => void
  onLeave: () => void
}

export function UnsavedChangesDialog({
  open,
  onStay,
  onLeave,
}: UnsavedChangesDialogProps) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onStay()
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {CHORD_SHEET_COPY.unsavedDialogTitle}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {CHORD_SHEET_COPY.unsavedDialogDescription}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onStay}>
            {CHORD_SHEET_COPY.unsavedStay}
          </AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onLeave}>
            {CHORD_SHEET_COPY.unsavedLeave}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
