import { AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@/shared/components/shadcn/ui/alert'
import { Button } from '@/shared/components/shadcn/ui/button'
import { Skeleton } from '@/shared/components/shadcn/ui/skeleton'
import { isApiError } from '@/shared/interfaces/apiError.interface'
import { useSessionStore } from '@/shared/stores/session.store'
import { useUpdateChordSheet } from '../apis/mutations/chordSheet.mutations'
import { useChordSheet } from '../apis/queries/chordSheet.queries'
import {
  ChordSheetForm,
  type ChordSheetFormSubmitHelpers,
} from '../components/ChordSheetForm'
import { ChordSheetNotFound } from '../components/ChordSheetNotFound'
import type {
  ChordSheetNavState,
  UpdateChordSheetInput,
} from '../interfaces/chordSheet.interface'
import type { ChordSheetFormValues } from '../types/chordSheet.form.type'
import { toChordSheetFormValues } from '../utils/chordSheet.schema'
import {
  CHORD_SHEET_COPY,
  CHORD_SHEETS_ROUTES,
} from '../utils/chordSheetConstants'

function EditSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Cargando editor de hoja de acordes…"
      className="flex flex-col gap-6"
    >
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-64 w-full rounded-2xl" />
      <Skeleton className="h-80 w-full rounded-2xl" />
    </div>
  )
}

export function ChordSheetEditPage() {
  const { chordSheetId } = useParams<{ chordSheetId: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const authorId = useSessionStore((state) => state.profile?.id)

  const navState = (location.state as ChordSheetNavState | null) ?? undefined
  const detailUrl = chordSheetId
    ? CHORD_SHEETS_ROUTES.detail(chordSheetId)
    : CHORD_SHEETS_ROUTES.list

  const {
    data: sheet,
    isLoading,
    isError,
    error,
    refetch,
  } = useChordSheet(authorId, chordSheetId)
  const updateMutation = useUpdateChordSheet(authorId ?? '')

  const isNotFoundOrDenied =
    isError && (error.status === 403 || error.status === 404)

  const handleSubmit = async (
    input: UpdateChordSheetInput,
    values: ChordSheetFormValues,
    helpers: ChordSheetFormSubmitHelpers,
  ) => {
    if (!chordSheetId) return
    try {
      await updateMutation.mutateAsync({ chordSheetId, input })
      helpers.bypassNextNavigation()
      helpers.resetForm(values)
      toast.success(CHORD_SHEET_COPY.toastUpdated, {
        id: 'chord-sheet-updated',
      })
      void navigate(CHORD_SHEETS_ROUTES.detail(chordSheetId), {
        state: navState,
      })
    } catch (submitError) {
      helpers.resetBypass()
      const message =
        isApiError(submitError) && submitError.status === 404
          ? CHORD_SHEET_COPY.toastNotFoundOnSave
          : CHORD_SHEET_COPY.toastSaveError
      toast.error(message, { id: 'chord-sheet-save-error' })
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:py-10">
      {isLoading ? (
        <EditSkeleton />
      ) : isNotFoundOrDenied ? (
        <ChordSheetNotFound />
      ) : isError ? (
        <div className="flex flex-col gap-4">
          <Link
            to={detailUrl}
            state={navState}
            className="inline-flex w-fit scroll-mt-20 items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            {CHORD_SHEET_COPY.backToDetail}
          </Link>

          <Alert variant="destructive" role="alert">
            <AlertCircle aria-hidden="true" />
            <AlertTitle>{CHORD_SHEET_COPY.detailLoadError}</AlertTitle>
            <AlertDescription className="mt-2 flex flex-col items-start gap-3">
              <span>Revisa tu conexión e intenta de nuevo.</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void refetch()}
                className="scroll-mt-20"
              >
                <RefreshCw data-icon="inline-start" />
                {CHORD_SHEET_COPY.retryAction}
              </Button>
            </AlertDescription>
          </Alert>
        </div>
      ) : sheet ? (
        <>
          <div className="flex flex-col gap-3">
            <Link
              to={detailUrl}
              state={navState}
              className="inline-flex w-fit scroll-mt-20 items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              {CHORD_SHEET_COPY.backToDetail}
            </Link>

            <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              {`${CHORD_SHEET_COPY.editTitle} "${sheet.name}"`}
            </h1>
          </div>

          {/* Keyed mount hydrates defaultValues cleanly without useEffect (D10). */}
          <ChordSheetForm
            key={sheet.id}
            mode="edit"
            defaultValues={toChordSheetFormValues(sheet)}
            cancelTo={detailUrl}
            cancelState={navState}
            isSubmitting={updateMutation.isPending}
            onSubmit={handleSubmit}
          />
        </>
      ) : null}
    </div>
  )
}
