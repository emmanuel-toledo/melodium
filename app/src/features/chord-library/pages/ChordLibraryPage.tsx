import { useCallback, useDeferredValue, useId, useRef, useState } from "react";
import { Hand } from "lucide-react";
import { Switch } from "@/shared/components/shadcn/ui/switch";
import { useChordAudio } from "@/shared/hooks/useChordAudio";
import type {
  ChordDefinition,
  ChordLibraryCardItem,
} from "@/shared/interfaces/chordDiagram.interface";
import { usePreferencesStore } from "@/shared/stores/preferences.store";
import type {
  ChordPlaybackMode,
  InstrumentId,
} from "@/shared/types/music.type";
import { stopChordAudio } from "@/shared/utils/chordAudio";
import {
  getVoicingStorageKey,
  searchChordLibrary,
} from "@/shared/utils/chordCatalog";
import { getInstrumentMetadata } from "@/shared/utils/instruments";
import { ChordDetailDialog } from "../components/ChordDetailDialog";
import { ChordLibraryGrid } from "../components/ChordLibraryGrid";
import { ChordLibraryToolbar } from "../components/ChordLibraryToolbar";
import { InstrumentSelector } from "../components/InstrumentSelector";
import { useChordLibraryFilters } from "../hooks/useChordLibraryFilters";
import {
  CHORD_LIBRARY_BATCH_SIZE,
  CHORD_LIBRARY_COPY,
} from "../utils/chordLibraryConstants";

/**
 * Multi-Instrument Chord Library page (`/chord-library`, `Spec 009`):
 * - Registry-driven `InstrumentSelector` + contextual Guitar-only `Modo zurdo` switch
 *   bound to global `usePreferencesStore.leftHandedChords`.
 * - URL-synced search/root/quality filters (`nuqs`) + `useDeferredValue` for snappy typing.
 * - Aspect-aware grid paginated in batches of 24 + URL-synced `ChordDetailDialog`
 *   with shared per-instrument voicing state and Web Audio playback.
 * - Zero `useEffect`: audio stops cleanly on unmount via stable React 19 ref callback.
 */
