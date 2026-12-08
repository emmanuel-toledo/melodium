import { ChevronLeft, ChevronRight, Music2, Plus } from 'lucide-react'
import { usePreferencesStore } from '@/shared/stores/preferences.store'
import { cn } from '@/shared/utils/cn'
import type { ChordDefinition } from '../../interfaces/chordDiagram.interface'
import type { InstrumentId } from '../../types/chordSheet.type'
import { CHORD_SHEET_COPY } from '../../utils/chordSheetConstants'
import { transposeChordSymbol } from '../../utils/chordTheory'
import { getVoicingMaxFret } from '../../utils/guitarChords'
import { GuitarChordDiagram } from './GuitarChordDiagram'
import { PianoChordDiagram } from './PianoChordDiagram'

export interface ChordDiagramCardProps {
  /** Written chord title (and symbol inserted when clicking `Insertar`). */
  displaySymbol: string
  definition: ChordDefinition | null
  /** Active instrument being displayed (defaults to `definition.instrument` or `'guitar'`). */
  instrument?: InstrumentId
  isBaseFallback?: boolean
  capo: number
  voicingIndex: number
  onVoicingChange?: (nextIndex: number) => void
  /** Omitted in read-only views (e.g. Detail page) to hide the `Insertar` action. */
  onInsert?: (symbol: string) => void
  /** Optional explicit left-handed override (guitar only); defaults to `usePreferencesStore.leftHandedChords`. */
  leftHanded?: boolean
  disabled?: boolean
  className?: string
}

const HIGH_FRET_THRESHOLD = 19

/**
 * Compact studio-styled chord card displaying the written chord title,
 * capo-aware sounding pitch badge, SVG guitar diagram (or calm unavailable fallback),
 * non-dirtying voicing cycler (`1/N`), and optional click-to-insert action (Spec 003 FR-19..FR-23).
 */
