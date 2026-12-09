import { useCallback, useId, useState } from 'react'
import {
  ArrowLeftRight,
  Check,
  Hand,
  ListMusic,
  Square,
  Volume2,
} from 'lucide-react'
import { Button } from '@/shared/components/shadcn/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/shadcn/ui/dialog'
import { Switch } from '@/shared/components/shadcn/ui/switch'
import { GuitarChordDiagram } from '@/shared/components/ui/GuitarChordDiagram'
import { InstrumentIcon } from '@/shared/components/ui/InstrumentIcon'
import { PianoChordDiagram } from '@/shared/components/ui/PianoChordDiagram'
import {
  CHORD_DIAGRAM_COPY,
  INSTRUMENT_LIST,
} from '@/shared/constants/instruments'
import type {
  ChordDefinition,
  ChordTheoryInfo,
} from '@/shared/interfaces/chordDiagram.interface'
import { usePreferencesStore } from '@/shared/stores/preferences.store'
import type {
  ChordPlaybackMode,
  InstrumentId,
} from '@/shared/types/music.type'
import { stopChordAudio } from '@/shared/utils/chordAudio'
import {
  getVoicingStorageKey,
  resolveChordDiagram,
} from '@/shared/utils/chordCatalog'
import { getChordTheoryInfo } from '@/shared/utils/chordTheory'
import { cn } from '@/shared/utils/cn'
import { getInstrumentMetadata } from '@/shared/utils/instruments'
import { CHORD_LIBRARY_COPY } from '../utils/chordLibraryConstants'
import { ChordInstrumentComparison } from './ChordInstrumentComparison'
import { ChordTheoryStrip } from './ChordTheoryStrip'

type ModalViewMode = InstrumentId | 'compare'

export interface ChordDetailDialogProps {
  /** Raw `?chord=` value from URL (preserves flat spelling such as `"Bb"` or `"G/B"`). */
  inspectedChordParam: string
  /** Active page instrument (seeds initial local modal tab without mutating `?instrument=`). */
  pageInstrument: InstrumentId
  /** True when opened from clicking a card in-session; false for external deep-links. */
  openedInSession: boolean
  voicingByKey: Readonly<Record<string, number>>
  playingId: string | null
  onVoicingChange: (
    instrument: InstrumentId,
    canonicalSymbol: string,
    nextIndex: number,
  ) => void
  onPlayVoicing: (
    playId: string,
    definition: ChordDefinition,
    voicingIndex: number,
    mode: ChordPlaybackMode,
  ) => void
  onToggleLeftHanded: (checked: boolean) => void
  onClose: () => void
}

interface ChordDetailDialogInnerProps {
  theory: ChordTheoryInfo
  pageInstrument: InstrumentId
  voicingByKey: Readonly<Record<string, number>>
  playingId: string | null
  onVoicingChange: (
    instrument: InstrumentId,
    canonicalSymbol: string,
    nextIndex: number,
  ) => void
  onPlayVoicing: (
    playId: string,
    definition: ChordDefinition,
    voicingIndex: number,
    mode: ChordPlaybackMode,
  ) => void
  onToggleLeftHanded: (checked: boolean) => void
}

