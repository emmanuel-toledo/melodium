import { useId, useState } from "react";
import { Search, X } from "lucide-react";
import { Badge } from "@/shared/components/shadcn/ui/badge";
import { Input } from "@/shared/components/shadcn/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/shadcn/ui/select";
import { ChordDiagramCard } from "@/shared/components/ui/ChordDiagramCard";
import { InstrumentIcon } from "@/shared/components/ui/InstrumentIcon";
import { useChordAudio } from "@/shared/hooks/useChordAudio";
import type { ChordLibraryFilterState } from "@/shared/interfaces/chordDiagram.interface";
import type {
  ChordQualityFilter,
  ChordRootFilter,
} from "@/shared/types/music.type";
import {
  CHORD_CATALOG_BY_INSTRUMENT,
  CHORD_QUALITIES,
  DEFAULT_CHORD_LIBRARY_FILTERS,
  filterChordLibrary,
  getVoicingStorageKey,
} from "@/shared/utils/chordCatalog";
import { cn } from "@/shared/utils/cn";
import type { InstrumentId } from "../../types/chordSheet.type";
import {
  CHORD_LIBRARY_BATCH_SIZE,
  CHORD_SHEET_COPY,
  MAJOR_MUSICAL_KEYS,
} from "../../utils/chordSheetConstants";
import { formatInstrument } from "../../utils/formatChordSheet";

export interface ChordLibraryPanelProps {
  instrument: InstrumentId;
  capo: number;
  voicingBySymbol: Readonly<Record<string, number>>;
  onVoicingChange: (canonicalSymbol: string, nextIndex: number) => void;
  onInsertChord: (symbol: string) => void;
  disabled?: boolean;
  variant?: "desktop" | "studio" | "drawer";
  filters?: ChordLibraryFilterState;
  onFiltersChange?: (next: ChordLibraryFilterState) => void;
  visibleCount?: number;
  onVisibleCountChange?: (next: number) => void;
}

const ROOT_FILTER_OPTIONS: readonly ChordRootFilter[] = [
  "all",
  ...MAJOR_MUSICAL_KEYS,
];

/**
 * Searchable, filterable chord library panel keyed by instrument with 24-card
 * incremental batching (`Mostrar más`) and dynamic capo reflection (Spec 003 FR-19, FR-20).
 * Filter state is strictly local to the editor and never synced to URL query params.
 */
