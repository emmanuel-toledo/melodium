import { useState } from 'react'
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
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { useSessionStore } from '@/shared/stores/session.store'
import { useDeleteChordSheet } from '../apis/mutations/chordSheet.mutations'
import { useChordSheet } from '../apis/queries/chordSheet.queries'
import { ChordDiagramModal } from '../components/chords/ChordDiagramModal'
import { ChordPreviewHoverCard } from '../components/chords/ChordPreviewHoverCard'
import {
  ChordSheetReader,
  type ChordInteractionEvent,
} from '../components/chords/ChordSheetReader'
import { ChordSheetNotFound } from '../components/common/ChordSheetNotFound'
import { DeleteChordSheetDialog } from '../components/common/DeleteChordSheetDialog'
import { ChordSheetDetailChordsPanel } from '../components/detail/ChordSheetDetailChordsPanel'
import { ChordSheetDetailHeader } from '../components/detail/ChordSheetDetailHeader'
import { ChordSheetDetailToolbar } from '../components/detail/ChordSheetDetailToolbar'
import type {
  ChordSheet,
  ChordSheetNavState,
} from '../interfaces/chordSheet.interface'
import { useChordSheetDetailStore } from '../stores/chordSheetDetail.store'
import {
  CHORD_SHEET_COPY,
  CHORD_SHEETS_ROUTES,
} from '../utils/chordSheetConstants'
import {
  transposeChordSheetContent,
  transposeMusicalKey,
} from '../utils/chordSheetContent'
import { extractUsedChords } from '../utils/extractUsedChords'

const DETAIL_USED_CHORDS_ASIDE_ID = 'detail-used-chords-aside'
const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)'
const WIDE_DESKTOP_MEDIA_QUERY = '(min-width: 1280px)'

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

function DetailStudioSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Cargando hoja de acordes…"
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex flex-col gap-2.5 border-b border-border/80 bg-card/85 px-4 py-3 sm:px-5">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-7 w-64 max-w-full" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-24 rounded-full" />
            <Skeleton className="h-9 w-20 rounded-full" />
            <Skeleton className="size-9 rounded-full" />
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 border-t border-border/60 pt-2">
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-6 w-28 rounded-full" />
        </div>
      </div>

      <div className="flex min-h-0 flex-1 gap-4 p-4 sm:p-5">
        <Skeleton className="hidden w-80 shrink-0 rounded-2xl xl:block" />
        <Skeleton className="min-h-80 flex-1 rounded-2xl" />
      </div>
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
 * Keyed per `sheet.id` so temporary transposition, chord voicing selections,
 * hover/modal overlays, and mobile drawer state reset cleanly when navigating
 * between songs without `useEffect` (Spec 006 D4, EC-4).
 */
