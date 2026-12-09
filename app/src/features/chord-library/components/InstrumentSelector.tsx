import { INSTRUMENT_LIST } from '@/shared/constants/instruments'
import { InstrumentIcon } from '@/shared/components/ui/InstrumentIcon'
import type { InstrumentId } from '@/shared/types/music.type'
import { cn } from '@/shared/utils/cn'
import { CHORD_LIBRARY_COPY } from '../utils/chordLibraryConstants'

export interface InstrumentSelectorProps {
  value: InstrumentId
  onChange: (nextInstrument: InstrumentId) => void
  className?: string
}

/**
 * Scalable registry-driven instrument selector (`Spec 009 FR-3`):
 * - Driven dynamically by `INSTRUMENT_LIST` with horizontal scroll-snap on narrow
 *   mobile screens and clean wrapping as more instruments are registered.
 * - Conveys active state non-color-only via elevated border, surface, and accent bar.
 */
export function InstrumentSelector({
  value,
  onChange,
  className,
}: InstrumentSelectorProps) {
  return (
    <div
      role="group"
      aria-label={CHORD_LIBRARY_COPY.instrumentGroupLabel}
      data-slot="chord-library-instrument-selector"
      className={cn(
        'inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-border/80 bg-muted/70 p-1 snap-x snap-mandatory sm:flex-wrap',
        className,
      )}
    >
      {INSTRUMENT_LIST.map((instrumentMeta) => {
        const isActive = value === instrumentMeta.id

        return (
          <button
            key={instrumentMeta.id}
            type="button"
            aria-pressed={isActive}
            data-slot={`instrument-option-${instrumentMeta.id}`}
            onClick={() => {
              if (!isActive) {
                onChange(instrumentMeta.id)
              }
            }}
            className={cn(
              'relative inline-flex min-h-9 shrink-0 snap-start cursor-pointer items-center gap-2 rounded-lg border px-3.5 text-sm font-medium whitespace-nowrap select-none transition-[background-color,color,border-color,transform] duration-150 ease-out active:scale-[0.98]',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none motion-reduce:active:scale-100',
              isActive
                ? 'border-primary/40 bg-background text-foreground shadow-xs after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary after:content-[""]'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            <InstrumentIcon
              instrument={instrumentMeta.id}
              className={cn(
                'size-4 shrink-0',
                isActive ? 'text-primary' : 'text-muted-foreground',
              )}
            />
            <span>{instrumentMeta.label}</span>
          </button>
        )
      })}
    </div>
  )
}