export function ChordDiagramCard({
  displaySymbol,
  definition,
  instrument,
  isBaseFallback = false,
  capo,
  voicingIndex,
  onVoicingChange,
  onInsert,
  leftHanded,
  disabled = false,
  className,
}: ChordDiagramCardProps) {
  const storeLeftHanded = usePreferencesStore(
    (state) => state.leftHandedChords,
  )
  const resolvedInstrument: InstrumentId =
    definition?.instrument ?? instrument ?? 'guitar'
  const isPiano = resolvedInstrument === 'piano'
  const resolvedLeftHanded = isPiano ? false : (leftHanded ?? storeLeftHanded)
  const effectiveCapo = isPiano ? 0 : capo

  const voicings = definition?.voicings ?? []
  const voicingCount = voicings.length
  const safeVoicingIndex =
    voicingCount > 0
      ? ((voicingIndex % voicingCount) + voicingCount) % voicingCount
      : 0

  const guitarVoicing =
    definition !== null && definition.instrument === 'guitar' && voicingCount > 0
      ? definition.voicings[safeVoicingIndex]
      : null
  const pianoVoicing =
    definition !== null && definition.instrument === 'piano' && voicingCount > 0
      ? definition.voicings[safeVoicingIndex]
      : null

  const transposedSymbol =
    effectiveCapo > 0
      ? transposeChordSymbol(displaySymbol, effectiveCapo)
      : undefined

  const showCapoHeaderPill =
    effectiveCapo > 0 && guitarVoicing !== null && guitarVoicing.baseFret > 1

  const showHighFretNote =
    effectiveCapo > 0 &&
    guitarVoicing !== null &&
    effectiveCapo + getVoicingMaxFret(guitarVoicing) > HIGH_FRET_THRESHOLD

  const handlePreviousVoicing = () => {
    if (!onVoicingChange || voicingCount <= 1) return
    onVoicingChange((safeVoicingIndex - 1 + voicingCount) % voicingCount)
  }

  const handleNextVoicing = () => {
    if (!onVoicingChange || voicingCount <= 1) return
    onVoicingChange((safeVoicingIndex + 1) % voicingCount)
  }

  const showVoicingControls = voicingCount > 1 && onVoicingChange !== undefined
  const hasFooter = showVoicingControls || onInsert !== undefined

  return (
    <article
      data-slot="chord-diagram-card"
      data-instrument={resolvedInstrument}
      className={cn(
        'flex h-full min-w-0 flex-col justify-between gap-2 rounded-xl border border-border/80 bg-background/75 py-4 transition-colors hover:border-primary/35 motion-reduce:transition-none',
        isPiano ? 'px-3.5' : 'px-5',
        className,
      )}
    >
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-1.5">
          <h3 className="truncate font-mono text-sm font-semibold text-foreground">
            {displaySymbol}
          </h3>
          {showCapoHeaderPill && (
            <span className="shrink-0 rounded-full bg-primary/12 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
              {CHORD_SHEET_COPY.capoBarLabel(effectiveCapo)}
            </span>
          )}
        </div>

        {transposedSymbol !== undefined && (
          <p className="inline-flex w-fit max-w-full truncate rounded-md bg-accent px-1.5 py-0.5 font-mono text-[11px] font-medium text-accent-foreground">
            {CHORD_SHEET_COPY.soundsLikeLabel(transposedSymbol)}
          </p>
        )}

        {isBaseFallback && (
          <p className="text-[11px] leading-tight text-muted-foreground">
            {CHORD_SHEET_COPY.baseVoicingNote}
          </p>
        )}

        {showHighFretNote && (
          <p className="text-[10px] leading-tight font-medium text-muted-foreground">
            {CHORD_SHEET_COPY.highFretNote}
          </p>
        )}
      </div>

      <div className="flex flex-1 items-center justify-center py-0.5">
        {guitarVoicing !== null && definition !== null ? (
          <GuitarChordDiagram
            displaySymbol={displaySymbol}
            canonicalSymbol={definition.symbol}
            voicing={guitarVoicing}
            capo={effectiveCapo}
            transposedSymbol={transposedSymbol}
            isBaseFallback={isBaseFallback}
            leftHanded={resolvedLeftHanded}
            className="mx-auto h-auto w-full max-w-[116px]"
          />
        ) : pianoVoicing !== null ? (
          <PianoChordDiagram
            displaySymbol={displaySymbol}
            voicing={pianoVoicing}
          />
        ) : (
          <div className="flex min-h-[120px] w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border bg-muted/35 px-2 py-4 text-center">
            <Music2
              aria-hidden="true"
              className="size-4 text-muted-foreground/80"
            />
            <span className="text-[11px] leading-snug text-muted-foreground">
              {CHORD_SHEET_COPY.diagramUnavailable}
            </span>
          </div>
        )}
      </div>

      {hasFooter && (
        <div className="flex flex-col gap-1.5">
          {showVoicingControls && (
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={handlePreviousVoicing}
                aria-label={CHORD_SHEET_COPY.previousVoicingLabel(displaySymbol)}
                className="inline-flex size-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              >
                <ChevronLeft aria-hidden="true" className="size-3.5" />
              </button>

              <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                {safeVoicingIndex + 1}/{voicingCount}
              </span>

              <button
                type="button"
                onClick={handleNextVoicing}
                aria-label={CHORD_SHEET_COPY.nextVoicingLabel(displaySymbol)}
                className="inline-flex size-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              >
                <ChevronRight aria-hidden="true" className="size-3.5" />
              </button>
            </div>
          )}

          {onInsert !== undefined && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onInsert(displaySymbol)}
              aria-label={CHORD_SHEET_COPY.insertChordAriaLabel(displaySymbol)}
              className="inline-flex h-7 w-full cursor-pointer items-center justify-center gap-1 rounded-full border border-border bg-secondary/75 px-2.5 text-xs font-medium text-secondary-foreground transition-colors hover:border-primary/40 hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
            >
              <Plus aria-hidden="true" className="size-3 shrink-0" />
              <span>{CHORD_SHEET_COPY.insertChordAction}</span>
            </button>
          )}
        </div>
      )}
    </article>
  )
}
