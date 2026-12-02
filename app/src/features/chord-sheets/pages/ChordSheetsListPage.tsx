import { useState } from 'react'
import { AlertCircle, ArrowLeft, Plus, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@/shared/components/shadcn/ui/alert'
import { Button } from '@/shared/components/shadcn/ui/button'
import { Skeleton } from '@/shared/components/shadcn/ui/skeleton'
import { useSessionStore } from '@/shared/stores/session.store'
import { useDeleteChordSheet } from '../apis/mutations/chordSheet.mutations'
import { useChordSheets } from '../apis/queries/chordSheet.queries'
import { ChordSheetCard } from '../components/ChordSheetCard'
import { ChordSheetEmptyState } from '../components/ChordSheetEmptyState'
import { ChordSheetToolbar } from '../components/ChordSheetToolbar'
import { DeleteChordSheetDialog } from '../components/DeleteChordSheetDialog'
import { useChordSheetFilters } from '../hooks/useChordSheetFilters'
import type { ChordSheet } from '../interfaces/chordSheet.interface'
import {
  CHORD_SHEET_COPY,
  CHORD_SHEETS_ROUTES,
} from '../utils/chordSheetConstants'
import { filterAndSortChordSheets } from '../utils/filterAndSortChordSheets'

function ListSkeletonGrid() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Cargando hojas de acordes…"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6"
        >
          <Skeleton className="h-6 w-3/4" />
          <div className="flex gap-2">
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-5 w-10 rounded-full" />
          </div>
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-4 w-24" />
          <div className="flex justify-end gap-2 pt-2">
            <Skeleton className="h-8 w-20 rounded-full" />
            <Skeleton className="h-8 w-20 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function ChordSheetsListPage() {
  const authorId = useSessionStore((state) => state.profile?.id)
  const {
    filters,
    hasActiveFilters,
    currentSearch,
    setQuery,
    setKey,
    setSort,
    clearFilters,
  } = useChordSheetFilters()

  const { data: sheets = [], isLoading, isError, refetch } = useChordSheets(
    authorId,
  )
  const deleteMutation = useDeleteChordSheet(authorId ?? '')

  const [sheetToDelete, setSheetToDelete] = useState<ChordSheet | null>(null)

  const filteredSheets = filterAndSortChordSheets(sheets, filters)

  const handleConfirmDelete = async () => {
    if (!sheetToDelete) return
    try {
      await deleteMutation.mutateAsync(sheetToDelete.id)
      setSheetToDelete(null)
      toast.success(CHORD_SHEET_COPY.toastDeleted, {
        id: 'chord-sheet-deleted',
      })
    } catch {
      toast.error(CHORD_SHEET_COPY.toastDeleteError, {
        id: 'chord-sheet-delete-error',
      })
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:py-10">
      <div className="flex flex-col gap-4">
        <Link
          to={CHORD_SHEETS_ROUTES.home}
          className="inline-flex w-fit scroll-mt-20 items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {CHORD_SHEET_COPY.backToHome}
        </Link>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-1.5">
            <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              {CHORD_SHEET_COPY.listTitle}
            </h1>
            <p className="text-sm text-muted-foreground sm:text-base">
              {CHORD_SHEET_COPY.listSubtitle}
            </p>
          </div>

          <Button asChild className="w-full scroll-mt-20 sm:w-auto gap-x-2" variant="default">
            <Link to={CHORD_SHEETS_ROUTES.create}>
              <Plus />
              {CHORD_SHEET_COPY.newCta}
            </Link>
          </Button>
        </div>
      </div>

      {isLoading ? (
        <ListSkeletonGrid />
      ) : isError ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>{CHORD_SHEET_COPY.listLoadError}</AlertTitle>
          <AlertDescription className="mt-2 flex flex-col items-start gap-3">
            <span>Revisa tu conexión e intenta cargar tus hojas nuevamente.</span>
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
      ) : sheets.length === 0 ? (
        <ChordSheetEmptyState variant="library" />
      ) : (
        <>
          <ChordSheetToolbar
            filters={filters}
            hasActiveFilters={hasActiveFilters}
            visibleCount={filteredSheets.length}
            totalCount={sheets.length}
            onQueryChange={setQuery}
            onKeyChange={setKey}
            onSortChange={setSort}
            onClearFilters={clearFilters}
          />

          {filteredSheets.length === 0 ? (
            <ChordSheetEmptyState
              variant="filtered"
              onClearFilters={clearFilters}
            />
          ) : (
            <section aria-label="Lista de hojas de acordes">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredSheets.map((sheet) => (
                  <ChordSheetCard
                    key={sheet.id}
                    sheet={sheet}
                    fromSearch={currentSearch}
                    onDeleteRequest={setSheetToDelete}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <DeleteChordSheetDialog
        open={sheetToDelete !== null}
        sheetName={sheetToDelete?.name ?? ''}
        isPending={deleteMutation.isPending}
        onOpenChange={(open) => {
          if (!open) setSheetToDelete(null)
        }}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  )
}
