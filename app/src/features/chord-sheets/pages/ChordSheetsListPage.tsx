import { useState } from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'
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
import { useDeleteChordSheet } from '../apis/mutations/chordSheet.mutations'
import { useChordSheets } from '../apis/queries/chordSheet.queries'
import { DeleteChordSheetDialog } from '../components/common/DeleteChordSheetDialog'
import { ChordSheetCreateBanner } from '../components/list/ChordSheetCreateBanner'
import { ChordSheetEmptyState } from '../components/list/ChordSheetEmptyState'
import { ChordSheetsTable } from '../components/list/ChordSheetsTable'
import { ChordSheetToolbar } from '../components/list/ChordSheetToolbar'
import { useChordSheetFilters } from '../hooks/useChordSheetFilters'
import type { ChordSheet } from '../interfaces/chordSheet.interface'
import { CHORD_SHEET_COPY } from '../utils/chordSheetConstants'
import { filterAndSortChordSheets } from '../utils/filterAndSortChordSheets'

function ListTableSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Cargando hojas de acordes…"
      className="flex flex-col"
    >
      <div className="flex flex-col gap-3 border-b border-border/80 px-4 py-4 md:flex-row md:items-center sm:px-5">
        <Skeleton className="h-10 flex-1 rounded-xl" />
        <Skeleton className="h-10 w-full rounded-xl md:w-56" />
        <Skeleton className="h-10 w-full rounded-xl md:w-48" />
      </div>

      <div className="divide-y divide-border/70">
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={index}
            className="flex items-center justify-between gap-4 px-4 py-4 sm:px-5"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-5 w-48 max-w-full" />
              <Skeleton className="h-3.5 w-32" />
            </div>
            <Skeleton className="hidden h-4 w-20 md:block" />
            <Skeleton className="hidden h-5 w-11 rounded-full md:block" />
            <Skeleton className="hidden h-4 w-16 md:block" />
            <Skeleton className="hidden h-5 w-16 rounded-full md:block" />
            <Skeleton className="hidden h-4 w-24 md:block" />
            <div className="flex shrink-0 items-center gap-1.5">
              <Skeleton className="size-9 rounded-full" />
              <Skeleton className="size-9 rounded-full" />
              <Skeleton className="size-9 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function ChordSheetsListPage() {
  const authorId = useSessionStore((state) => state.profile?.id)
  const {
    filters,
    sortColumn,
    sortDirection,
    hasActiveFilters,
    currentSearch,
    setQuery,
    setInstrument,
    setKey,
    setSort,
    toggleColumnSort,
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
    } catch (deleteError) {
      if (
        isApiError(deleteError) &&
        (deleteError.status === 403 || deleteError.status === 404)
      ) {
        setSheetToDelete(null)
        void refetch()
        toast.error(CHORD_SHEET_COPY.toastNotFoundOnSave, {
          id: 'chord-sheet-delete-error',
        })
        return
      }
      toast.error(CHORD_SHEET_COPY.toastDeleteError, {
        id: 'chord-sheet-delete-error',
      })
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-[90rem] flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="flex flex-col gap-1.5">
        <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {CHORD_SHEET_COPY.listTitle}
        </h1>
        <p className="text-sm text-muted-foreground sm:text-base">
          {CHORD_SHEET_COPY.listSubtitle}
        </p>
      </div>

      <ChordSheetCreateBanner />

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
        {isLoading ? (
          <ListTableSkeleton />
        ) : isError ? (
          <div className="p-4 sm:p-5">
            <Alert variant="destructive" role="alert">
              <AlertCircle aria-hidden="true" />
              <AlertTitle>{CHORD_SHEET_COPY.listLoadError}</AlertTitle>
              <AlertDescription className="mt-2 flex flex-col items-start gap-3">
                <span>
                  Revisa tu conexión e intenta cargar tus hojas nuevamente.
                </span>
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
              onInstrumentChange={setInstrument}
              onKeyChange={setKey}
              onClearFilters={clearFilters}
            />

            {filteredSheets.length === 0 ? (
              <ChordSheetEmptyState
                variant="filtered"
                onClearFilters={clearFilters}
              />
            ) : (
              <ChordSheetsTable
                sheets={filteredSheets}
                sortColumn={sortColumn}
                sortDirection={sortDirection}
                fromSearch={currentSearch}
                onToggleColumnSort={toggleColumnSort}
                onSelectSort={setSort}
                onDeleteRequest={setSheetToDelete}
              />
            )}
          </>
        )}
      </div>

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
