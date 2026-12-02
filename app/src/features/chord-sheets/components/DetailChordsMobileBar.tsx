import { useId, useState } from 'react'
import { ChevronDown, ChevronUp, Guitar } from 'lucide-react'
import { Badge } from '@/shared/components/shadcn/ui/badge'
import type { UsedChordItem } from '../interfaces/chordDiagram.interface'
import { CHORD_SHEET_COPY } from '../utils/chordSheetConstants'
import { ChordDiagramCard } from './ChordDiagramCard'

export interface DetailChordsMobileBarProps {
  usedChords: readonly UsedChordItem[]
  capo: number
  voicingBySymbol: Readonly<Record<string, number>>
  onVoicingChange: (canonicalSymbol: string, nextIndex: number) => void
}

/**
 * Sticky collapsible bar for `< lg` viewports on the read-only Detail page
 * (Spec 003 v1.3.0 FR-23, D32). Starts collapsed showing a 1-line chord summary
 * so lyrics stay unobstructed on `320px` screens, and expands in one tap into a
 * sticky horizontal snap-carousel of SVG chord diagrams.
 */
export function DetailChordsMobileBar({
  usedChords,
  capo,
  voicingBySymbol,
  onVoicingChange,
}: DetailChordsMobileBarProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const headingId = useId()
  const carouselId = useId()

  const summaryList = usedChords.map((item) => item.symbol).join(' · ')

  return (
    <section
      aria-labelledby={headingId}
      data-slot="detail-chords-mobile-bar"
      className="sticky top-16 z-30 flex flex-col gap-2.5 rounded-2xl border border-border/90 bg-card/90 px-3.5 py-2.5 shadow-sm backdrop-blur-md lg:hidden"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Guitar
              aria-hidden="true"
              className="size-3.5 shrink-0 text-primary"
            />
            <h2
              id={headingId}
              className="font-heading text-sm font-semibold text-foreground"
            >
              {CHORD_SHEET_COPY.detailMobileChordsSummary(usedChords.length)}
            </h2>
            {capo > 0 && (
              <Badge variant="default" className="h-4 px-1.5 text-[10px]">
                {CHORD_SHEET_COPY.capoBarLabel(capo)}
              </Badge>
            )}
          </div>

          {!isExpanded && (
            <p className="truncate font-mono text-xs text-muted-foreground">
              {summaryList}
            </p>
          )}
        </div>

        <button
          type="button"
          aria-expanded={isExpanded}
          aria-controls={carouselId}
          onClick={() => setIsExpanded((prev) => !prev)}
          className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-border bg-secondary/80 px-3 text-xs font-medium text-secondary-foreground transition-colors hover:border-primary/40 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
        >
          <span>
            {isExpanded
              ? CHORD_SHEET_COPY.detailHideDiagrams
              : CHORD_SHEET_COPY.detailShowDiagrams}
          </span>
          {isExpanded ? (
            <ChevronUp aria-hidden="true" className="size-3.5" />
          ) : (
            <ChevronDown aria-hidden="true" className="size-3.5" />
          )}
        </button>
      </div>

      {isExpanded && (
        <div className="flex flex-col gap-2">
          {capo > 0 && (
            <p className="text-[11px] text-muted-foreground">
              {CHORD_SHEET_COPY.capoRelativeNote}
            </p>
          )}

          <div
            id={carouselId}
            tabIndex={0}
            role="region"
            aria-label={CHORD_SHEET_COPY.detailChordsCarouselAriaLabel}
            className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-1 focus-visible:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {usedChords.map((item) => {
              const definition = item.resolved.definition
              const canonicalSymbol = definition?.symbol
              const voicingIndex = canonicalSymbol
                ? (voicingBySymbol[canonicalSymbol] ?? 0)
                : 0

              return (
                <ChordDiagramCard
                  key={item.symbol}
                  displaySymbol={item.symbol}
                  definition={definition}
                  isBaseFallback={item.resolved.isBaseFallback}
                  capo={capo}
                  voicingIndex={voicingIndex}
                  onVoicingChange={
                    canonicalSymbol
                      ? (nextIndex) => onVoicingChange(canonicalSymbol, nextIndex)
                      : undefined
                  }
                  className="w-36 shrink-0 snap-start"
                />
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}
