import { RotateCcw, Search, X } from 'lucide-react'
import { Input } from '@/shared/components/shadcn/ui/input'
import { Label } from '@/shared/components/shadcn/ui/label'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/shadcn/ui/select'
import type { ChordSheetFilters } from '../../interfaces/chordSheet.interface'
import type {
  ChordSheetInstrumentFilter,
  ChordSheetKeyFilter,
} from '../../types/chordSheet.type'
import {
  ALL_INSTRUMENTS_FILTER_VALUE,
  ALL_KEYS_FILTER_VALUE,
  CHORD_SHEET_COPY,
  INSTRUMENT_IDS,
  MAJOR_MUSICAL_KEYS,
  MINOR_MUSICAL_KEYS,
  NO_KEY_VALUE,
} from '../../utils/chordSheetConstants'
import { formatInstrument } from '../../utils/formatChordSheet'
import { InstrumentIcon } from '@/shared/components/ui/InstrumentIcon'

interface ChordSheetToolbarProps {
  filters: ChordSheetFilters
  hasActiveFilters: boolean
  visibleCount: number
  totalCount: number
  onQueryChange: (value: string) => void
  onInstrumentChange: (value: ChordSheetInstrumentFilter) => void
  onKeyChange: (value: ChordSheetKeyFilter) => void
  onClearFilters: () => void
}

function formatResultSummary(visibleCount: number, totalCount: number): string {
  if (visibleCount === totalCount) {
    return totalCount === 1
      ? '1 hoja de acordes'
      : `${totalCount} hojas de acordes`
  }
  return `Mostrando ${visibleCount} de ${totalCount} hojas de acordes`
}

/**
 * Integrated top toolbar of the chord-sheets table surface (Spec 005 FR-3):
 * full-width name search paired with a compact musical key filter and polite
 * live result summary.
 */
export function ChordSheetToolbar({
  filters,
  hasActiveFilters,
  visibleCount,
  totalCount,
  onQueryChange,
  onInstrumentChange,
  onKeyChange,
  onClearFilters,
}: ChordSheetToolbarProps) {
  return (
    <div className="flex flex-col gap-3 border-b border-border/80 px-4 py-4 sm:px-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex min-w-0 flex-1 items-center">
          <Label htmlFor="chord-sheets-search" className="sr-only">
            {CHORD_SHEET_COPY.searchLabel}
          </Label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 size-4 text-muted-foreground"
          />
          <Input
            id="chord-sheets-search"
            type="search"
            enterKeyHint="search"
            value={filters.q}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={CHORD_SHEET_COPY.searchPlaceholder}
            className="h-10 w-full scroll-mt-20 rounded-full bg-background/80 pl-10 pr-9 text-base sm:text-sm"
          />
          {filters.q.length > 0 && (
            <button
              type="button"
              aria-label={CHORD_SHEET_COPY.clearSearchLabel}
              onClick={() => onQueryChange('')}
              className="absolute right-2 inline-flex size-7 cursor-pointer scroll-mt-20 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X aria-hidden="true" className="size-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:flex md:shrink-0 md:items-center">
          <div className="md:w-56">
            <Label htmlFor="chord-sheets-instrument-filter" className="sr-only">
              {CHORD_SHEET_COPY.instrumentFilterLabel}
            </Label>
            <Select
              value={filters.instrument}
              onValueChange={(value) =>
                onInstrumentChange(value as ChordSheetInstrumentFilter)
              }
            >
              <SelectTrigger
                id="chord-sheets-instrument-filter"
                className="h-10! w-full scroll-mt-20 rounded-full bg-background/80 text-sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectGroup>
                  <SelectItem value={ALL_INSTRUMENTS_FILTER_VALUE}>
                    {CHORD_SHEET_COPY.allInstrumentsOption}
                  </SelectItem>
                  {INSTRUMENT_IDS.map((instrumentId) => (
                    <SelectItem key={instrumentId} value={instrumentId}>
                      <span className="inline-flex items-center gap-2">
                        <InstrumentIcon
                          instrument={instrumentId}
                          className="size-3.5 shrink-0 text-primary"
                        />
                        <span>{formatInstrument(instrumentId)}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="md:w-48">
            <Label htmlFor="chord-sheets-key-filter" className="sr-only">
              {CHORD_SHEET_COPY.keyFilterLabel}
            </Label>
            <Select
              value={filters.key}
              onValueChange={(value) => onKeyChange(value as ChordSheetKeyFilter)}
            >
              <SelectTrigger
                id="chord-sheets-key-filter"
                className="h-10! w-full scroll-mt-20 rounded-full bg-background/80 text-sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectGroup>
                  <SelectItem value={ALL_KEYS_FILTER_VALUE}>
                    {CHORD_SHEET_COPY.allKeysOption}
                  </SelectItem>
                  <SelectItem value={NO_KEY_VALUE}>
                    {CHORD_SHEET_COPY.noKeyOption}
                  </SelectItem>
                </SelectGroup>
                <SelectSeparator />
                <SelectGroup>
                  <SelectLabel>{CHORD_SHEET_COPY.majorKeysGroup}</SelectLabel>
                  {MAJOR_MUSICAL_KEYS.map((key) => (
                    <SelectItem key={key} value={key}>
                      {key}
                    </SelectItem>
                  ))}
                </SelectGroup>
                <SelectSeparator />
                <SelectGroup>
                  <SelectLabel>{CHORD_SHEET_COPY.minorKeysGroup}</SelectLabel>
                  {MINOR_MUSICAL_KEYS.map((key) => (
                    <SelectItem key={key} value={key}>
                      {key}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground sm:text-sm">
        <p aria-live="polite" aria-atomic="true">
          {formatResultSummary(visibleCount, totalCount)}
        </p>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex h-7 cursor-pointer scroll-mt-20 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RotateCcw aria-hidden="true" className="size-3.5" />
            {CHORD_SHEET_COPY.clearFilters}
          </button>
        )}
      </div>
    </div>
  )
}