export function ChordLibraryPage() {
  const {
    instrument,
    filters,
    inspectedChordParam,
    hasActiveFilters,
    openedInSession,
    setInstrument,
    setQuery,
    setRoot,
    setQuality,
    clearRootAndQuality,
    clearFilters,
    openChord,
    closeChord,
  } = useChordLibraryFilters();

  const leftHandedChords = usePreferencesStore(
    (state) => state.leftHandedChords,
  );
  const setLeftHandedChords = usePreferencesStore(
    (state) => state.setLeftHandedChords,
  );

  const { playingId, togglePlay } = useChordAudio();

  const [visibleCount, setVisibleCount] = useState<number>(
    CHORD_LIBRARY_BATCH_SIZE,
  );
  const [voicingByKey, setVoicingByKey] = useState<Record<string, number>>({});
  const [leftHandedAnnouncement, setLeftHandedAnnouncement] = useState("");
  const [lastClickedChord, setLastClickedChord] = useState<string | null>(null);
  const leftHandedSwitchId = useId();
  const lastTriggerElRef = useRef<HTMLElement | null>(null);

  // Stable React 19 ref callback cleanup guarantees audio stops on route unmount (zero `useEffect`).
  const pageCleanupRef = useCallback(() => {
    return () => {
      stopChordAudio();
    };
  }, []);

  const deferredQuery = useDeferredValue(filters.query);
  const searchResult = searchChordLibrary(instrument, {
    query: deferredQuery,
    root: filters.root,
    quality: filters.quality,
  });

  const instrumentMeta = getInstrumentMetadata(instrument);
  const totalCount = searchResult.items.length;
  const visibleItemsCount = hasActiveFilters
    ? totalCount
    : Math.min(visibleCount, totalCount);

  const statusText =
    totalCount === 0
      ? CHORD_LIBRARY_COPY.statusZero(instrumentMeta.label)
      : searchResult.isDynamicSlashResult
        ? CHORD_LIBRARY_COPY.statusSlashResult(instrumentMeta.label)
        : !hasActiveFilters && visibleItemsCount < totalCount
          ? CHORD_LIBRARY_COPY.statusPartial(
              visibleItemsCount,
              totalCount,
              instrumentMeta.label,
            )
          : CHORD_LIBRARY_COPY.statusTotal(totalCount, instrumentMeta.label);

  const handleInstrumentChange = (nextInstrument: InstrumentId) => {
    stopChordAudio();
    setVisibleCount(CHORD_LIBRARY_BATCH_SIZE);
    setInstrument(nextInstrument);
  };

  const handleClearFilters = () => {
    stopChordAudio();
    setVisibleCount(CHORD_LIBRARY_BATCH_SIZE);
    clearFilters();
  };

  const handleQueryChange = (q: string) => {
    stopChordAudio();
    setQuery(q);
  };

  const handleRootChange: typeof setRoot = (root) => {
    stopChordAudio();
    setRoot(root);
  };

  const handleQualityChange: typeof setQuality = (quality) => {
    stopChordAudio();
    setQuality(quality);
  };

  const handleToggleLeftHanded = (checked: boolean) => {
    setLeftHandedChords(checked);
    setLeftHandedAnnouncement(
      checked
        ? CHORD_LIBRARY_COPY.leftHandedEnabledStatus
        : CHORD_LIBRARY_COPY.leftHandedDisabledStatus,
    );
  };

  const handleVoicingChange = (
    targetInstrument: InstrumentId,
    canonicalSymbol: string,
    nextIndex: number,
  ) => {
    stopChordAudio();
    const key = getVoicingStorageKey(targetInstrument, canonicalSymbol);
    setVoicingByKey((previous) => ({ ...previous, [key]: nextIndex }));
  };

  const handlePlayGridChord = (
    playId: string,
    item: ChordLibraryCardItem,
    voicingIndex: number,
  ) => {
    togglePlay(playId, item.definition, voicingIndex, {
      playbackMode: "strum",
    });
  };

  const handlePlayModalVoicing = (
    playId: string,
    definition: ChordDefinition,
    voicingIndex: number,
    playbackMode: ChordPlaybackMode,
  ) => {
    togglePlay(playId, definition, voicingIndex, { playbackMode });
  };

  const handleInspectChord = (symbol: string, triggerElement?: HTMLElement) => {
    lastTriggerElRef.current =
      triggerElement ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null);
    setLastClickedChord(symbol);
    openChord(symbol);
  };

  const handleCloseChord = () => {
    setLastClickedChord(null);
    closeChord();
  };

  const isSessionCardOpen =
    openedInSession ||
    (lastClickedChord !== null && lastClickedChord === inspectedChordParam);

  const handleShowMore = () => {
    setVisibleCount((previous) => previous + CHORD_LIBRARY_BATCH_SIZE);
  };

  return (
    <div
      ref={pageCleanupRef}
      data-slot="chord-library-page"
      className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:gap-6 sm:px-6 sm:py-8 lg:px-8"
    >
      {/* Page header: title + subtitle + instrument selector + contextual Guitar left-handed switch */}
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {CHORD_LIBRARY_COPY.pageTitle}
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            {CHORD_LIBRARY_COPY.pageSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {instrumentMeta.supportsLeftHanded && (
            <div
              data-slot="chord-library-left-handed-control"
              className="inline-flex min-h-11 items-center gap-2.5 rounded-xl border border-border/80 bg-card/80 px-3.5 py-2 shadow-2xs"
            >
              <Hand
                aria-hidden="true"
                className="size-4 shrink-0 text-primary"
              />
              <label
                htmlFor={leftHandedSwitchId}
                title={CHORD_LIBRARY_COPY.leftHandedHint}
                className="cursor-pointer text-sm font-medium text-foreground select-none"
              >
                {CHORD_LIBRARY_COPY.leftHandedLabel}
              </label>
              <Switch
                id={leftHandedSwitchId}
                checked={leftHandedChords}
                onCheckedChange={handleToggleLeftHanded}
              />
            </div>
          )}
          <InstrumentSelector
            value={instrument}
            onChange={handleInstrumentChange}
          />
        </div>
      </header>

      {/* Screen-reader live region scoped strictly to left-handed mode feedback (never audio playback) */}
      <p
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
        data-slot="left-handed-live-status"
      >
        {leftHandedAnnouncement}
      </p>

      <ChordLibraryToolbar
        filters={filters}
        hasActiveFilters={hasActiveFilters}
        statusText={statusText}
        instrumentDescription={instrumentMeta.shortDescription}
        onQueryChange={handleQueryChange}
        onRootChange={handleRootChange}
        onQualityChange={handleQualityChange}
        onClearFilters={handleClearFilters}
      />

      <ChordLibraryGrid
        instrument={instrument}
        items={searchResult.items}
        visibleCount={visibleCount}
        hasActiveFilters={hasActiveFilters}
        hiddenSlashMatch={searchResult.hiddenSlashMatch}
        voicingByKey={voicingByKey}
        playingId={playingId}
        onVoicingChange={handleVoicingChange}
        onInspectChord={handleInspectChord}
        onPlayChord={handlePlayGridChord}
        onShowMore={handleShowMore}
        onClearFilters={handleClearFilters}
        onRevealHiddenSlash={clearRootAndQuality}
      />

      <ChordDetailDialog
        inspectedChordParam={inspectedChordParam}
        pageInstrument={instrument}
        openedInSession={isSessionCardOpen}
        returnFocusToRef={lastTriggerElRef}
        voicingByKey={voicingByKey}
        playingId={playingId}
        onVoicingChange={handleVoicingChange}
        onPlayVoicing={handlePlayModalVoicing}
        onToggleLeftHanded={setLeftHandedChords}
        onClose={handleCloseChord}
      />
    </div>
  );
}

export default ChordLibraryPage;