function ChordSheetDetailContent({
  sheet,
  backToListUrl,
  navState,
  isDeleting,
  onDeleteRequest,
}: ChordSheetDetailContentProps) {
  const isDesktop = useMediaQuery(DESKTOP_MEDIA_QUERY)
  const isWideDesktop = useMediaQuery(WIDE_DESKTOP_MEDIA_QUERY)

  const persistedChordsOpen = useChordSheetDetailStore(
    (state) => state.chordsPanelOpen,
  )
  const hasCustomChordsLayout = useChordSheetDetailStore(
    (state) => state.hasCustomChordsLayout,
  )
  const readerFontScale = useChordSheetDetailStore(
    (state) => state.readerFontScale,
  )
  const toggleChordsPanel = useChordSheetDetailStore(
    (state) => state.toggleChordsPanel,
  )
  const increaseFontScale = useChordSheetDetailStore(
    (state) => state.increaseFontScale,
  )
  const decreaseFontScale = useChordSheetDetailStore(
    (state) => state.decreaseFontScale,
  )
  const resetFontScale = useChordSheetDetailStore(
    (state) => state.resetFontScale,
  )

  const [transposeSemitones, setTransposeSemitones] = useState(0)
  const [voicingBySymbol, setVoicingBySymbol] = useState<
    Record<string, number>
  >({})
  const [hoveredChord, setHoveredChord] =
    useState<ChordInteractionEvent | null>(null)
  const [modalChord, setModalChord] = useState<ChordInteractionEvent | null>(
    null,
  )
  const [mobileChordsOpen, setMobileChordsOpen] = useState(false)

  const baseUsedChords = extractUsedChords(sheet.content, sheet.instrument)
  const hasChords = baseUsedChords.length > 0
  const effectiveTransposeSemitones = hasChords ? transposeSemitones : 0
  const displayContent =
    effectiveTransposeSemitones === 0
      ? sheet.content
      : transposeChordSheetContent(sheet.content, effectiveTransposeSemitones)
          .nextContent
  const usedChords =
    effectiveTransposeSemitones === 0
      ? baseUsedChords
      : extractUsedChords(displayContent, sheet.instrument)

  const transposedKey =
    sheet.key !== null && effectiveTransposeSemitones !== 0
      ? transposeMusicalKey(sheet.key, effectiveTransposeSemitones)
      : null

  const desktopChordsOpen = hasCustomChordsLayout
    ? persistedChordsOpen
    : isWideDesktop
  const isChordsOpen = hasChords
    ? isDesktop
      ? desktopChordsOpen
      : mobileChordsOpen
    : false

  const handleToggleChords = () => {
    if (!hasChords) return
    if (isDesktop) {
      toggleChordsPanel(desktopChordsOpen)
      return
    }
    setMobileChordsOpen((prev) => !prev)
  }

  const handleTransposeChange = (nextSemitones: number) => {
    setHoveredChord(null)
    setModalChord(null)
    setTransposeSemitones(nextSemitones)
  }

  const handleVoicingChange = (canonicalSymbol: string, nextIndex: number) => {
    setVoicingBySymbol((prev) => ({
      ...prev,
      [canonicalSymbol]: nextIndex,
    }))
  }

  const handleChordHover = (event: ChordInteractionEvent) => {
    if (modalChord !== null) return
    setHoveredChord(event)
  }

  const handleChordHoverEnd = () => {
    setHoveredChord(null)
  }

  const handleChordClick = (event: ChordInteractionEvent) => {
    setHoveredChord(null)
    setModalChord(event)
  }

  return (
    <>
      <div
        data-slot="detail-studio"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && hoveredChord !== null) {
            setHoveredChord(null)
          }
        }}
        className="flex min-h-0 flex-1 flex-col"
      >
        <ChordSheetDetailHeader
          sheet={sheet}
          backToListUrl={backToListUrl}
          navState={navState}
          usedChordsCount={usedChords.length}
          transposedKey={transposedKey}
          isDesktop={isDesktop}
          isChordsOpen={isChordsOpen}
          chordsPanelId={DETAIL_USED_CHORDS_ASIDE_ID}
          isDeleting={isDeleting}
          onToggleChords={handleToggleChords}
          onDeleteRequest={onDeleteRequest}
        />

        <div
          data-slot="detail-studio-workspace"
          className="flex min-h-0 w-full flex-1 flex-col lg:flex-row lg:overflow-hidden"
        >
          {hasChords && (
            <ChordSheetDetailChordsPanel
              id={DETAIL_USED_CHORDS_ASIDE_ID}
              isDesktop={isDesktop}
              isOpen={isChordsOpen}
              onOpenChange={setMobileChordsOpen}
              capo={sheet.capo}
              transposeSemitones={effectiveTransposeSemitones}
              usedChords={usedChords}
              voicingBySymbol={voicingBySymbol}
              onVoicingChange={handleVoicingChange}
            />
          )}

          <section
            aria-label={CHORD_SHEET_COPY.sectionContent}
            data-slot="detail-reading-canvas"
            className="flex min-h-0 min-w-0 flex-1 flex-col p-3 sm:p-4 lg:p-5"
          >
            <div className="flex min-h-0 flex-1 flex-col gap-3 rounded-2xl border border-border/80 bg-card p-4 shadow-xs sm:p-6">
              <ChordSheetDetailToolbar
                hasChords={hasChords}
                currentKey={sheet.key}
                transposeSemitones={effectiveTransposeSemitones}
                onTransposeChange={handleTransposeChange}
                fontScale={readerFontScale}
                onDecreaseFontScale={decreaseFontScale}
                onIncreaseFontScale={increaseFontScale}
                onResetFontScale={resetFontScale}
              />

              <ChordSheetReader
                content={sheet.content}
                transposeSemitones={effectiveTransposeSemitones}
                fontScale={readerFontScale}
                emptyMessage={CHORD_SHEET_COPY.detailReaderEmptyState}
                onChordHover={handleChordHover}
                onChordHoverEnd={handleChordHoverEnd}
                onChordClick={handleChordClick}
              />
            </div>
          </section>
        </div>
      </div>

      {/* Parent-owned chord diagram overlays synced with the left chords panel */}
      <ChordPreviewHoverCard
        hoveredChord={modalChord === null ? hoveredChord : null}
        instrument={sheet.instrument}
        capo={sheet.capo}
        voicingBySymbol={voicingBySymbol}
      />

      <ChordDiagramModal
        chord={modalChord}
        instrument={sheet.instrument}
        capo={sheet.capo}
        voicingBySymbol={voicingBySymbol}
        onVoicingChange={handleVoicingChange}
        onClose={() => setModalChord(null)}
      />
    </>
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
  const [deletingSheet, setDeletingSheet] = useState<ChordSheet | null>(null)
  const hasDeleted = deletingSheet !== null

  const {
    data: sheet,
    isLoading,
    isError,
    error,
    refetch,
  } = useChordSheet(authorId, hasDeleted ? undefined : chordSheetId)
  const deleteMutation = useDeleteChordSheet(authorId ?? '')

  const activeSheet = sheet ?? deletingSheet
  const isNotFoundOrDenied =
    isError && (error.status === 403 || error.status === 404)

  const handleConfirmDelete = async () => {
    if (!activeSheet) return
    try {
      setDeletingSheet(activeSheet)
      await deleteMutation.mutateAsync(activeSheet.id)
      setDeleteDialogOpen(false)
      toast.success(CHORD_SHEET_COPY.toastDeleted, {
        id: 'chord-sheet-deleted',
      })
      void navigate(backToListUrl, { replace: true })
    } catch {
      setDeletingSheet(null)
      toast.error(CHORD_SHEET_COPY.toastDeleteError, {
        id: 'chord-sheet-delete-error',
      })
    }
  }

  if (activeSheet) {
    return (
      <>
        <ChordSheetDetailContent
          key={activeSheet.id}
          sheet={activeSheet}
          backToListUrl={backToListUrl}
          navState={navState}
          isDeleting={deleteMutation.isPending}
          onDeleteRequest={() => setDeleteDialogOpen(true)}
        />

        <DeleteChordSheetDialog
          open={deleteDialogOpen}
          sheetName={activeSheet.name}
          isPending={deleteMutation.isPending}
          onOpenChange={setDeleteDialogOpen}
          onConfirm={() => void handleConfirmDelete()}
        />
      </>
    )
  }

  if (isLoading) {
    return <DetailStudioSkeleton />
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8 sm:py-10">
      {isNotFoundOrDenied ? (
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
