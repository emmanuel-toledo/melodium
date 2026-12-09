import {
  ChevronLeft,
  ChevronRight,
  ListMusic,
  Square,
  Volume2,
} from 'lucide-react'
import { Button } from '@/shared/components/shadcn/ui/button'
import { GuitarChordDiagram } from '@/shared/components/ui/GuitarChordDiagram'
import { InstrumentIcon } from '@/shared/components/ui/InstrumentIcon'
import { PianoChordDiagram } from '@/shared/components/ui/PianoChordDiagram'
import {
  CHORD_DIAGRAM_COPY,
  INSTRUMENT_LIST,
} from '@/shared/constants/instruments'
import type { ChordDefinition } from '@/shared/interfaces/chordDiagram.interface'
import type {
  ChordPlaybackMode,
  InstrumentId,
} from '@/shared/types/music.type'
import {
  getVoicingStorageKey,
  resolveChordDiagram,
} from '@/shared/utils/chordCatalog'
import { CHORD_LIBRARY_COPY } from '../utils/chordLibraryConstants'

export interface ChordInstrumentComparisonProps {
  displaySymbol: string
  canonicalSymbol: string
  leftHandedChords: boolean
  voicingByKey: Readonly<Record<string, number>>
  playingId: string | null
  onVoicingChange: (
    instrument: InstrumentId,
    canonicalSymbol: string,
    nextIndex: number,
  ) => void
  onPlayVoicing: (
    playId: string,
    definition: ChordDefinition,
    voicingIndex: number,
    mode: ChordPlaybackMode,
  ) => void
}

/**
 * Cross-instrument side-by-side comparison panel inside `ChordDetailDialog` (`Spec 009 FR-7`):
 * - Iterates dynamically over `INSTRUMENT_LIST` so future instruments participate automatically.
 * - Shares `voicingByKey` with the grid and single-instrument modal view while preserving
 *   strict per-instrument isolation (`guitar:*` vs `piano:*`).
 * - Provides independent `< 1/N >` cycling plus `Escuchar` and `Arpegio` playback per instrument.
 */