export function ChordLibraryPanel({
  instrument,
  capo,
  voicingBySymbol,
  onVoicingChange,
  onInsertChord,
  disabled = false,
  variant = "desktop",
  filters: controlledFilters,
  onFiltersChange,
  visibleCount: controlledVisibleCount,
  onVisibleCountChange,
}: ChordLibraryPanelProps) {
  const headingId = useId();
  const searchId = useId();
  const qualityId = useId();
  const { playingId, togglePlay } = useChordAudio();

  const [internalFilters, setInternalFilters] =
    useState<ChordLibraryFilterState>(DEFAULT_CHORD_LIBRARY_FILTERS);
  const [internalVisibleCount, setInternalVisibleCount] = useState<number>(
    CHORD_LIBRARY_BATCH_SIZE,
  );

  const filters = controlledFilters ?? internalFilters;
  const setFilters = onFiltersChange ?? setInternalFilters;
  const visibleCount = controlledVisibleCount ?? internalVisibleCount;
  const setVisibleCount = onVisibleCountChange ?? setInternalVisibleCount;

  const isEmbedded = variant === "drawer" || variant === "studio";
  const isPiano = instrument === "piano";
  const effectiveCapo = isPiano ? 0 : capo;
  const catalog = CHORD_CATALOG_BY_INSTRUMENT[instrument];
  const isFiltered =
    filters.query.trim().length > 0 ||
    filters.root !== "all" ||
    filters.quality !== "all";

  const filteredChords = filterChordLibrary(catalog, filters, instrument);
  const displayedChords = isFiltered
    ? filteredChords
    : filteredChords.slice(0, visibleCount);
  const remainingCount = filteredChords.length - displayedChords.length;
  const hasMore = !isFiltered && remainingCount > 0;

  const handleResetFilters = () => {
    setFilters(DEFAULT_CHORD_LIBRARY_FILTERS);
    setVisibleCount(CHORD_LIBRARY_BATCH_SIZE);
  };

  const handleShowMore = () => {
    setVisibleCount(visibleCount + CHORD_LIBRARY_BATCH_SIZE);
  };

  const statusText =
    filteredChords.length === 0
      ? "0 acordes"
      : displayedChords.length < filteredChords.length
        ? `Mostrando ${displayedChords.length} de ${filteredChords.length} acordes`
        : filteredChords.length === 1
          ? "1 acorde"
          : `${filteredChords.length} acordes`;

  return (
    <section
      aria-labelledby={isEmbedded ? undefined : headingId}
      aria-label={isEmbedded ? CHORD_SHEET_COPY.chordLibraryTitle : undefined}
      data-slot="chord-library-panel"
      data-instrument={instrument}
      className={cn(
        "flex flex-col gap-4",
        isEmbedded
          ? "min-h-0 flex-1"
          : "rounded-2xl border border-border bg-card p-6",
      )}
    >
      {!isEmbedded && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id={headingId}
              className="font-heading text-base font-semibold text-foreground"
            >
              {CHORD_SHEET_COPY.chordLibraryTitle}
            </h2>

            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="secondary" className="gap-1 p-3">
                <InstrumentIcon instrument={instrument} className="size-3" />
                {formatInstrument(instrument)}
              </Badge>
              {effectiveCapo > 0 && (
                <Badge variant="default" className="text-[11px]">
                  {CHORD_SHEET_COPY.capoBarLabel(effectiveCapo)}
                </Badge>
              )}
            </div>
          </div>

          {effectiveCapo > 0 && (
            <p className="text-xs text-muted-foreground">
              {CHORD_SHEET_COPY.capoRelativeNote}
            </p>
          )}
        </div>
      )}

      {isEmbedded && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
          <Badge variant="secondary" className="gap-1 p-3">
            <InstrumentIcon instrument={instrument} className="size-3" />
            {formatInstrument(instrument)}
          </Badge>
          {effectiveCapo > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">
                {CHORD_SHEET_COPY.capoRelativeNote}
              </span>
              <Badge variant="default" className="text-[11px]">
                {CHORD_SHEET_COPY.capoBarLabel(effectiveCapo)}
              </Badge>
            </div>
          )}
        </div>
      )}

      {/* Local library filters */}
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1">
          <div className="relative flex items-center">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground"
            />
            <Input
              id={searchId}
              type="search"
              value={filters.query}
              onChange={(event) =>
                setFilters({ ...filters, query: event.target.value })
              }
              placeholder={CHORD_SHEET_COPY.chordLibrarySearchPlaceholder}
              aria-label={CHORD_SHEET_COPY.chordLibrarySearchLabel}
              className="h-10 pr-8 pl-8 text-base md:text-xs"
            />
          </div>

          <div className="relative flex items-center flex-row flex-wrap">
            {filters.query.length > 0 && (
              <button
                type="button"
                onClick={() => setFilters({ ...filters, query: "" })}
                aria-label={CHORD_SHEET_COPY.clearSearchLabel}
                className="absolute right-1.5 inline-flex size-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              >
                <X aria-hidden="true" className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        <div
          role="group"
          aria-label="Filtrar por nota raíz"
          className="flex flex-wrap gap-1"
        >
          {ROOT_FILTER_OPTIONS.map((rootOption) => {
            const isActive = filters.root === rootOption;
            const label =
              rootOption === "all"
                ? CHORD_SHEET_COPY.chordLibraryAllRoots
                : rootOption;

            return (
              <button
                key={rootOption}
                type="button"
                aria-pressed={isActive}
                onClick={() => setFilters({ ...filters, root: rootOption })}
                className={cn(
                  "inline-flex h-6 min-w-6 cursor-pointer items-center justify-center rounded-full px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                  rootOption !== "all" && "font-mono",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary/75 text-secondary-foreground hover:bg-secondary",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>

        <Select
          value={filters.quality}
          onValueChange={(value) =>
            setFilters({ ...filters, quality: value as ChordQualityFilter })
          }
        >
          <SelectTrigger
            id={qualityId}
            aria-label={CHORD_SHEET_COPY.chordLibraryQualityLabel}
            className="h-10! w-full text-base md:text-xs"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            <SelectGroup>
              <SelectItem value="all">
                {CHORD_SHEET_COPY.chordLibraryAllQualities}
              </SelectItem>
              {CHORD_QUALITIES.map((qualityOption) => (
                <SelectItem key={qualityOption.id} value={qualityOption.id}>
                  {qualityOption.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>

        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <p role="status" aria-live="polite" className="tabular-nums">
            {statusText}
          </p>
          {isFiltered && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="cursor-pointer font-medium text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {CHORD_SHEET_COPY.clearFilters}
            </button>
          )}
        </div>
      </div>

      {/* Results grid */}
      {filteredChords.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-6 text-center">
          <p className="text-xs leading-relaxed text-muted-foreground">
            {CHORD_SHEET_COPY.chordLibraryEmpty}
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex h-7 cursor-pointer items-center justify-center rounded-full border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
          >
            {CHORD_SHEET_COPY.clearFilters}
          </button>
        </div>
      ) : (
        <div
          className={cn(
            "studio-scroll flex flex-col gap-3 overflow-y-auto pr-1",
            isEmbedded ? "min-h-0 flex-1" : "max-h-[28rem]",
          )}
        >
          <div
            data-slot="chord-library-grid"
            className={cn(
              "grid gap-2.5",
              isPiano ? "grid-cols-1" : "grid-cols-2",
            )}
          >
            {displayedChords.map((chord) => {
              const voicingKey = getVoicingStorageKey(instrument, chord.symbol);
              const voicingIndex = voicingBySymbol[voicingKey] ?? 0;
              const playId = `editor-lib:${voicingKey}:${voicingIndex}:${effectiveCapo}`;
              return (
                <ChordDiagramCard
                  key={voicingKey}
                  displaySymbol={chord.symbol}
                  definition={chord}
                  instrument={instrument}
                  capo={effectiveCapo}
                  voicingIndex={voicingIndex}
                  onVoicingChange={(nextIndex) =>
                    onVoicingChange(voicingKey, nextIndex)
                  }
                  onPlayAudio={() =>
                    togglePlay(playId, chord, voicingIndex, {
                      capo: effectiveCapo,
                    })
                  }
                  isPlaying={playingId === playId}
                  onInsert={onInsertChord}
                  disabled={disabled}
                />
              );
            })}
          </div>

          {hasMore && (
            <button
              type="button"
              onClick={handleShowMore}
              className="inline-flex h-8 w-full shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-secondary/70 px-3 text-xs font-medium text-secondary-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            >
              {`${CHORD_SHEET_COPY.chordLibraryShowMore} (${remainingCount})`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
