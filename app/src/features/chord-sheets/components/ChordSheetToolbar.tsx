import { RotateCcw, Search, X } from 'lucide-react'
import { Button } from '@/shared/components/shadcn/ui/button'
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
import type { ChordSheetFilters } from '../interfaces/chordSheet.interface'
import type {
  ChordSheetKeyFilter,
  ChordSheetSort,
} from '../types/chordSheet.type'
import {
  ALL_KEYS_FILTER_VALUE,
  CHORD_SHEET_COPY,
  MAJOR_MUSICAL_KEYS,
  MINOR_MUSICAL_KEYS,
  NO_KEY_VALUE,
  SORT_OPTIONS,
} from '../utils/chordSheetConstants'

interface ChordSheetToolbarProps {
  filters: ChordSheetFilters
  hasActiveFilters: boolean
  visibleCount: number
  totalCount: number
  onQueryChange: (value: string) => void
  onKeyChange: (value: ChordSheetKeyFilter) => void
  onSortChange: (value: ChordSheetSort) => void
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

export function ChordSheetToolbar({
  filters,
  hasActiveFilters,
  visibleCount,
  totalCount,
  onQueryChange,
  onKeyChange,
  onSortChange,
  onClearFilters,
}: ChordSheetToolbarProps) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_13rem_14rem]">
        <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
          <Label htmlFor="chord-sheets-search" className="pb-2">
            {CHORD_SHEET_COPY.searchLabel}
          </Label>
          <div className="relative flex items-center">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 size-4 text-muted-foreground"
            />
            <Input
              id="chord-sheets-search"
              type="search"
              enterKeyHint="search"
              value={filters.q}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder={CHORD_SHEET_COPY.searchPlaceholder}
              className="scroll-mt-20 pl-9 pr-9"
            />
            {filters.q.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={CHORD_SHEET_COPY.clearSearchLabel}
                onClick={() => onQueryChange('')}
                className="absolute right-1.5 scroll-mt-20"
              >
                <X />
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="chord-sheets-key-filter" className="pb-2">
            {CHORD_SHEET_COPY.keyFilterLabel}
          </Label>
          <Select
            value={filters.key}
            onValueChange={(value) => onKeyChange(value as ChordSheetKeyFilter)}
          >
            <SelectTrigger
              id="chord-sheets-key-filter"
              className="w-full scroll-mt-20"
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

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="chord-sheets-sort" className="pb-2">
            {CHORD_SHEET_COPY.sortLabel}
          </Label>
          <Select
            value={filters.sort}
            onValueChange={(value) => onSortChange(value as ChordSheetSort)}
          >
            <SelectTrigger
              id="chord-sheets-sort"
              className="w-full scroll-mt-20"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectGroup>
                {SORT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <p aria-live="polite" aria-atomic="true" className="pt-1">
          {formatResultSummary(visibleCount, totalCount)}
        </p>

        {hasActiveFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClearFilters}
            className="scroll-mt-20"
          >
            <RotateCcw data-icon="inline-start" />
            {CHORD_SHEET_COPY.clearFilters}
          </Button>
        )}
      </div>
    </div>
  )
}
