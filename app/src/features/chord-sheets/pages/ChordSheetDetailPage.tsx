import { useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Guitar,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@/shared/components/shadcn/ui/alert'
import { Badge } from '@/shared/components/shadcn/ui/badge'
import { Button } from '@/shared/components/shadcn/ui/button'
import { Skeleton } from '@/shared/components/shadcn/ui/skeleton'
import { useSessionStore } from '@/shared/stores/session.store'
import { cn } from '@/shared/utils/cn'
import { useDeleteChordSheet } from '../apis/mutations/chordSheet.mutations'
import { useChordSheet } from '../apis/queries/chordSheet.queries'
import { ChordSheetNotFound } from '../components/ChordSheetNotFound'
import { DeleteChordSheetDialog } from '../components/DeleteChordSheetDialog'
import { DetailChordsMobileBar } from '../components/DetailChordsMobileBar'
import { UsedChordsPanel } from '../components/UsedChordsPanel'
import type {
  ChordSheet,
  ChordSheetNavState,
} from '../interfaces/chordSheet.interface'
import {
  CHORD_SHEET_COPY,
  CHORD_SHEETS_ROUTES,
} from '../utils/chordSheetConstants'
import { extractUsedChords } from '../utils/extractUsedChords'
import {
  formatCapo,
  formatEditedLabel,
  formatInstrument,
  formatShortSpanishDate,
  formatTempo,
} from '../utils/formatChordSheet'

const DETAIL_USED_CHORDS_ASIDE_ID = 'detail-used-chords-aside'

function resolveBackToList(state: unknown): string {
  if (
    typeof state === 'object' &&
    state !== null &&
    'fromSearch' in state &&
    typeof (state as ChordSheetNavState).fromSearch === 'string' &&
    (state as ChordSheetNavState).fromSearch!.startsWith('?')
  ) {
    return `${CHORD_SHEETS_ROUTES.list}${(state as ChordSheetNavState).fromSearch}`
  }
  return CHORD_SHEETS_ROUTES.list
}

function DetailSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Cargando hoja de acordes…"
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col gap-3">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-4 w-56" />
      </div>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-7 w-24 rounded-full" />
        <Skeleton className="h-7 w-16 rounded-full" />
        <Skeleton className="h-7 w-24 rounded-full" />
      </div>
      <Skeleton className="h-80 w-full rounded-2xl" />
    </div>
  )
}

interface ChordSheetDetailContentProps {
  sheet: ChordSheet
  backToListUrl: string
  navState?: ChordSheetNavState
  isDeleting: boolean
  onDeleteRequest: () => void
}

/**
 * Keyed per `sheet.id` so local desktop panel visibility and chord voicing
 * selections reset cleanly when navigating between songs without `useEffect` (D32).
 */
