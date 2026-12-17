import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Music2,
  Plus,
  Square,
  Volume2,
} from 'lucide-react'
import { CHORD_DIAGRAM_COPY } from '@/shared/constants/instruments'
import type { ChordDefinition } from '@/shared/interfaces/chordDiagram.interface'
import { usePreferencesStore } from '@/shared/stores/preferences.store'
import type { InstrumentId } from '@/shared/types/music.type'
import {
  parseCanonicalChordParts,
  transposeChordSymbol,
} from '@/shared/utils/chordTheory'
import { cn } from '@/shared/utils/cn'
import { getVoicingMaxFret } from '@/shared/utils/guitarChords'
import { getInstrumentMetadata } from '@/shared/utils/instruments'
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
  /** Omitted in read-only views (e.g. Detail page, Chord Library) to hide `Insertar`. */
  onInsert?: (symbol: string) => void
  /** Optional sibling click-to-inspect trigger wrapping the diagram stage (zero nested buttons). */
  onInspect?: (triggerElement?: HTMLElement) => void
  /** Optional sibling Web Audio trigger in the card header (omitted when `definition === null`). */
  onPlayAudio?: () => void
  /** True while this card's voicing is actively playing via Web Audio. */
  isPlaying?: boolean
  /** Displays the guitar voicing label below the diagram (used in `/chord-library`). */
  showVoicingLabel?: boolean
  /** Optional contextual pill badge (e.g. `"Bajo invertido"` for dynamic slash matches). */
  badgeText?: string
  /** Optional canonical equivalence cue shown beside flat-spelled symbols (e.g. `"A#"`). */
  equivalentSymbol?: string
  /** Optional explicit left-handed override (guitar only); defaults to `usePreferencesStore.leftHandedChords`. */
  leftHanded?: boolean
  /** Scoped strictly to `onInsert` (`Insertar`) — never disables audio or voicing cycling (`Spec 009 FR-5`). */
  disabled?: boolean
  className?: string
}

const HIGH_FRET_THRESHOLD = 19

