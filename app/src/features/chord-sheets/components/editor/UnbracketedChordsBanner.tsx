import { Wand2 } from 'lucide-react'
import { Button } from '@/shared/components/shadcn/ui/button'
import { CHORD_SHEET_COPY } from '../../utils/chordSheetConstants'
import {
  formatUnbracketedChordsPreview,
  type UnbracketedChordsDetection,
} from '../../utils/detectUnbracketedChords'

export interface UnbracketedChordsBannerProps {
  detection: UnbracketedChordsDetection
  disabled?: boolean
  onAdjust: () => void
  onIgnore: () => void
}

/**
 * Non-blocking inline suggestion rendered above the chord-sheet content editor
 * (in both Write and Read modes) whenever valid unbracketed chord lines are
 * detected (Spec 011 v1.2.3 FR-3/FR-4).
 */
export function UnbracketedChordsBanner({
  detection,
  disabled = false,
  onAdjust,
  onIgnore,
}: UnbracketedChordsBannerProps) {
  if (detection.count === 0) return null

  const preview = formatUnbracketedChordsPreview(detection.uniqueSymbols)

  return (
    <div
      role="region"
      aria-label={CHORD_SHEET_COPY.unbracketedBannerRegionAriaLabel}
      data-slot="unbracketed-chords-banner"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/25 bg-accent/60 px-3 py-2 text-sm text-accent-foreground"
    >
      <span className="inline-flex min-w-0 items-center gap-1.5 font-medium">
        <Wand2 aria-hidden="true" className="size-4 shrink-0 text-primary" />
        <span className="break-words">
          {CHORD_SHEET_COPY.unbracketedBannerLabel(detection.count, preview)}
        </span>
      </span>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          size="xs"
          disabled={disabled}
          onClick={onAdjust}
          className="min-h-9 scroll-mt-20 touch-manipulation motion-reduce:transition-none sm:min-h-7"
        >
          {CHORD_SHEET_COPY.unbracketedBannerAdjustAction(detection.count)}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={disabled}
          onClick={onIgnore}
          className="min-h-9 scroll-mt-20 touch-manipulation motion-reduce:transition-none sm:min-h-7"
        >
          {CHORD_SHEET_COPY.unbracketedBannerIgnoreAction}
        </Button>
      </div>
    </div>
  )
}
