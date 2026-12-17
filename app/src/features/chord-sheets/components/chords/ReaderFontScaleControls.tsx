import { cn } from '@/shared/utils/cn'
import type { ChordSheetReaderFontScale } from '../../types/chordSheet.type'
import {
  CHORD_SHEET_COPY,
  DEFAULT_READER_FONT_SCALE,
  READER_FONT_SCALES,
} from '../../utils/chordSheetConstants'

export interface ReaderFontScaleControlsProps {
  fontScale: ChordSheetReaderFontScale
  onDecrease: () => void
  onIncrease: () => void
  onReset: () => void
  disabled?: boolean
  /** `'stage'` enlarges touch targets for coarse/mobile playback use without changing Detail/Editor. */
  size?: 'default' | 'stage'
  /** Optional callback fired with the Spanish live-region announcement text. */
  onAnnounce?: (message: string) => void
  /** Optional `data-slot` attributes to preserve screen-specific test hooks. */
  groupSlot?: string
  valueSlot?: string
}

/**
 * Pure, store-agnostic reading typography scale control (`A− / % / A+`) shared
 * between the Detail Live Reading Studio (`Spec 006 FR-7`), the Editor's
 * Read view (`Spec 003 FR-24`), and the Playback Viewer (`Spec 010 FR-8`).
 */
export function ReaderFontScaleControls({
  fontScale,
  onDecrease,
  onIncrease,
  onReset,
  disabled = false,
  size = 'default',
  onAnnounce,
  groupSlot = 'reader-font-scale-controls',
  valueSlot = 'reader-font-scale-value',
}: ReaderFontScaleControlsProps) {
  const isStage = size === 'stage'
  const scaleIndex = READER_FONT_SCALES.findIndex(
    (item) => item.id === fontScale,
  )
  const resolvedIndex = scaleIndex === -1 ? 1 : scaleIndex
  const activeScale = READER_FONT_SCALES[resolvedIndex] ?? READER_FONT_SCALES[1]
  const canDecrease = !disabled && resolvedIndex > 0
  const canIncrease = !disabled && resolvedIndex < READER_FONT_SCALES.length - 1
  const isDefault = fontScale === DEFAULT_READER_FONT_SCALE

  const handleDecrease = () => {
    if (!canDecrease) return
    const next = READER_FONT_SCALES[resolvedIndex - 1]
    onDecrease()
    onAnnounce?.(CHORD_SHEET_COPY.detailFontScaleStatus(next.label))
  }

  const handleIncrease = () => {
    if (!canIncrease) return
    const next = READER_FONT_SCALES[resolvedIndex + 1]
    onIncrease()
    onAnnounce?.(CHORD_SHEET_COPY.detailFontScaleStatus(next.label))
  }

  const handleReset = () => {
    if (disabled || isDefault) return
    onReset()
    onAnnounce?.(CHORD_SHEET_COPY.detailFontScaleStatus('100%'))
  }

  return (
    <div
      role="group"
      aria-label={CHORD_SHEET_COPY.detailFontScaleGroupLabel}
      data-slot={groupSlot}
      className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-border bg-background/90 p-0.5"
    >
      <button
        type="button"
        disabled={!canDecrease}
        aria-label={CHORD_SHEET_COPY.detailFontScaleDecrease}
        onClick={handleDecrease}
        className={cn(
          'inline-flex cursor-pointer items-center justify-center rounded-full font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none',
          isStage
            ? 'min-h-10 min-w-10 px-2.5 text-xs sm:min-h-9 sm:min-w-9 pointer-coarse:min-h-10 pointer-coarse:min-w-10'
            : 'min-h-7 min-w-8 px-2 text-xs',
        )}
      >
        A−
      </button>

      <button
        type="button"
        disabled={disabled || isDefault}
        data-slot={valueSlot}
        aria-label={CHORD_SHEET_COPY.detailFontScaleReset}
        onClick={handleReset}
        className={cn(
          'inline-flex items-center justify-center rounded-full font-mono text-xs font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none motion-reduce:transition-none',
          isStage
            ? 'min-h-10 min-w-12 px-2 sm:min-h-9 sm:min-w-11 pointer-coarse:min-h-10'
            : 'min-h-7 min-w-11 px-1.5',
          isDefault || disabled
            ? 'text-muted-foreground'
            : 'cursor-pointer text-primary hover:bg-muted',
        )}
      >
        {activeScale.label}
      </button>

      <button
        type="button"
        disabled={!canIncrease}
        aria-label={CHORD_SHEET_COPY.detailFontScaleIncrease}
        onClick={handleIncrease}
        className={cn(
          'inline-flex cursor-pointer items-center justify-center rounded-full font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none',
          isStage
            ? 'min-h-10 min-w-10 px-2.5 text-xs sm:min-h-9 sm:min-w-9 pointer-coarse:min-h-10 pointer-coarse:min-w-10'
            : 'min-h-7 min-w-8 px-2 text-xs',
        )}
      >
        A+
      </button>
    </div>
  )
}