/**
 * Reusable studio-styled chord card promoted to `shared` (`Spec 003`, `Spec 008`, `Spec 009`):
 * - Strictly non-nested interactive controls (`Play` in header, optional `Inspect` on diagram
 *   stage, `< 1/N >` and optional `Insertar` in footer — WCAG 4.1.2).
 * - Respects instrument capabilities from `INSTRUMENT_REGISTRY` (`supportsCapo`, `supportsLeftHanded`).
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
  onInspect,
  onPlayAudio,
  isPlaying = false,
  showVoicingLabel = false,
  badgeText,
  equivalentSymbol,
  leftHanded,
  disabled = false,
  className,
}: ChordDiagramCardProps) {
  const storeLeftHanded = usePreferencesStore(
    (state) => state.leftHandedChords,
  )
  const resolvedInstrument: InstrumentId =
    definition?.instrument ?? instrument ?? 'guitar'
  const instrumentMeta = getInstrumentMetadata(resolvedInstrument)
  const isLandscape = instrumentMeta.diagramAspect === 'landscape'
  const resolvedLeftHanded = instrumentMeta.supportsLeftHanded
    ? (leftHanded ?? storeLeftHanded)
    : false
  const safeCapo = Number.isFinite(capo) ? Math.max(0, Math.trunc(capo)) : 0
  const effectiveCapo = instrumentMeta.supportsCapo ? safeCapo : 0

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

  const activeVoicingLabel = guitarVoicing?.label ?? pianoVoicing?.label

  const canComputeTransposedSymbol =
    definition !== null || parseCanonicalChordParts(displaySymbol) !== null
  const transposedSymbol =
    effectiveCapo > 0 && canComputeTransposedSymbol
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

  const showAudioButton =
    definition !== null && voicingCount > 0 && onPlayAudio !== undefined
  const showInspectButton = definition !== null && onInspect !== undefined
  const showVoicingControls = voicingCount > 1 && onVoicingChange !== undefined
  const hasFooter = showVoicingControls || onInsert !== undefined

  const diagramContent =
    guitarVoicing !== null && definition !== null ? (
      <div className="flex w-full flex-col items-center gap-1">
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
        {showVoicingLabel && (
          <span
            data-slot="guitar-voicing-label"
            className="text-center text-[11px] leading-tight text-muted-foreground"
          >
            {guitarVoicing.label}
          </span>
        )}
      </div>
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
          {CHORD_DIAGRAM_COPY.diagramUnavailable}
        </span>
      </div>
    )

  return (
    <article
      data-slot="chord-diagram-card"
      data-instrument={resolvedInstrument}
      className={cn(
        'flex h-full min-w-0 flex-col justify-between gap-2 rounded-xl border border-border/80 bg-background/75 py-4 transition-colors hover:border-primary/35 motion-reduce:transition-none',
        isLandscape ? 'px-3.5' : 'px-5',
        className,
      )}
    >
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex min-w-0 items-baseline gap-1.5">
            <h3 className="truncate font-mono text-sm font-semibold text-foreground">
              {displaySymbol}
            </h3>
            {equivalentSymbol !== undefined && (
              <span
                data-slot="chord-equivalent-label"
                className="shrink-0 font-mono text-[10px] font-medium text-muted-foreground"
              >
                {CHORD_DIAGRAM_COPY.equivalentShortLabel(equivalentSymbol)}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {showCapoHeaderPill && (
              <span className="shrink-0 rounded-full bg-primary/12 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                {CHORD_DIAGRAM_COPY.capoBarLabel(effectiveCapo)}
              </span>
            )}

            {showAudioButton && (
              <button
                type="button"
                data-slot="chord-audio-button"
                aria-pressed={isPlaying}
                aria-label={
                  isPlaying
                    ? CHORD_DIAGRAM_COPY.stopChordAriaLabel(displaySymbol)
                    : CHORD_DIAGRAM_COPY.playChordAriaLabel(
                        displaySymbol,
                        activeVoicingLabel,
                      )
                }
                onClick={onPlayAudio}
                className={cn(
                  'inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none',
                  isPlaying
                    ? 'border-primary/50 bg-primary text-primary-foreground shadow-xs'
                    : 'border-border/70 bg-background text-muted-foreground hover:border-primary/40 hover:bg-primary/10 hover:text-primary',
                )}
              >
                {isPlaying ? (
                  <Square
                    aria-hidden="true"
                    className="size-3 fill-current"
                  />
                ) : (
                  <Volume2 aria-hidden="true" className="size-3.5" />
                )}
              </button>
            )}
          </div>
        </div>

        {badgeText !== undefined && (
          <span
            data-slot="chord-card-badge"
            className="inline-flex w-fit max-w-full truncate rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary"
          >
            {badgeText}
          </span>
        )}

        {transposedSymbol !== undefined && (
          <p className="inline-flex w-fit max-w-full truncate rounded-md bg-accent px-1.5 py-0.5 font-mono text-[11px] font-medium text-accent-foreground">
            {CHORD_DIAGRAM_COPY.soundsLikeLabel(transposedSymbol)}
          </p>
        )}

        {isBaseFallback && (
          <p className="text-[11px] leading-tight text-muted-foreground">
            {CHORD_DIAGRAM_COPY.baseVoicingNote}
          </p>
        )}

        {showHighFretNote && (
          <p className="text-[10px] leading-tight font-medium text-muted-foreground">
            {CHORD_DIAGRAM_COPY.highFretNote}
          </p>
        )}
      </div>

      {showInspectButton ? (
        <button
          type="button"
          data-slot="chord-inspect-button"
          onClick={(event) => onInspect(event.currentTarget)}
          aria-label={CHORD_DIAGRAM_COPY.inspectChordAriaLabel(
            displaySymbol,
            instrumentMeta.voicingUnitLabel.plural,
          )}
          className="group/inspect flex flex-1 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg p-1 text-left transition-colors hover:bg-accent/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
        >
          {diagramContent}
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors group-hover/inspect:text-primary motion-reduce:transition-none">
            <Maximize2 aria-hidden="true" className="size-3 shrink-0" />
            <span>
              {CHORD_DIAGRAM_COPY.inspectChordHint(
                instrumentMeta.voicingUnitLabel.plural,
              )}
            </span>
          </span>
        </button>
      ) : (
        <div className="flex flex-1 items-center justify-center py-0.5">
          {diagramContent}
        </div>
      )}

      {hasFooter && (
        <div className="flex flex-col gap-1.5">
          {showVoicingControls && (
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={handlePreviousVoicing}
                aria-label={CHORD_DIAGRAM_COPY.previousVoicingLabel(
                  displaySymbol,
                )}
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
                aria-label={CHORD_DIAGRAM_COPY.nextVoicingLabel(displaySymbol)}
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
              aria-label={CHORD_DIAGRAM_COPY.insertChordAriaLabel(displaySymbol)}
              className="inline-flex h-7 w-full cursor-pointer items-center justify-center gap-1 rounded-full border border-border bg-secondary/75 px-2.5 text-xs font-medium text-secondary-foreground transition-colors hover:border-primary/40 hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
            >
              <Plus aria-hidden="true" className="size-3 shrink-0" />
              <span>{CHORD_DIAGRAM_COPY.insertChordAction}</span>
            </button>
          )}
        </div>
      )}
    </article>
  )
}
