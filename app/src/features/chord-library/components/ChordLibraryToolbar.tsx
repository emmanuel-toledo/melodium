import { useId } from 'react'
import { Search, X } from 'lucide-react'
import { Input } from '@/shared/components/shadcn/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/shadcn/ui/select'
import {
  ENHARMONIC_ROOT_LABELS,
  MAJOR_MUSICAL_KEYS,
} from '@/shared/constants/instruments'
import type { ChordLibraryFilterState } from '@/shared/interfaces/chordDiagram.interface'
import type {
  ChordQualityFilter,
  ChordRootFilter,
} from '@/shared/types/music.type'
import { CHORD_QUALITIES } from '@/shared/utils/chordTheory'
import { cn } from '@/shared/utils/cn'
import { CHORD_LIBRARY_COPY } from '../utils/chordLibraryConstants'

export interface ChordLibraryToolbarProps {
  filters: ChordLibraryFilterState
  hasActiveFilters: boolean
  statusText: string
  instrumentDescription: string
  onQueryChange: (query: string) => void
  onRootChange: (root: ChordRootFilter) => void
  onQualityChange: (quality: ChordQualityFilter) => void
  onClearFilters: () => void
}

const ROOT_FILTER_OPTIONS: readonly ChordRootFilter[] = [
  'all',
  ...MAJOR_MUSICAL_KEYS,
]

/**
 * Translucent studio filter toolbar (`Spec 009 FR-4`):
 * - Standard English chord-notation search input with inline clear button.
 * - Quality `<Select>` across all 11 canonical qualities.
 * - Chromatic 12-root pill rail with enharmonic accessible labels (`C# / Db`, `A# / Bb`).
 * - Live polite results readout + `Limpiar filtros` action.
 */
export function ChordLibraryToolbar({
  filters,
  hasActiveFilters,
  statusText,
  instrumentDescription,
  onQueryChange,
  onRootChange,
  onQualityChange,
  onClearFilters,
}: ChordLibraryToolbarProps) {
  const searchId = useId()
  const qualityId = useId()

  return (
    <section
      aria-label="Filtros de la biblioteca de acordes"
      data-slot="chord-library-toolbar"
      className="flex flex-col gap-4 rounded-2xl border border-border/80 bg-card/85 p-4 shadow-xs backdrop-blur-md sm:p-5"
    >
      {/* Row 1: Search input + Quality select */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex min-w-0 flex-1 items-center">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 size-4 text-muted-foreground"
          />
          <Input
            id={searchId}
            type="search"
            value={filters.query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={CHORD_LIBRARY_COPY.searchPlaceholder}
            aria-label={CHORD_LIBRARY_COPY.searchLabel}
            className="h-10 rounded-full pr-9 pl-9 text-base md:text-sm"
          />
          {filters.query.length > 0 && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              aria-label={CHORD_LIBRARY_COPY.clearSearchLabel}
              className="absolute right-1.5 inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            >
              <X aria-hidden="true" className="size-3.5" />
            </button>
          )}
        </div>

        <Select
          value={filters.quality}
          onValueChange={(value) => onQualityChange(value as ChordQualityFilter)}
        >
          <SelectTrigger
            id={qualityId}
            aria-label={CHORD_LIBRARY_COPY.qualityLabel}
            className="h-10! w-full rounded-full text-base md:w-56 md:text-sm"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            <SelectGroup>
              <SelectItem value="all">
                {CHORD_LIBRARY_COPY.allQualitiesLabel}
              </SelectItem>
              {CHORD_QUALITIES.map((qualityOption) => (
                <SelectItem key={qualityOption.id} value={qualityOption.id}>
                  {qualityOption.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      {/* Row 2: Chromatic root note pills */}
      <div
        role="group"
        aria-label={CHORD_LIBRARY_COPY.rootGroupLabel}
        data-slot="chord-library-root-filters"
        className="flex flex-wrap items-center gap-1.5"
      >
        {ROOT_FILTER_OPTIONS.map((rootOption) => {
          const isActive = filters.root === rootOption
          const label =
            rootOption === 'all' ? CHORD_LIBRARY_COPY.allRootsLabel : rootOption
          const enharmonicTitle =
            rootOption === 'all'
              ? undefined
              : ENHARMONIC_ROOT_LABELS[rootOption]

          return (
            <button
              key={rootOption}
              type="button"
              aria-pressed={isActive}
              aria-label={enharmonicTitle ?? label}
              title={enharmonicTitle}
              onClick={() => onRootChange(rootOption)}
              className={cn(
                'inline-flex h-8 min-w-9 cursor-pointer items-center justify-center rounded-full border px-2.5 text-xs font-medium select-none transition-[background-color,color,border-color,transform] duration-150 ease-out active:scale-95',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none motion-reduce:active:scale-100',
                rootOption !== 'all' && 'font-mono',
                isActive
                  ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                  : 'border-border/70 bg-secondary/65 text-secondary-foreground hover:border-primary/35 hover:bg-secondary',
              )}
            >
              {label}
            </button>
          )
        })}
      </div>

      {/* Row 3: Live status count + instrument caption + Clear CTA */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <p
            role="status"
            aria-live="polite"
            data-slot="chord-library-status"
            className="font-medium text-foreground/90 tabular-nums"
          >
            {statusText}
          </p>
          <span aria-hidden="true" className="hidden text-border sm:inline">
            •
          </span>
          <span className="hidden text-muted-foreground sm:inline">
            {instrumentDescription}
          </span>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="cursor-pointer font-medium text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {CHORD_LIBRARY_COPY.clearFilters}
          </button>
        )}
      </div>
    </section>
  )
}
