import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useSessionStore } from '@/shared/stores/session.store'
import { useCreateChordSheet } from '../apis/mutations/chordSheet.mutations'
import {
  ChordSheetForm,
  type ChordSheetFormSubmitHelpers,
} from '../components/editor/ChordSheetForm'
import type { CreateChordSheetInput } from '../interfaces/chordSheet.interface'
import type { ChordSheetFormValues } from '../types/chordSheet.form.type'
import {
  CHORD_SHEET_COPY,
  CHORD_SHEETS_ROUTES,
} from '../utils/chordSheetConstants'

export function ChordSheetCreatePage() {
  const authorId = useSessionStore((state) => state.profile?.id ?? '')
  const navigate = useNavigate()
  const createMutation = useCreateChordSheet(authorId)

  const handleSubmit = async (
    input: CreateChordSheetInput,
    values: ChordSheetFormValues,
    helpers: ChordSheetFormSubmitHelpers,
  ) => {
    try {
      const { id } = await createMutation.mutateAsync(input)
      helpers.bypassNextNavigation()
      helpers.resetForm(values)
      toast.success(CHORD_SHEET_COPY.toastCreated, {
        id: 'chord-sheet-created',
      })
      void navigate(CHORD_SHEETS_ROUTES.detail(id))
    } catch {
      helpers.resetBypass()
      toast.error(CHORD_SHEET_COPY.toastSaveError, {
        id: 'chord-sheet-save-error',
      })
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ChordSheetForm
        mode="create"
        backTo={CHORD_SHEETS_ROUTES.list}
        backLabel={CHORD_SHEET_COPY.backToList}
        pageTitle={CHORD_SHEET_COPY.createTitle}
        cancelTo={CHORD_SHEETS_ROUTES.list}
        isSubmitting={createMutation.isPending}
        onSubmit={handleSubmit}
      />
    </div>
  )
}
