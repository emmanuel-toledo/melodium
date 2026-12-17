import { AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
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
import { ChordSheetNotFound } from '../components/common/ChordSheetNotFound'
import {
  ChordSheetForm,
  type ChordSheetFormSubmitHelpers,
} from '../components/editor/ChordSheetForm'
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
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="border-b border-border/80 bg-card/85">
        <div className="flex w-full items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-28 rounded-full" />
            <Skeleton className="h-6 w-52" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-28 rounded-full" />
            <Skeleton className="h-9 w-32 rounded-full" />
          </div>
        </div>
      </div>

      <div className="flex min-h-0 w-full flex-1">
        <div className="hidden w-80 shrink-0 flex-col gap-3 border-r border-border/80 p-4 lg:flex xl:w-[21rem]">
          <Skeleton className="h-10 w-full rounded-xl" />
          <div className="grid grid-cols-2 gap-2.5">
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-36 w-full rounded-xl" />
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col p-4 lg:p-5">
          <Skeleton className="min-h-[60dvh] w-full flex-1 rounded-2xl lg:min-h-0" />
        </div>

        <div className="hidden w-[18.5rem] shrink-0 flex-col gap-4 border-l border-border/80 p-4 xl:flex xl:w-80 xl:p-5">
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>
      </div>
    </div>
  )
}

export function ChordSheetEditPage() {
  const { chordSheetId } = useParams<{ chordSheetId: string }>()
  const location = useLocation()
  const authorId = useSessionStore((state) => state.profile?.id)

  const navState = (location.state as ChordSheetNavState | null) ?? undefined
  const backToListUrl =
    typeof navState?.fromSearch === 'string' &&
    navState.fromSearch.startsWith('?')
      ? `${CHORD_SHEETS_ROUTES.list}${navState.fromSearch}`
      : CHORD_SHEETS_ROUTES.list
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
      helpers.resetForm({
        ...values,
        name: input.name,
        tempo: input.tempo === null ? '' : String(input.tempo),
        capo: input.instrument === 'piano' ? '0' : values.capo,
        content: input.content,
      })
      toast.success(CHORD_SHEET_COPY.toastUpdated, {
        id: 'chord-sheet-updated',
      })
    } catch (submitError) {
      const message =
        isApiError(submitError) &&
        (submitError.status === 404 || submitError.status === 403)
          ? CHORD_SHEET_COPY.toastNotFoundOnSave
          : CHORD_SHEET_COPY.toastSaveError
      toast.error(message, { id: 'chord-sheet-save-error' })
    }
  }

  if (isLoading || (!authorId && Boolean(chordSheetId))) {
    return <EditSkeleton />
  }

  if (isNotFoundOrDenied) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 sm:py-10">
        <ChordSheetNotFound backTo={backToListUrl} />
      </div>
    )
  }

  if (isError) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-8 sm:py-10">
        <Link
          to={backToListUrl}
          className="inline-flex w-fit scroll-mt-20 items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {CHORD_SHEET_COPY.backToList}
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
    )
  }

  if (!sheet) {
    return null
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Keyed mount hydrates defaultValues cleanly without useEffect (D10). */}
      <ChordSheetForm
        key={sheet.id}
        mode="edit"
        defaultValues={toChordSheetFormValues(sheet)}
        backTo={backToListUrl}
        backLabel={CHORD_SHEET_COPY.backToList}
        cancelTo={detailUrl}
        cancelState={navState}
        isSubmitting={updateMutation.isPending}
        onSubmit={handleSubmit}
      />
    </div>
  )
}