export function ChordInstrumentComparison({
  displaySymbol,
  canonicalSymbol,
  leftHandedChords,
  voicingByKey,
  playingId,
  onVoicingChange,
  onPlayVoicing,
}: ChordInstrumentComparisonProps) {
  return (
    <section
      aria-label="Comparación entre instrumentos"
      data-slot="chord-instrument-comparison"
      className="grid grid-cols-1 gap-4 md:grid-cols-2"
    >
      {INSTRUMENT_LIST.map((instrumentMeta) => {
        const resolved = resolveChordDiagram(displaySymbol, instrumentMeta.id)
        const definition = resolved.definition
        const storageKey = getVoicingStorageKey(
          instrumentMeta.id,
          canonicalSymbol,
        )
        const voicingCount = definition?.voicings.length ?? 0
        const rawIndex = voicingByKey[storageKey] ?? 0
        const safeIndex =
          voicingCount > 0
            ? ((rawIndex % voicingCount) + voicingCount) % voicingCount
            : 0

        const guitarVoicing =
          definition !== null && definition.instrument === 'guitar'
            ? definition.voicings[safeIndex]
            : null
        const pianoVoicing =
          definition !== null && definition.instrument === 'piano'
            ? definition.voicings[safeIndex]
            : null
        const activeLabel = guitarVoicing?.label ?? pianoVoicing?.label ?? ''

        const strumPlayId = `compare:${instrumentMeta.id}:${canonicalSymbol}:${safeIndex}:strum`
        const arpeggioPlayId = `compare:${instrumentMeta.id}:${canonicalSymbol}:${safeIndex}:arpeggio`
        const isStrumPlaying = playingId === strumPlayId
        const isArpeggioPlaying = playingId === arpeggioPlayId

        return (
          <article
            key={instrumentMeta.id}
            data-slot={`comparison-card-${instrumentMeta.id}`}
            className="flex flex-col justify-between gap-3.5 rounded-2xl border border-border/80 bg-background/80 p-4"
          >
            {/* Instrument header */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex size-8 items-center justify-center rounded-xl border border-border/80 bg-muted/60 text-primary">
                  <InstrumentIcon
                    instrument={instrumentMeta.id}
                    className="size-4"
                  />
                </span>
                <div className="flex flex-col">
                  <h3 className="font-heading text-sm font-semibold text-foreground">
                    {instrumentMeta.label}
                  </h3>
                  {voicingCount > 0 && (
                    <span className="text-[11px] text-muted-foreground">
                      {CHORD_LIBRARY_COPY.voicingCountBadge(
                        voicingCount,
                        instrumentMeta.voicingUnitLabel.singular,
                        instrumentMeta.voicingUnitLabel.plural,
                      )}
                    </span>
                  )}
                </div>
              </div>

              {voicingCount > 1 && (
                <div className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-muted/40 px-1 py-0.5">
                  <button
                    type="button"
                    aria-label={`${CHORD_DIAGRAM_COPY.previousVoicingLabel(displaySymbol)} (${instrumentMeta.label})`}
                    onClick={() =>
                      onVoicingChange(
                        instrumentMeta.id,
                        canonicalSymbol,
                        (safeIndex - 1 + voicingCount) % voicingCount,
                      )
                    }
                    className="inline-flex size-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                  >
                    <ChevronLeft aria-hidden="true" className="size-3.5" />
                  </button>
                  <span className="min-w-9 text-center font-mono text-[11px] tabular-nums text-muted-foreground">
                    {safeIndex + 1}/{voicingCount}
                  </span>
                  <button
                    type="button"
                    aria-label={`${CHORD_DIAGRAM_COPY.nextVoicingLabel(displaySymbol)} (${instrumentMeta.label})`}
                    onClick={() =>
                      onVoicingChange(
                        instrumentMeta.id,
                        canonicalSymbol,
                        (safeIndex + 1) % voicingCount,
                      )
                    }
                    className="inline-flex size-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                  >
                    <ChevronRight aria-hidden="true" className="size-3.5" />
                  </button>
                </div>
              )}
            </div>

            {resolved.isBaseFallback && (
              <p className="w-fit rounded-md bg-muted/65 px-2 py-0.5 text-[11px] text-muted-foreground">
                {CHORD_DIAGRAM_COPY.baseVoicingNote}
              </p>
            )}

            {/* Diagram stage */}
            <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-border/60 bg-muted/20 px-3 py-4">
              {guitarVoicing !== null && definition !== null ? (
                <>
                  <GuitarChordDiagram
                    displaySymbol={displaySymbol}
                    canonicalSymbol={definition.symbol}
                    voicing={guitarVoicing}
                    capo={0}
                    isBaseFallback={resolved.isBaseFallback}
                    leftHanded={
                      instrumentMeta.supportsLeftHanded
                        ? leftHandedChords
                        : false
                    }
                    className="mx-auto h-auto w-full max-w-[144px]"
                  />
                  <span className="text-xs font-medium text-muted-foreground">
                    {guitarVoicing.label}
                  </span>
                </>
              ) : pianoVoicing !== null ? (
                <PianoChordDiagram
                  displaySymbol={displaySymbol}
                  voicing={pianoVoicing}
                  className="max-w-[320px]"
                />
              ) : (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  {CHORD_LIBRARY_COPY.comparisonUnavailable}
                </p>
              )}
            </div>

            {/* Independent audio triggers */}
            {definition !== null && voicingCount > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={isStrumPlaying ? 'default' : 'outline'}
                  aria-pressed={isStrumPlaying}
                  aria-label={
                    isStrumPlaying
                      ? `${CHORD_LIBRARY_COPY.voicingStopAriaLabel(displaySymbol, activeLabel)} (${instrumentMeta.label})`
                      : `${CHORD_LIBRARY_COPY.voicingPlayAriaLabel(displaySymbol, activeLabel)} (${instrumentMeta.label})`
                  }
                  onClick={() =>
                    onPlayVoicing(strumPlayId, definition, safeIndex, 'strum')
                  }
                  className="flex-1 rounded-full"
                >
                  {isStrumPlaying ? (
                    <Square aria-hidden="true" className="size-3 fill-current" />
                  ) : (
                    <Volume2 aria-hidden="true" className="size-3.5" />
                  )}
                  <span>
                    {isStrumPlaying
                      ? CHORD_LIBRARY_COPY.stopAction
                      : CHORD_LIBRARY_COPY.playAction}
                  </span>
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant={isArpeggioPlaying ? 'default' : 'outline'}
                  aria-pressed={isArpeggioPlaying}
                  aria-label={
                    isArpeggioPlaying
                      ? `${CHORD_LIBRARY_COPY.voicingStopAriaLabel(displaySymbol, activeLabel)} (${instrumentMeta.label})`
                      : `${CHORD_LIBRARY_COPY.voicingArpeggioAriaLabel(displaySymbol, activeLabel)} (${instrumentMeta.label})`
                  }
                  onClick={() =>
                    onPlayVoicing(
                      arpeggioPlayId,
                      definition,
                      safeIndex,
                      'arpeggio',
                    )
                  }
                  className="flex-1 rounded-full"
                >
                  {isArpeggioPlaying ? (
                    <Square aria-hidden="true" className="size-3 fill-current" />
                  ) : (
                    <ListMusic aria-hidden="true" className="size-3.5" />
                  )}
                  <span>
                    {isArpeggioPlaying
                      ? CHORD_LIBRARY_COPY.stopAction
                      : CHORD_LIBRARY_COPY.arpeggioAction}
                  </span>
                </Button>
              </div>
            )}
          </article>
        )
      })}
    </section>
  )
}