function ChordSheetDetailContent({
  sheet,
  backToListUrl,
  navState,
  isDeleting,
  onDeleteRequest,
}: ChordSheetDetailContentProps) {
  const [showDesktopChords, setShowDesktopChords] = useState(true)
  const [voicingBySymbol, setVoicingBySymbol] = useState<
    Record<string, number>
  >({})

  const usedChords = extractUsedChords(sheet.content, sheet.instrument)
  const hasUsedChords = usedChords.length > 0
  const showTwoColumnLayout = hasUsedChords && showDesktopChords
  const editedLabel = formatEditedLabel(sheet.createdAt, sheet.updatedAt)

  const handleVoicingChange = (canonicalSymbol: string, nextIndex: number) => {
    setVoicingBySymbol((prev) => ({
      ...prev,
      [canonicalSymbol]: nextIndex,
    }))
  }

  return (
    <div
      className={cn(
        'mx-auto flex w-full flex-col gap-6 px-4 py-8 sm:py-10',
        showTwoColumnLayout ? 'max-w-6xl' : 'max-w-4xl',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={backToListUrl}
          className="inline-flex scroll-mt-20 items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {CHORD_SHEET_COPY.backToList}
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {hasUsedChords && (
            <Button
              type="button"
              variant="outline"
              aria-expanded={showDesktopChords}
              aria-controls={
                showDesktopChords ? DETAIL_USED_CHORDS_ASIDE_ID : undefined
              }
              onClick={() => setShowDesktopChords((prev) => !prev)}
              className="hidden scroll-mt-20 lg:inline-flex"
            >
              {showDesktopChords ? (
                <PanelRightClose aria-hidden="true" />
              ) : (
                <PanelRightOpen aria-hidden="true" />
              )}
              {showDesktopChords
                ? CHORD_SHEET_COPY.detailHideChords
                : CHORD_SHEET_COPY.detailShowChords(usedChords.length)}
            </Button>
          )}

          <Button variant="outline" asChild>
            <Link to={CHORD_SHEETS_ROUTES.edit(sheet.id)} state={navState}>
              <Pencil />
              {CHORD_SHEET_COPY.editAction}
            </Link>
          </Button>

          <Button
            type="button"
            variant="destructive"
            disabled={isDeleting}
            onClick={onDeleteRequest}
            className="scroll-mt-20"
          >
            <Trash2 />
            {CHORD_SHEET_COPY.deleteAction}
          </Button>
        </div>
      </div>

      <header className="flex flex-col gap-3">
        <h1 className="font-heading text-3xl font-bold tracking-tight wrap-break-word text-foreground sm:text-4xl">
          {sheet.name}
        </h1>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Calendar aria-hidden="true" className="size-4 shrink-0" />
            <span>Creada el {formatShortSpanishDate(sheet.createdAt)}</span>
          </span>
          {editedLabel ? <span>{editedLabel}</span> : null}
        </div>
      </header>

      <section
        aria-label="Metadatos musicales"
        className="flex flex-wrap items-center gap-2"
      >
        {sheet.key !== null && (
          <Badge
            variant="default"
            className="h-auto px-3 py-1 font-mono text-xs"
          >
            {CHORD_SHEET_COPY.fieldKey}: {sheet.key}
          </Badge>
        )}

        <Badge
          variant="secondary"
          className="h-auto gap-1.5 px-3 py-1 text-xs"
        >
          <Guitar aria-hidden="true" className="size-3.5" />
          {formatInstrument(sheet.instrument)}
        </Badge>

        {formatTempo(sheet.tempo) !== null && (
          <Badge variant="outline" className="h-auto px-3 py-1 text-xs">
            {formatTempo(sheet.tempo)}
          </Badge>
        )}

        <Badge variant="outline" className="h-auto px-3 py-1 text-xs">
          {CHORD_SHEET_COPY.fieldCapo}: {formatCapo(sheet.capo)}
        </Badge>
      </section>

      {hasUsedChords && (
        <DetailChordsMobileBar
          usedChords={usedChords}
          capo={sheet.capo}
          voicingBySymbol={voicingBySymbol}
          onVoicingChange={handleVoicingChange}
        />
      )}

      <div
        className={cn(
          'grid grid-cols-1 gap-6',
          showTwoColumnLayout &&
            'lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_24rem]',
        )}
      >
        <section
          aria-label={CHORD_SHEET_COPY.sectionContent}
          className="min-w-0 rounded-2xl border border-border bg-card shadow-xs"
        >
          <pre
            tabIndex={0}
            aria-label={CHORD_SHEET_COPY.contentAriaLabel}
            className="overflow-x-auto p-5 font-mono text-sm leading-relaxed whitespace-pre text-foreground focus-visible:rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:p-7 sm:text-base"
          >
            {sheet.content}
          </pre>
        </section>

        {showTwoColumnLayout && (
          <aside
            id={DETAIL_USED_CHORDS_ASIDE_ID}
            aria-label={CHORD_SHEET_COPY.usedChordsTitle}
            className="hidden lg:sticky lg:top-20 lg:block"
          >
            <UsedChordsPanel
              usedChords={usedChords}
              capo={sheet.capo}
              voicingBySymbol={voicingBySymbol}
              onVoicingChange={handleVoicingChange}
              variant="detail-desktop"
            />
          </aside>
        )}
      </div>
    </div>
  )
}

export function ChordSheetDetailPage() {
  const { chordSheetId } = useParams<{ chordSheetId: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const authorId = useSessionStore((state) => state.profile?.id)

  const navState = (location.state as ChordSheetNavState | null) ?? undefined
  const backToListUrl = resolveBackToList(navState)

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [hasDeleted, setHasDeleted] = useState(false)

  const {
    data: sheet,
    isLoading,
    isError,
    error,
    refetch,
  } = useChordSheet(authorId, hasDeleted ? undefined : chordSheetId)
  const deleteMutation = useDeleteChordSheet(authorId ?? '')

  const isNotFoundOrDenied =
    isError && (error.status === 403 || error.status === 404)

  const handleConfirmDelete = async () => {
    if (!sheet) return
    try {
      setHasDeleted(true)
      await deleteMutation.mutateAsync(sheet.id)
      setDeleteDialogOpen(false)
      toast.success(CHORD_SHEET_COPY.toastDeleted, {
        id: 'chord-sheet-deleted',
      })
      void navigate(backToListUrl, { replace: true })
    } catch {
      setHasDeleted(false)
      toast.error(CHORD_SHEET_COPY.toastDeleteError, {
        id: 'chord-sheet-delete-error',
      })
    }
  }

  if (sheet) {
    return (
      <>
        <ChordSheetDetailContent
          key={sheet.id}
          sheet={sheet}
          backToListUrl={backToListUrl}
          navState={navState}
          isDeleting={deleteMutation.isPending}
          onDeleteRequest={() => setDeleteDialogOpen(true)}
        />

        <DeleteChordSheetDialog
          open={deleteDialogOpen}
          sheetName={sheet.name}
          isPending={deleteMutation.isPending}
          onOpenChange={setDeleteDialogOpen}
          onConfirm={() => void handleConfirmDelete()}
        />
      </>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 sm:py-10">
      {isLoading ? (
        <DetailSkeleton />
      ) : isNotFoundOrDenied ? (
        <ChordSheetNotFound backTo={backToListUrl} />
      ) : isError ? (
        <div className="flex flex-col gap-4">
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
      ) : null}
    </div>
  )
}
