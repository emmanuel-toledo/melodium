import { useState } from 'react'
import { ArrowRight, Minus, Plus, RotateCcw } from 'lucide-react'
import { Badge } from '@/shared/components/shadcn/ui/badge'
import { cn } from '@/shared/utils/cn'
import type {
  ChordSheetReaderFontScale,
  InstrumentId,
  MusicalKey,
} from '../../types/chordSheet.type'
import {
  CHORD_SHEET_COPY,
  CHORD_SHEET_LIMITS,
  DEFAULT_INSTRUMENT,
} from '../../utils/chordSheetConstants'
import {
  formatSemitoneOffset,
  transposeMusicalKey,
} from '../../utils/chordSheetContent'
import { ReaderFontScaleControls } from '../chords/ReaderFontScaleControls'
import { ReadingInstrumentSwitcher } from '../chords/ReadingInstrumentSwitcher'

export interface ChordSheetDetailToolbarProps {
  hasChords: boolean
  originalInstrument?: InstrumentId
  viewInstrument?: InstrumentId
  onViewInstrumentChange?: (nextInstrument: InstrumentId) => void
  capoAdaptationSemitones?: number
  adaptedFromCapo?: number | null
  currentKey: MusicalKey | null
  transposeSemitones: number
  onTransposeChange: (nextSemitones: number) => void
  fontScale: ChordSheetReaderFontScale
  onDecreaseFontScale: () => void
  onIncreaseFontScale: () => void
  onResetFontScale: () => void
}

const NOOP = () => {}

/**
 * Compact stage-reading toolbar directly atop `ChordSheetReader` (Spec 006 FR-6..FR-8):
 * - Left: non-destructive in-memory transposition stepper (`-11..+11`, live key shift
 *   preview, and `Restablecer`, never showing "Aplicar").
 * - Right: persisted `rem`/`em` reading font scale (`A−`, percentage reset, `A+`).
 * - Single polite `role="status"` announcer updated on interaction (zero `useEffect`).
 */
