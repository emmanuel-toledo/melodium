import { ArrowLeft } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useSessionStore } from '@/shared/stores/session.store'
import { useCreateChordSheet } from '../apis/mutations/chordSheet.mutations'
import {
  ChordSheetForm,
  type ChordSheetFormSubmitHelpers,
} from '../components/ChordSheetForm'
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
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:py-10">
      <div className="flex flex-col gap-3">
        <Link
          to={CHORD_SHEETS_ROUTES.list}
          className="inline-flex w-fit scroll-mt-20 items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {CHORD_SHEET_COPY.backToList}
        </Link>

        <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {CHORD_SHEET_COPY.createTitle}
        </h1>
      </div>

      <ChordSheetForm
        mode="create"
        cancelTo={CHORD_SHEETS_ROUTES.list}
        isSubmitting={createMutation.isPending}
        onSubmit={handleSubmit}
      />
    </div>
  )
}
