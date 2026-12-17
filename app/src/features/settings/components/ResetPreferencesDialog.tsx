import { useRef, type RefObject } from 'react'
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
import { SETTINGS_COPY } from '../utils/settingsConstants'

export interface ResetPreferencesDialogProps {
  open: boolean
  disabled: boolean
  triggerRef: RefObject<HTMLButtonElement | null>
  focusAfterResetRef: RefObject<HTMLHeadingElement | null>
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}

/**
 * Confirmation dialog for resetting all 11 synced preferences to defaults.
 * Routes focus deterministically on close: to the section heading
 * (`tabIndex={-1}`) when confirmed (or when the trigger became disabled by a
 * remote reset), and back to the trigger button when canceled.
 */
export function ResetPreferencesDialog({
  open,
  disabled,
  triggerRef,
  focusAfterResetRef,
  onOpenChange,
  onConfirm,
}: ResetPreferencesDialogProps) {
  const didConfirmRef = useRef(false)

  const handleConfirm = () => {
    didConfirmRef.current = true
    onConfirm()
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (disabled && !nextOpen) return
    onOpenChange(nextOpen)
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          if (didConfirmRef.current || triggerRef.current?.disabled) {
            didConfirmRef.current = false
            focusAfterResetRef.current?.focus()
            return
          }
          triggerRef.current?.focus()
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{SETTINGS_COPY.resetDialogTitle}</AlertDialogTitle>
          <AlertDialogDescription>
            {SETTINGS_COPY.resetDialogDescription}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel
            disabled={disabled}
            onClick={() => {
              didConfirmRef.current = false
            }}
            className="cursor-pointer"
          >
            {SETTINGS_COPY.resetDialogCancel}
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={disabled}
            onClick={handleConfirm}
            className="cursor-pointer"
          >
            {SETTINGS_COPY.resetDialogConfirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