export function ChordSheetDetailToolbar({
  hasChords,
  originalInstrument = DEFAULT_INSTRUMENT,
  viewInstrument = originalInstrument,
  onViewInstrumentChange = NOOP,
  capoAdaptationSemitones = 0,
  adaptedFromCapo = null,
  currentKey,
  transposeSemitones,
  onTransposeChange,
  fontScale,
  onDecreaseFontScale,
  onIncreaseFontScale,
  onResetFontScale,
}: ChordSheetDetailToolbarProps) {
  const [statusMessage, setStatusMessage] = useState('')

  const formattedOffset = formatSemitoneOffset(transposeSemitones)
  const totalDisplaySemitones = hasChords
    ? capoAdaptationSemitones + transposeSemitones
    : 0
  const effectiveShiftMod12 = ((totalDisplaySemitones % 12) + 12) % 12
  const transposedKeyPreview =
    currentKey !== null && hasChords && effectiveShiftMod12 !== 0
      ? transposeMusicalKey(currentKey, totalDisplaySemitones)
      : null

  const capoAdaptationNotice =
    hasChords && adaptedFromCapo !== null
      ? transposeSemitones !== 0
        ? CHORD_SHEET_COPY.capoAdaptedAndTransposedNotice(
            adaptedFromCapo,
            formattedOffset,
          )
        : CHORD_SHEET_COPY.capoAdaptedNotice(adaptedFromCapo)
      : null

  const canDecreaseTranspose =
    hasChords && transposeSemitones > CHORD_SHEET_LIMITS.transposeMin
  const canIncreaseTranspose =
    hasChords && transposeSemitones < CHORD_SHEET_LIMITS.transposeMax

  const handleTranspose = (nextSemitones: number) => {
    onTransposeChange(nextSemitones)
    setStatusMessage(
      CHORD_SHEET_COPY.detailTransposeStatus(
        formatSemitoneOffset(nextSemitones),
      ),
    )
  }

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-border/80 pb-3">
      <p role="status" aria-atomic="true" className="sr-only">
        {statusMessage}
      </p>

      {/* Viewing instrument switcher + live non-destructive transposition controls */}
      <div className="flex min-w-0 flex-wrap items-center gap-2.5">
        <ReadingInstrumentSwitcher
          originalInstrument={originalInstrument}
          value={viewInstrument}
          disabled={!hasChords}
          onChange={onViewInstrumentChange}
          onAnnounce={setStatusMessage}
        />

        <div
          role="group"
          aria-label={CHORD_SHEET_COPY.transposeToolbarAriaLabel}
          data-slot="detail-transpose-toolbar"
          className="flex flex-wrap items-center gap-2"
        >
          <span className="text-xs font-medium text-foreground">
            {CHORD_SHEET_COPY.transposeLabel}
          </span>

          <div className="inline-flex items-center gap-1 rounded-full border border-border bg-background/90 p-0.5">
            <button
              type="button"
              disabled={!canDecreaseTranspose}
              aria-label={CHORD_SHEET_COPY.transposeDownLabel}
              onClick={() =>
                handleTranspose(
                  Math.max(
                    CHORD_SHEET_LIMITS.transposeMin,
                    transposeSemitones - 1,
                  ),
                )
              }
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none"
            >
              <Minus aria-hidden="true" className="size-3.5" />
            </button>

            <span
              data-slot="detail-transpose-offset"
              className={cn(
                'min-w-12 px-1 text-center font-mono text-xs font-semibold tabular-nums',
                transposeSemitones === 0
                  ? 'text-muted-foreground'
                  : 'text-primary',
              )}
            >
              {formattedOffset} st
            </span>

            <button
              type="button"
              disabled={!canIncreaseTranspose}
              aria-label={CHORD_SHEET_COPY.transposeUpLabel}
              onClick={() =>
                handleTranspose(
                  Math.min(
                    CHORD_SHEET_LIMITS.transposeMax,
                    transposeSemitones + 1,
                  ),
                )
              }
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none"
            >
              <Plus aria-hidden="true" className="size-3.5" />
            </button>
          </div>

          {!hasChords ? (
            <span className="text-xs text-muted-foreground">
              {CHORD_SHEET_COPY.transposeNoChordsHint}
            </span>
          ) : (
            <>
              {currentKey !== null && transposedKeyPreview !== null && (
                <Badge
                  variant="secondary"
                  data-slot="detail-transpose-key-preview"
                  className="h-auto gap-1 px-2 py-0.5 font-mono text-[11px]"
                >
                  <span>{currentKey}</span>
                  <span className="sr-only"> a </span>
                  <ArrowRight aria-hidden="true" className="size-3" />
                  <span className="font-semibold text-primary">
                    {transposedKeyPreview}
                  </span>
                </Badge>
              )}

              {capoAdaptationNotice !== null && (
                <Badge
                  variant="outline"
                  data-slot="detail-capo-adapted-badge"
                  className="h-auto max-w-full px-2 py-0.5 text-left text-[11px] leading-snug font-medium whitespace-normal text-primary"
                >
                  {capoAdaptationNotice}
                </Badge>
              )}

              {transposeSemitones !== 0 && (
                <button
                  type="button"
                  onClick={() => handleTranspose(0)}
                  className="inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-full border border-border bg-background/90 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                >
                  <RotateCcw aria-hidden="true" className="size-3 shrink-0" />
                  <span>{CHORD_SHEET_COPY.transposeResetLabel}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Persisted reading font scale controls (A− / 100% / A+) */}
      <ReaderFontScaleControls
        fontScale={fontScale}
        onDecrease={onDecreaseFontScale}
        onIncrease={onIncreaseFontScale}
        onReset={onResetFontScale}
        onAnnounce={setStatusMessage}
        groupSlot="detail-font-scale-controls"
        valueSlot="detail-font-scale-value"
      />
    </div>
  )
}
