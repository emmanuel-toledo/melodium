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
  onChange: (nextInstrument: InstrumentId) => void
  onAnnounce?: (message: string) => void
  className?: string
}

/**
 * Reusable accessible segmented viewing-instrument switcher (`Guitarra` | `Piano`)
 * shared by `ChordSheetDetailToolbar` and `ChordSheetContentEditor` (`Lectura` mode)
 * (Spec 008 FR-6). Marks the sheet's `Instrumento original` subtly and conveys active
 * state without relying solely on color (WCAG 1.4.1).
 */
export function ReadingInstrumentSwitcher({
  originalInstrument,
  value,
  disabled = false,
  onChange,
  onAnnounce,
  className,
}: ReadingInstrumentSwitcherProps) {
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
      data-slot="view-instrument-switcher"
      className={cn(
        'inline-flex items-center gap-0.5 rounded-xl border border-border/80 bg-muted/70 p-0.5',
        className,
      )}
    >
      {INSTRUMENT_IDS.map((instrumentOption) => {
        const isActive = value === instrumentOption
        const isOriginal = originalInstrument === instrumentOption
        const label = formatInstrument(instrumentOption)

        return (
          <button
            key={instrumentOption}
            type="button"
            disabled={disabled}
            aria-pressed={isActive}
            data-slot={`view-instrument-${instrumentOption}`}
            onClick={() => handleSelect(instrumentOption)}
            className={cn(
              'relative inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45 motion-reduce:transition-none',
              isActive
                ? 'border-primary/40 bg-background text-foreground shadow-xs after:absolute after:inset-x-2.5 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary after:content-[""]'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            <InstrumentIcon
              instrument={instrumentOption}
              className={cn(
                'size-3.5 shrink-0',
                isActive ? 'text-primary' : 'text-muted-foreground',
              )}
            />
            <span>{label}</span>
            {isOriginal && (
              <span className="hidden rounded-sm bg-muted px-1 py-0.5 text-[10px] leading-none font-medium text-muted-foreground sm:inline">
                {CHORD_SHEET_COPY.viewInstrumentOriginalTag}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
