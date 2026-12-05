import { useId } from 'react'
import { Badge } from '@/shared/components/shadcn/ui/badge'
import { cn } from '@/shared/utils/cn'
import type { UsedChordItem } from '../../interfaces/chordDiagram.interface'
import { CHORD_SHEET_COPY } from '../../utils/chordSheetConstants'
import { formatSemitoneOffset } from '../../utils/chordSheetContent'
import { ChordDiagramCard } from './ChordDiagramCard'

export interface UsedChordsPanelProps {
  usedChords: readonly UsedChordItem[]
  capo: number
  /** Non-zero when displaying temporarily transposed chords from Read preview (Spec 003 v1.5.0). */
  transposeSemitones?: number
  voicingBySymbol: Readonly<Record<string, number>>
  onVoicingChange: (canonicalSymbol: string, nextIndex: number) => void
  /** Omitted in read-only views (Detail page) to hide `Insertar` actions. */
  onInsertChord?: (symbol: string) => void
  disabled?: boolean
  variant?: 'desktop' | 'studio' | 'drawer' | 'detail-desktop'
}

/**
 * Live panel listing unique chords detected in the current chord sheet's content
 * in order of first appearance (Spec 003 FR-21, D27, D30, D34).
 */
export function UsedChordsPanel({
  usedChords,
  capo,
  transposeSemitones = 0,
  voicingBySymbol,
  onVoicingChange,
  onInsertChord,
  disabled = false,
  variant = 'desktop',
}: UsedChordsPanelProps) {
  const headingId = useId()
  const isEmbedded = variant === 'drawer' || variant === 'studio'

  return (
    <section
      aria-labelledby={isEmbedded ? undefined : headingId}
      aria-label={isEmbedded ? CHORD_SHEET_COPY.usedChordsTitle : undefined}
      data-slot="used-chords-panel"
      className={cn(
        'flex flex-col gap-3',
        isEmbedded
          ? 'min-h-0 flex-1'
          : 'rounded-2xl border border-border bg-card p-6',
      )}
    >
      {!isEmbedded && (
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2
                id={headingId}
                className="font-heading text-base font-semibold text-foreground"
              >
                {CHORD_SHEET_COPY.usedChordsTitle}
              </h2>
              <Badge variant="secondary" className="font-mono tabular-nums">
                {usedChords.length}
              </Badge>
            </div>

            {capo > 0 && (
              <Badge variant="default" className="text-[11px]">
                {CHORD_SHEET_COPY.capoBarLabel(capo)}
              </Badge>
            )}
          </div>

          {capo > 0 && (
            <p className="text-xs text-muted-foreground">
              {CHORD_SHEET_COPY.capoRelativeNote}
            </p>
          )}
        </div>
      )}

      {isEmbedded && capo > 0 && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/20 bg-accent/50 px-3 py-2 text-xs text-accent-foreground">
          <span>{CHORD_SHEET_COPY.capoRelativeNote}</span>
          <Badge variant="default" className="text-[11px]">
            {CHORD_SHEET_COPY.capoBarLabel(capo)}
          </Badge>
        </div>
      )}

      {isEmbedded && transposeSemitones !== 0 && usedChords.length > 0 && (
        <div
          data-slot="used-chords-transpose-notice"
          className="flex shrink-0 items-center justify-between gap-2 rounded-xl border border-primary/25 bg-primary/8 px-3 py-1.5 text-xs font-medium text-primary"
        >
          <span>
            {CHORD_SHEET_COPY.transposeSidebarNotice(
              formatSemitoneOffset(transposeSemitones),
            )}
          </span>
        </div>
      )}

      {usedChords.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 px-4 py-6 text-center">
          <p className="text-xs leading-relaxed text-muted-foreground">
            {CHORD_SHEET_COPY.usedChordsEmpty}
          </p>
        </div>
      ) : (
        <div
          className={cn(
            'studio-scroll grid grid-cols-2 gap-2.5 overflow-y-auto pr-1',
            isEmbedded
              ? 'min-h-0 flex-1 content-start'
              : variant === 'detail-desktop'
                ? 'max-h-[calc(100vh-11rem)]'
                : 'max-h-72',
          )}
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
                onInsert={onInsertChord}
                disabled={disabled}
              />
            )
          })}
        </div>
      )}
    </section>
  )
}