function ChordDetailDialogInner({
  theory,
  pageInstrument,
  voicingByKey,
  playingId,
  onVoicingChange,
  onPlayVoicing,
  onToggleLeftHanded,
}: ChordDetailDialogInnerProps) {
  const [viewMode, setViewMode] = useState<ModalViewMode>(pageInstrument)
  const leftHandedChords = usePreferencesStore(
    (state) => state.leftHandedChords,
  )
  const leftHandedSwitchId = useId()

  // Stable React 19 ref callback cleanup guarantees audio stops on browser Back (`POP`)
  // or URL-driven modal unmount where Radix `onOpenChange(false)` does not fire (zero `useEffect`).
  const audioCleanupRef = useCallback(() => {
    return () => {
      stopChordAudio()
    }
  }, [])

  const isCompareMode = viewMode === 'compare'
  const activeInstrument: InstrumentId = isCompareMode
    ? pageInstrument
    : viewMode
  const activeInstrumentMeta = getInstrumentMetadata(activeInstrument)

  const resolvedSingle = isCompareMode
    ? null
    : resolveChordDiagram(theory.displaySymbol, activeInstrument)
  const activeDefinition = resolvedSingle?.definition ?? null
  const voicingCount = activeDefinition?.voicings.length ?? 0
  const activeStorageKey = getVoicingStorageKey(
    activeInstrument,
    theory.canonicalSymbol,
  )
  const rawActiveIndex = voicingByKey[activeStorageKey] ?? 0
  const safeActiveIndex =
    voicingCount > 0
      ? ((rawActiveIndex % voicingCount) + voicingCount) % voicingCount
      : 0

  const headerStrumPlayId = `modal:${activeInstrument}:${theory.canonicalSymbol}:${safeActiveIndex}:strum`
  const headerArpeggioPlayId = `modal:${activeInstrument}:${theory.canonicalSymbol}:${safeActiveIndex}:arpeggio`
  const isHeaderStrumPlaying = playingId === headerStrumPlayId
  const isHeaderArpeggioPlaying = playingId === headerArpeggioPlayId

  const guitarMeta = getInstrumentMetadata('guitar')
  const showLeftHandedToggle =
    guitarMeta.supportsLeftHanded &&
    (viewMode === 'guitar' || viewMode === 'compare')

  const handleViewModeChange = (nextMode: ModalViewMode) => {
    if (nextMode === viewMode) return
    stopChordAudio()
    setViewMode(nextMode)
  }

  return (
    <div
      ref={audioCleanupRef}
      data-slot="chord-detail-dialog-inner"
      className="flex max-h-[90dvh] flex-col overflow-hidden"
    >
      {/* Sticky header (always visible above scrollable voicing grid) */}
      <div className="flex shrink-0 flex-col gap-3.5 border-b border-border/80 bg-popover px-6 py-6">
        <div className="flex flex-wrap items-start justify-between gap-3 pr-9">
          <DialogHeader className="gap-1 pr-0">
            <div className="flex flex-wrap items-baseline gap-2">
              <DialogTitle className="font-mono text-2xl font-bold tracking-tight">
                {theory.displaySymbol}
              </DialogTitle>
              {theory.isEnharmonicAlias && (
                <span
                  data-slot="chord-detail-equivalent-pill"
                  className="rounded-full border border-border/80 bg-muted/65 px-2.5 py-0.5 font-mono text-xs font-medium text-muted-foreground"
                >
                  {CHORD_LIBRARY_COPY.equivalentPill(theory.canonicalSymbol)}
                </span>
              )}
            </div>
            <DialogDescription className="text-sm">
              {theory.spanishFullName}
            </DialogDescription>
          </DialogHeader>

          {/* Header audio controls (hidden in Comparar to avoid ambiguous instrument source) */}
          {!isCompareMode && activeDefinition !== null && voicingCount > 0 && (
            <div
              data-slot="chord-detail-header-audio"
              className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center"
            >
              <Button
                type="button"
                size="sm"
                variant={isHeaderStrumPlaying ? 'default' : 'outline'}
                aria-pressed={isHeaderStrumPlaying}
                onClick={() =>
                  onPlayVoicing(
                    headerStrumPlayId,
                    activeDefinition,
                    safeActiveIndex,
                    'strum',
                  )
                }
                className="rounded-full"
              >
                {isHeaderStrumPlaying ? (
                  <Square aria-hidden="true" className="size-3 fill-current" />
                ) : (
                  <Volume2 aria-hidden="true" className="size-3.5" />
                )}
                <span>
                  {isHeaderStrumPlaying
                    ? CHORD_LIBRARY_COPY.stopAction
                    : CHORD_LIBRARY_COPY.playAction}
                </span>
              </Button>

              <Button
                type="button"
                size="sm"
                variant={isHeaderArpeggioPlaying ? 'default' : 'outline'}
                aria-pressed={isHeaderArpeggioPlaying}
                onClick={() =>
                  onPlayVoicing(
                    headerArpeggioPlayId,
                    activeDefinition,
                    safeActiveIndex,
                    'arpeggio',
                  )
                }
                className="rounded-full"
              >
                {isHeaderArpeggioPlaying ? (
                  <Square aria-hidden="true" className="size-3 fill-current" />
                ) : (
                  <ListMusic aria-hidden="true" className="size-3.5" />
                )}
                <span>
                  {isHeaderArpeggioPlaying
                    ? CHORD_LIBRARY_COPY.stopAction
                    : CHORD_LIBRARY_COPY.arpeggioAction}
                </span>
              </Button>
            </div>
          )}
        </div>

        {/* Local view switcher (`Guitarra` | `Piano` | `Comparar`) + contextual `Modo zurdo` */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div
            role="group"
            aria-label={CHORD_LIBRARY_COPY.modalViewGroupLabel}
            data-slot="chord-detail-view-switcher"
            className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-border/80 bg-muted/65 p-1"
          >
            {INSTRUMENT_LIST.map((instrumentMeta) => {
              const isSelected = viewMode === instrumentMeta.id
              return (
                <button
                  key={instrumentMeta.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleViewModeChange(instrumentMeta.id)}
                  className={cn(
                    'inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium whitespace-nowrap select-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none',
                    isSelected
                      ? 'border-primary/40 bg-background text-foreground shadow-2xs'
                      : 'border-transparent text-muted-foreground hover:text-foreground',
                  )}
                >
                  <InstrumentIcon
                    instrument={instrumentMeta.id}
                    className={cn(
                      'size-3.5',
                      isSelected ? 'text-primary' : 'text-muted-foreground',
                    )}
                  />
                  <span>{instrumentMeta.label}</span>
                </button>
              )
            })}

            <button
              type="button"
              aria-pressed={isCompareMode}
              onClick={() => handleViewModeChange('compare')}
              className={cn(
                'inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium whitespace-nowrap select-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none',
                isCompareMode
                  ? 'border-primary/40 bg-background text-foreground shadow-2xs'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              <ArrowLeftRight
                aria-hidden="true"
                className={cn(
                  'size-3.5',
                  isCompareMode ? 'text-primary' : 'text-muted-foreground',
                )}
              />
              <span>{CHORD_LIBRARY_COPY.compareTabLabel}</span>
            </button>
          </div>

          {showLeftHandedToggle && (
            <div
              data-slot="chord-detail-left-handed-toggle"
              className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-muted/40 px-3 py-1.5"
            >
              <Hand
                aria-hidden="true"
                className="size-3.5 shrink-0 text-muted-foreground"
              />
              <label
                htmlFor={leftHandedSwitchId}
                className="cursor-pointer text-xs font-medium text-foreground select-none"
              >
                {CHORD_LIBRARY_COPY.leftHandedLabel}
              </label>
              <Switch
                id={leftHandedSwitchId}
                size="sm"
                checked={leftHandedChords}
                onCheckedChange={onToggleLeftHanded}
              />
            </div>
          )}
        </div>
      </div>

      {/* Scrollable dialog body */}
      <div className="studio-scroll flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
        <ChordTheoryStrip theory={theory} />

        {isCompareMode ? (
          <ChordInstrumentComparison
            displaySymbol={theory.displaySymbol}
            canonicalSymbol={theory.canonicalSymbol}
            leftHandedChords={leftHandedChords}
            voicingByKey={voicingByKey}
            playingId={playingId}
            onVoicingChange={onVoicingChange}
            onPlayVoicing={onPlayVoicing}
          />
        ) : activeDefinition !== null && voicingCount > 0 ? (
          <section
            aria-label={`${activeInstrumentMeta.voicingUnitLabel.plural} de ${theory.displaySymbol}`}
            className="flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  {CHORD_LIBRARY_COPY.voicingCountBadge(
                    voicingCount,
                    activeInstrumentMeta.voicingUnitLabel.singular,
                    activeInstrumentMeta.voicingUnitLabel.plural,
                  )}
                </span>
                {resolvedSingle?.isBaseFallback && (
                  <span className="rounded-md bg-muted/70 px-2 py-0.5 text-[11px] text-muted-foreground">
                    {CHORD_DIAGRAM_COPY.baseVoicingNote}
                  </span>
                )}
              </div>

              {activeInstrumentMeta.supportsLeftHanded && leftHandedChords && (
                <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
                  {CHORD_LIBRARY_COPY.leftHandedModalBadge}
                </span>
              )}
            </div>

            <div
              data-slot="chord-detail-voicings-grid"
              className={cn(
                'grid gap-3',
                activeInstrumentMeta.diagramAspect === 'landscape'
                  ? 'grid-cols-1 sm:grid-cols-2'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
              )}
            >
              {activeDefinition.voicings.map((voicing, index) => {
                const isActive = index === safeActiveIndex
                const tileStrumPlayId = `modal:${activeInstrument}:${theory.canonicalSymbol}:${index}:strum`
                const tileArpeggioPlayId = `modal:${activeInstrument}:${theory.canonicalSymbol}:${index}:arpeggio`
                const isTileStrumPlaying = playingId === tileStrumPlayId
                const isTileArpeggioPlaying = playingId === tileArpeggioPlayId

                return (
                  <article
                    key={`${activeInstrument}-${voicing.label}-${index}`}
                    data-slot="chord-detail-voicing-tile"
                    data-active={isActive ? 'true' : 'false'}
                    className={cn(
                      'flex flex-col justify-between gap-3 rounded-2xl border p-3.5 transition-colors motion-reduce:transition-none',
                      isActive
                        ? 'border-primary/65 bg-primary/5 ring-1 ring-primary/35'
                        : 'border-border/80 bg-background/80',
                    )}
                  >
                    {/* Tile header: ordinal badge + voicing label + sibling selection button */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
                          {CHORD_LIBRARY_COPY.voicingOrdinal(
                            index,
                            voicingCount,
                          )}
                        </span>
                        <h3 className="text-sm font-semibold text-foreground">
                          {voicing.label}
                        </h3>
                      </div>

                      <button
                        type="button"
                        data-slot="voicing-select-button"
                        aria-pressed={isActive}
                        aria-label={CHORD_LIBRARY_COPY.voicingSelectAriaLabel(
                          theory.displaySymbol,
                          voicing.label,
                        )}
                        onClick={() =>
                          onVoicingChange(
                            activeInstrument,
                            theory.canonicalSymbol,
                            index,
                          )
                        }
                        className={cn(
                          'inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none',
                          isActive
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground',
                        )}
                      >
                        {isActive && (
                          <Check aria-hidden="true" className="size-3" />
                        )}
                        <span>
                          {isActive
                            ? CHORD_LIBRARY_COPY.voicingActiveLabel
                            : CHORD_LIBRARY_COPY.voicingSelectAction}
                        </span>
                      </button>
                    </div>

                    {/* Non-interactive diagram stage (zero nested buttons) */}
                    <div className="flex flex-1 items-center justify-center rounded-xl border border-border/55 bg-muted/20 px-2 py-3">
                      {activeDefinition.instrument === 'guitar' ? (
                        <GuitarChordDiagram
                          displaySymbol={theory.displaySymbol}
                          canonicalSymbol={activeDefinition.symbol}
                          voicing={activeDefinition.voicings[index]}
                          capo={0}
                          isBaseFallback={resolvedSingle?.isBaseFallback}
                          leftHanded={leftHandedChords}
                          className="mx-auto h-auto w-full max-w-[132px]"
                        />
                      ) : (
                        <PianoChordDiagram
                          displaySymbol={theory.displaySymbol}
                          voicing={activeDefinition.voicings[index]}
                          className="max-w-[290px]"
                        />
                      )}
                    </div>

                    {/* Sibling audio controls (selecting the tile as active on playback) */}
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        aria-pressed={isTileStrumPlaying}
                        aria-label={
                          isTileStrumPlaying
                            ? CHORD_LIBRARY_COPY.voicingStopAriaLabel(
                                theory.displaySymbol,
                                voicing.label,
                              )
                            : CHORD_LIBRARY_COPY.voicingPlayAriaLabel(
                                theory.displaySymbol,
                                voicing.label,
                              )
                        }
                        onClick={() => {
                          onVoicingChange(
                            activeInstrument,
                            theory.canonicalSymbol,
                            index,
                          )
                          onPlayVoicing(
                            tileStrumPlayId,
                            activeDefinition,
                            index,
                            'strum',
                          )
                        }}
                        className={cn(
                          'inline-flex h-8 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none',
                          isTileStrumPlaying
                            ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                            : 'border-border bg-background text-foreground hover:border-primary/40 hover:bg-accent/50',
                        )}
                      >
                        {isTileStrumPlaying ? (
                          <Square
                            aria-hidden="true"
                            className="size-3 shrink-0 fill-current"
                          />
                        ) : (
                          <Volume2
                            aria-hidden="true"
                            className="size-3.5 shrink-0"
                          />
                        )}
                        <span>
                          {isTileStrumPlaying
                            ? CHORD_LIBRARY_COPY.stopAction
                            : CHORD_LIBRARY_COPY.playAction}
                        </span>
                      </button>

                      <button
                        type="button"
                        aria-pressed={isTileArpeggioPlaying}
                        aria-label={
                          isTileArpeggioPlaying
                            ? CHORD_LIBRARY_COPY.voicingStopAriaLabel(
                                theory.displaySymbol,
                                voicing.label,
                              )
                            : CHORD_LIBRARY_COPY.voicingArpeggioAriaLabel(
                                theory.displaySymbol,
                                voicing.label,
                              )
                        }
                        onClick={() => {
                          onVoicingChange(
                            activeInstrument,
                            theory.canonicalSymbol,
                            index,
                          )
                          onPlayVoicing(
                            tileArpeggioPlayId,
                            activeDefinition,
                            index,
                            'arpeggio',
                          )
                        }}
                        className={cn(
                          'inline-flex h-8 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none',
                          isTileArpeggioPlaying
                            ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                            : 'border-border bg-background text-foreground hover:border-primary/40 hover:bg-accent/50',
                        )}
                      >
                        {isTileArpeggioPlaying ? (
                          <Square
                            aria-hidden="true"
                            className="size-3 shrink-0 fill-current"
                          />
                        ) : (
                          <ListMusic
                            aria-hidden="true"
                            className="size-3.5 shrink-0"
                          />
                        )}
                        <span>
                          {isTileArpeggioPlaying
                            ? CHORD_LIBRARY_COPY.stopAction
                            : CHORD_LIBRARY_COPY.arpeggioAction}
                        </span>
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        ) : (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {CHORD_LIBRARY_COPY.comparisonUnavailable}
          </p>
        )}
      </div>
    </div>
  )
}

/**
 * URL-synced expanded chord inspection modal (`Spec 009 FR-7`):
 * - Opens cleanly when `?chord=` resolves to a valid chord (silently stays closed for invalid symbols).
 * - Sticky header + scrollable body; keyed inner state resets local tab cleanly without `useEffect`.
 * - Restores focus cleanly to `<main id="main-content">` when closing an external deep-link.
 */
export function ChordDetailDialog({
  inspectedChordParam,
  pageInstrument,
  openedInSession,
  voicingByKey,
  playingId,
  onVoicingChange,
  onPlayVoicing,
  onToggleLeftHanded,
  onClose,
}: ChordDetailDialogProps) {
  const theory = inspectedChordParam
    ? getChordTheoryInfo(inspectedChordParam)
    : null
  const isOpen = theory !== null

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      stopChordAudio()
      onClose()
    }
  }

  const handleCloseAutoFocus = (event: Event) => {
    if (openedInSession) return
    const mainElement = document.getElementById('main-content')
    if (mainElement instanceof HTMLElement) {
      event.preventDefault()
      mainElement.focus({ preventScroll: true })
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent
        className="flex max-h-[90dvh] max-w-3xl flex-col gap-0 overflow-hidden p-0 lg:max-w-4xl"
        onCloseAutoFocus={handleCloseAutoFocus}
      >
        {theory !== null && (
          <ChordDetailDialogInner
            key={`${pageInstrument}:${theory.displaySymbol}`}
            theory={theory}
            pageInstrument={pageInstrument}
            voicingByKey={voicingByKey}
            playingId={playingId}
            onVoicingChange={onVoicingChange}
            onPlayVoicing={onPlayVoicing}
            onToggleLeftHanded={onToggleLeftHanded}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
