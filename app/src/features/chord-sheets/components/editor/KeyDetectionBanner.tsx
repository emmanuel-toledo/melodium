import { Sparkles } from 'lucide-react'
import { Button } from '@/shared/components/shadcn/ui/button'
import type { MusicalKey } from '../../types/chordSheet.type'
import { CHORD_SHEET_COPY } from '../../utils/chordSheetConstants'

interface KeyDetectionBannerProps {
  detectedKey: MusicalKey
  disabled?: boolean
  onApply: (key: MusicalKey) => void
  onIgnore: (key: MusicalKey) => void
}

/**
 * Non-blocking inline suggestion displayed under `Tonalidad` when a musical key
 * is confidently detected from `content` while `Tonalidad` is unset (FR-9, D13).
 */
export function KeyDetectionBanner({
  detectedKey,
  disabled = false,
  onApply,
  onIgnore,
}: KeyDetectionBannerProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/25 bg-accent/60 px-3 py-2 text-sm text-accent-foreground"
    >
      <span className="inline-flex items-center gap-1.5 font-medium">
        <Sparkles aria-hidden="true" className="size-4 shrink-0 text-primary" />
        <span>{CHORD_SHEET_COPY.keyDetectedLabel(detectedKey)}</span>
      </span>

      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          size="xs"
          disabled={disabled}
          onClick={() => onApply(detectedKey)}
          className="scroll-mt-20"
        >
          {CHORD_SHEET_COPY.applyDetectedKey(detectedKey)}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={disabled}
          onClick={() => onIgnore(detectedKey)}
          className="scroll-mt-20"
        >
          {CHORD_SHEET_COPY.ignoreDetectedKey}
        </Button>
      </div>
    </div>
  )
}
