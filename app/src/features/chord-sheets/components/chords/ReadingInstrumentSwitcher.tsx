import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/shared/components/shadcn/ui/tooltip'
import { InstrumentIcon } from '@/shared/components/ui/InstrumentIcon'
import { cn } from '@/shared/utils/cn'
import type { InstrumentId } from '../../types/chordSheet.type'
import {
  CHORD_SHEET_COPY,
  INSTRUMENT_IDS,
} from '../../utils/chordSheetConstants'
import { formatInstrument } from '../../utils/formatChordSheet'

export interface ReadingInstrumentSwitcherProps {
  originalInstrument: InstrumentId
  value: InstrumentId
  disabled?: boolean
  /** `'stage'` enlarges touch targets & uses compact `< sm` icon mode for Playback Viewer without changing Detail/Editor. */
  size?: 'default' | 'stage'
  /** Optional `data-slot` override for screen-specific test hooks. */
  groupSlot?: string
  onChange: (nextInstrument: InstrumentId) => void
  onAnnounce?: (message: string) => void
  className?: string
}

/**
 * Reusable accessible segmented viewing-instrument switcher (`Guitarra` | `Piano`)
 * shared by `ChordSheetDetailToolbar`, `ChordSheetContentEditor` (`Lectura` mode),
 * and `PlaybackControlBar` (`size="stage"`, Spec 008 FR-6, Spec 010 v1.4.2 FR-2).
 * Conveys active state without relying solely on color (WCAG 1.4.1).
 */
export function ReadingInstrumentSwitcher({
  originalInstrument,
  value,
  disabled = false,
  size = 'default',
  groupSlot = 'view-instrument-switcher',
  onChange,
  onAnnounce,
  className,
}: ReadingInstrumentSwitcherProps) {
  const isStage = size === 'stage'

  const handleSelect = (nextInstrument: InstrumentId) => {
    if (disabled || nextInstrument === value) return
    onChange(nextInstrument)
    onAnnounce?.(
      CHORD_SHEET_COPY.viewInstrumentStatus(formatInstrument(nextInstrument)),
    )
  }

  return (
    <div
      role="group"
      aria-label={CHORD_SHEET_COPY.viewInstrumentGroupLabel}
      data-slot={groupSlot}
      className={cn(
        'inline-flex shrink-0 items-center gap-0.5 p-0.5',
        isStage
          ? 'rounded-full border border-border bg-background/90'
          : 'rounded-xl border border-border/80 bg-muted/70',
        className,
      )}
    >
      {INSTRUMENT_IDS.map((instrumentOption) => {
        const isActive = value === instrumentOption
        const isOriginal = originalInstrument === instrumentOption
        const label = formatInstrument(instrumentOption)

        const button = (
          <button
            key={instrumentOption}
            type="button"
            disabled={disabled}
            aria-pressed={isActive}
            data-slot={`view-instrument-${instrumentOption}`}
            data-original={isOriginal ? 'true' : undefined}
            onClick={() => handleSelect(instrumentOption)}
            className={cn(
              'relative inline-flex cursor-pointer items-center justify-center gap-1.5 border text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45 motion-reduce:transition-none',
              isStage
                ? cn(
                    'min-h-10 min-w-10 rounded-full px-2.5 sm:min-h-9 sm:min-w-0 pointer-coarse:min-h-10',
                    isActive
                      ? 'border-primary/40 bg-accent/85 font-semibold text-accent-foreground shadow-xs after:absolute after:inset-x-3 after:bottom-0.5 after:h-0.5 after:rounded-full after:bg-primary after:content-[""]'
                      : 'border-transparent text-muted-foreground hover:bg-muted hover:text-foreground',
                  )
                : cn(
                    'min-h-7 rounded-lg px-2.5',
                    isActive
                      ? 'border-primary/40 bg-background text-foreground shadow-xs after:absolute after:inset-x-2.5 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary after:content-[""]'
                      : 'border-transparent text-muted-foreground hover:text-foreground',
                  ),
            )}
          >
            <InstrumentIcon
              instrument={instrumentOption}
              className={cn(
                isStage ? 'size-4 shrink-0 sm:size-3.5' : 'size-3.5 shrink-0',
                isActive ? 'text-primary' : 'text-muted-foreground',
              )}
            />
            <span className={isStage ? 'sr-only sm:not-sr-only' : undefined}>
              {label}
            </span>
            {!isStage && isOriginal && (
              <span className="hidden rounded-sm bg-muted px-1 py-0.5 text-[10px] leading-none font-medium text-muted-foreground sm:inline">
                {CHORD_SHEET_COPY.viewInstrumentOriginalTag}
              </span>
            )}
          </button>
        )

        if (isStage && !disabled) {
          return (
            <Tooltip key={instrumentOption}>
              <TooltipTrigger asChild>{button}</TooltipTrigger>
              <TooltipContent side="top">{label}</TooltipContent>
            </Tooltip>
          )
        }

        return button
      })}
    </div>
  )
}
