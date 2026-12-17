import { Music2, RotateCcw, Sparkles } from 'lucide-react'
import { Button } from '@/shared/components/shadcn/ui/button'
import { ChordDiagramCard } from '@/shared/components/ui/ChordDiagramCard'
import type { ChordLibraryCardItem } from '@/shared/interfaces/chordDiagram.interface'
import type { InstrumentId } from '@/shared/types/music.type'
import { getVoicingStorageKey } from '@/shared/utils/chordCatalog'
import { cn } from '@/shared/utils/cn'
import { getInstrumentMetadata } from '@/shared/utils/instruments'
import { CHORD_LIBRARY_COPY } from '../utils/chordLibraryConstants'

export interface ChordLibraryGridProps {
  instrument: InstrumentId
  items: readonly ChordLibraryCardItem[]
  visibleCount: number
  hasActiveFilters: boolean
  hiddenSlashMatch: ChordLibraryCardItem | null
  voicingByKey: Readonly<Record<string, number>>
  playingId: string | null
  onVoicingChange: (
    instrument: InstrumentId,
    canonicalSymbol: string,
    nextIndex: number,
  ) => void
  onInspectChord: (displaySymbol: string, triggerElement?: HTMLElement) => void
  onPlayChord: (
    playId: string,
    item: ChordLibraryCardItem,
    voicingIndex: number,
  ) => void
  onShowMore: () => void
  onClearFilters: () => void
  onRevealHiddenSlash: () => void
}

/**
 * Responsive aspect-aware chord catalog grid (`Spec 009 FR-3 / FR-5 / FR-9`):
 * - Uses `getInstrumentMetadata(instrument).diagramAspect` (`portrait` vs `landscape`)
 *   for optimal card column density without hardcoding instrument IDs.
 * - Paginates unfiltered catalog in batches of 24; shows all filtered matches.
 * - Surfaces 1-click `hiddenSlashMatch` recovery when a valid slash query is
 *   excluded solely by active `root` or `quality` filters.
 */
export function ChordLibraryGrid({
  instrument,
  items,
  visibleCount,
  hasActiveFilters,
  hiddenSlashMatch,
  voicingByKey,
  playingId,
  onVoicingChange,
  onInspectChord,
  onPlayChord,
  onShowMore,
  onClearFilters,
  onRevealHiddenSlash,
}: ChordLibraryGridProps) {
  const instrumentMeta = getInstrumentMetadata(instrument)
  const isLandscape = instrumentMeta.diagramAspect === 'landscape'

  if (items.length === 0) {
    return (
      <section
        aria-label="Resultados de acordes"
        data-slot="chord-library-empty"
        className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-card/60 px-6 py-12 text-center"
      >
        <div className="flex size-12 items-center justify-center rounded-full border border-border/80 bg-muted/60 text-muted-foreground">
          {hiddenSlashMatch ? (
            <Sparkles aria-hidden="true" className="size-5 text-primary" />
          ) : (
            <Music2 aria-hidden="true" className="size-5" />
          )}
        </div>

        <div className="flex max-w-md flex-col gap-1">
          <h2 className="font-heading text-base font-semibold text-foreground">
            {CHORD_LIBRARY_COPY.emptyTitle}
          </h2>
          <p className="text-sm text-muted-foreground">
            {hiddenSlashMatch
              ? CHORD_LIBRARY_COPY.hiddenSlashHint(
                  hiddenSlashMatch.displaySymbol,
                )
              : CHORD_LIBRARY_COPY.emptyDescription}
          </p>
        </div>

        <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
          {hiddenSlashMatch && (
            <Button
              type="button"
              size="sm"
              onClick={onRevealHiddenSlash}
              data-slot="reveal-hidden-slash-button"
            >
              {CHORD_LIBRARY_COPY.revealSlashAction(
                hiddenSlashMatch.displaySymbol,
              )}
            </Button>
          )}
          <Button
            type="button"
            variant={hiddenSlashMatch ? 'outline' : 'default'}
            size="sm"
            onClick={onClearFilters}
          >
            <RotateCcw aria-hidden="true" className="size-3.5" />
            <span>{CHORD_LIBRARY_COPY.clearFilters}</span>
          </Button>
        </div>
      </section>
    )
  }

  const displayedItems = hasActiveFilters ? items : items.slice(0, visibleCount)
  const remainingCount = Math.max(0, items.length - displayedItems.length)

  return (
    <section
      aria-labelledby="chord-library-catalog-heading"
      data-slot="chord-library-grid-section"
      className="flex flex-col gap-5"
    >
      <h2 id="chord-library-catalog-heading" className="sr-only">
        Catálogo de acordes
      </h2>
      <div
        data-slot="chord-library-grid"
        data-aspect={instrumentMeta.diagramAspect}
        className={cn(
          'grid gap-3.5 sm:gap-4',
          isLandscape
            ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5',
        )}
      >
        {displayedItems.map((item) => {
          const storageKey = getVoicingStorageKey(
            instrument,
            item.canonicalSymbol,
          )
          const voicingIndex = voicingByKey[storageKey] ?? 0
          const playId = `grid:${instrument}:${item.canonicalSymbol}:${voicingIndex}`

          return (
            <ChordDiagramCard
              key={`${instrument}:${item.displaySymbol}`}
              displaySymbol={item.displaySymbol}
              definition={item.definition}
              instrument={instrument}
              isBaseFallback={item.isBaseFallback}
              capo={0}
              voicingIndex={voicingIndex}
              showVoicingLabel={instrument === 'guitar'}
              equivalentSymbol={item.equivalentSymbol}
              badgeText={
                item.isDynamicSlash ? CHORD_LIBRARY_COPY.slashBadge : undefined
              }
              onVoicingChange={(nextIndex) =>
                onVoicingChange(instrument, item.canonicalSymbol, nextIndex)
              }
              onInspect={(triggerElement) =>
                onInspectChord(item.displaySymbol, triggerElement)
              }
              onPlayAudio={() => onPlayChord(playId, item, voicingIndex)}
              isPlaying={playingId === playId}
              className="bg-card/85 shadow-2xs"
            />
          )
        })}
      </div>

      {remainingCount > 0 && (
        <div className="flex justify-center pt-1">
          <Button
            type="button"
            variant="outline"
            onClick={onShowMore}
            data-slot="chord-library-show-more"
            className="min-w-48 rounded-full"
          >
            {CHORD_LIBRARY_COPY.showMore(remainingCount)}
          </Button>
        </div>
      )}
    </section>
  )
}
