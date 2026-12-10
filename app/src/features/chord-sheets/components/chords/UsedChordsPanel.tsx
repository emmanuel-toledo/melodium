import { useId } from 'react'
import { Badge } from '@/shared/components/shadcn/ui/badge'
import { ChordDiagramCard } from '@/shared/components/ui/ChordDiagramCard'
import { useChordAudio } from '@/shared/hooks/useChordAudio'
import { getVoicingStorageKey } from '@/shared/utils/chordCatalog'
import { cn } from '@/shared/utils/cn'
import type { UsedChordItem } from '../../interfaces/chordSheet.interface'
import type { InstrumentId } from '../../types/chordSheet.type'
import { CHORD_SHEET_COPY } from '../../utils/chordSheetConstants'
import { formatSemitoneOffset } from '../../utils/chordSheetContent'

export interface UsedChordsPanelProps {
  usedChords: readonly UsedChordItem[]
  instrument?: InstrumentId
  capo: number
  /** Non-null when viewing a Guitar capo sheet adapted to Piano real pitch (Spec 008 FR-7). */
  capoAdaptedFrom?: number | null
  /** Non-zero when displaying temporarily transposed chords from Read/Detail preview. */
  transposeSemitones?: number
  voicingBySymbol: Readonly<Record<string, number>>
  onVoicingChange: (voicingKey: string, nextIndex: number) => void
  /** Omitted in read-only views (Detail page) to hide `Insertar` actions. */
  onInsertChord?: (symbol: string) => void
  /** Disables chord audio playback buttons (used in strictly visual Playback Viewer, Spec 010 FR-2). */
  disableAudio?: boolean
  disabled?: boolean
  variant?: 'desktop' | 'studio' | 'drawer' | 'detail-desktop'
}

/**
 * Live panel listing unique chords detected in the current chord sheet's content
 * in order of first appearance (Spec 003 FR-21, D27, D30, D34).
 */
export function UsedChordsPanel({
  usedChords,
  instrument = 'guitar',
  capo,
  capoAdaptedFrom = null,
  transposeSemitones = 0,
  voicingBySymbol,
  onVoicingChange,
  onInsertChord,
  disableAudio = false,
  disabled = false,
  variant = 'desktop',
}: UsedChordsPanelProps) {
  const headingId = useId()
  const { playingId, togglePlay } = useChordAudio()
  const isEmbedded = variant === 'drawer' || variant === 'studio'
  const isPiano = instrument === 'piano'
  const effectiveCapo = isPiano ? 0 : capo

  const combinedShiftNotice =
    usedChords.length === 0
      ? null
      : capoAdaptedFrom !== null && transposeSemitones !== 0
        ? CHORD_SHEET_COPY.capoAdaptedAndTransposedNotice(
            capoAdaptedFrom,
            formatSemitoneOffset(transposeSemitones),
          )
        : capoAdaptedFrom !== null
          ? CHORD_SHEET_COPY.capoAdaptedNotice(capoAdaptedFrom)
          : transposeSemitones !== 0
            ? CHORD_SHEET_COPY.transposeSidebarNotice(
                formatSemitoneOffset(transposeSemitones),
              )
            : null

  return (
    <section
      aria-labelledby={isEmbedded ? undefined : headingId}
      aria-label={isEmbedded ? CHORD_SHEET_COPY.usedChordsTitle : undefined}
      data-slot="used-chords-panel"
      data-instrument={instrument}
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

            {effectiveCapo > 0 && (
              <Badge variant="default" className="text-[11px]">
                {CHORD_SHEET_COPY.capoBarLabel(effectiveCapo)}
              </Badge>
            )}
          </div>

          {effectiveCapo > 0 && (
            <p className="text-xs text-muted-foreground">
              {CHORD_SHEET_COPY.capoRelativeNote}
            </p>
          )}
        </div>
      )}

      {isEmbedded && effectiveCapo > 0 && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/20 bg-accent/50 px-3 py-2 text-xs text-accent-foreground">
          <span>{CHORD_SHEET_COPY.capoRelativeNote}</span>
          <Badge variant="default" className="text-[11px]">
            {CHORD_SHEET_COPY.capoBarLabel(effectiveCapo)}
          </Badge>
        </div>
      )}

      {isEmbedded && combinedShiftNotice !== null && (
        <div
          data-slot="used-chords-transpose-notice"
          className="flex shrink-0 items-center justify-between gap-2 rounded-xl border border-primary/25 bg-primary/8 px-3 py-1.5 text-xs font-medium text-primary"
        >
          <span>{combinedShiftNotice}</span>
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
          data-slot="used-chords-grid"
          className={cn(
            'studio-scroll grid gap-2.5 overflow-y-auto pr-1',
            isPiano ? 'grid-cols-1' : 'grid-cols-2',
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
            const voicingKey = canonicalSymbol
              ? getVoicingStorageKey(instrument, canonicalSymbol)
              : undefined
            const voicingIndex = voicingKey
              ? (voicingBySymbol[voicingKey] ?? 0)
              : 0
            const playId = voicingKey
              ? `used:${voicingKey}:${voicingIndex}:${effectiveCapo}`
              : undefined

            return (
              <ChordDiagramCard
                key={item.symbol}
                displaySymbol={item.symbol}
                definition={definition}
                instrument={instrument}
                isBaseFallback={item.resolved.isBaseFallback}
                capo={effectiveCapo}
                voicingIndex={voicingIndex}
                onVoicingChange={
                  voicingKey
                    ? (nextIndex) => onVoicingChange(voicingKey, nextIndex)
                    : undefined
                }
                onPlayAudio={
                  !disableAudio && definition && playId
                    ? () =>
                        togglePlay(playId, definition, voicingIndex, {
                          capo: effectiveCapo,
                        })
                    : undefined
                }
                isPlaying={
                  !disableAudio && playId !== undefined && playingId === playId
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
