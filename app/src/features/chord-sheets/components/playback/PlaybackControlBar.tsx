import {
  Eye,
  EyeOff,
  Minus,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Plus,
  RotateCcw,
} from 'lucide-react'
import { Badge } from '@/shared/components/shadcn/ui/badge'
import { Slider } from '@/shared/components/shadcn/ui/slider'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/shared/components/shadcn/ui/tooltip'
import {
  formatPlaybackSpeed,
  PLAYBACK_SCROLL_SPEED_MAX,
  PLAYBACK_SCROLL_SPEED_MIN,
  PLAYBACK_SCROLL_SPEED_STEP,
} from '@/shared/constants/preferences'
import { cn } from '@/shared/utils/cn'
import type {
  ChordSheetReaderFontScale,
  InstrumentId,
} from '../../types/chordSheet.type'
import {
  CHORD_SHEET_COPY,
  CHORD_SHEET_LIMITS,
} from '../../utils/chordSheetConstants'
import { formatSemitoneOffset } from '../../utils/chordSheetContent'
import { ReaderFontScaleControls } from '../chords/ReaderFontScaleControls'
import { ReadingInstrumentSwitcher } from '../chords/ReadingInstrumentSwitcher'

export interface PlaybackControlBarProps {
  isPlaying: boolean
  isAtEnd: boolean
  transportDisabled: boolean
  speed: number
  hasChords: boolean
  usedChordsCount: number
  showChords: boolean
  isDiagramsOpen: boolean
  isDesktop: boolean
  chordsPanelId: string
  originalInstrument: InstrumentId
  viewInstrument: InstrumentId
  transposeSemitones: number
  fontScale: ChordSheetReaderFontScale
  onTogglePlay: () => void
  onScrollToTop: () => void
  onSpeedChange: (speed: number) => void
  onViewInstrumentChange: (nextInstrument: InstrumentId) => void
  onTransposeChange: (nextSemitones: number) => void
  onToggleChords: () => void
  onToggleDiagrams: () => void
  onDecreaseFontScale: () => void
  onIncreaseFontScale: () => void
  onResetFontScale: () => void
  onAnnounce: (message: string) => void
}

/**
 * Bottom stage control dock in the 3-part flex column shell (`Spec 010 v1.3.0
 * FR-2`, `FR-3`, `FR-5`, `FR-6`, `FR-8`, `EC-16`):
 * - Uses semantic `<div role="region">` with `role="group"` clusters (never
 *   `role="toolbar"` roving arrows) so Radix `<Slider>` owns Arrow/Home/End
 *   cleanly and native `disabled` buttons work naturally in Tab order.
 * - Sits below the stage body so desktop horizontal scrollbars remain 100%
 *   unobstructed and `320px` mobile lyrics are never covered.
 */
export function PlaybackControlBar({
  isPlaying,
  isAtEnd,
  transportDisabled,
  speed,
  hasChords,
  usedChordsCount,
  showChords,
  isDiagramsOpen,
  isDesktop,
  chordsPanelId,
  originalInstrument,
  viewInstrument,
  transposeSemitones,
  fontScale,
  onTogglePlay,
  onScrollToTop,
  onSpeedChange,
  onViewInstrumentChange,
  onTransposeChange,
  onToggleChords,
  onToggleDiagrams,
  onDecreaseFontScale,
  onIncreaseFontScale,
  onResetFontScale,
  onAnnounce,
}: PlaybackControlBarProps) {
  const playLabel = isPlaying
    ? CHORD_SHEET_COPY.playbackPauseLabel
    : isAtEnd
      ? CHORD_SHEET_COPY.playbackRestartLabel
      : CHORD_SHEET_COPY.playbackPlayLabel

  const playTooltip = isPlaying
    ? CHORD_SHEET_COPY.playbackPauseTooltip
    : isAtEnd
      ? CHORD_SHEET_COPY.playbackRestartTooltip
      : CHORD_SHEET_COPY.playbackPlayTooltip

  const canStepDown =
    hasChords && transposeSemitones > CHORD_SHEET_LIMITS.transposeMin
  const canStepUp =
    hasChords && transposeSemitones < CHORD_SHEET_LIMITS.transposeMax
  const isTransposed = hasChords && transposeSemitones !== 0
  const formattedOffset = `${formatSemitoneOffset(hasChords ? transposeSemitones : 0)} st`

  return (
    <div
      role="region"
      aria-label={CHORD_SHEET_COPY.playbackControlsRegionAriaLabel}
      data-slot="playback-control-bar"
      className="z-20 shrink-0 border-t border-border/80 bg-card/90 px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] backdrop-blur-md sm:px-5"
    >
      <TooltipProvider delayDuration={300}>
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between xl:gap-4">
          {/* Row 1 on <xl / Left + Center on xl+: Transport + Speed slider */}
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:flex-nowrap sm:gap-3.5">
            {/* Transport cluster */}
            <div
              role="group"
              aria-label={CHORD_SHEET_COPY.playbackTransportGroupAriaLabel}
              className="flex shrink-0 items-center gap-1.5"
            >
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    data-slot="playback-play-toggle"
                    disabled={transportDisabled}
                    onClick={onTogglePlay}
                    className="inline-flex min-h-11 min-w-24 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-primary px-3.5 text-sm font-semibold text-primary-foreground shadow-xs transition-[background-color,transform] duration-150 hover:bg-primary/90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:pointer-events-none disabled:opacity-45 sm:min-w-28 sm:gap-2 sm:px-4 motion-reduce:transition-none motion-reduce:active:scale-100"
                  >
                    {isPlaying ? (
                      <Pause aria-hidden="true" className="size-4 shrink-0" />
                    ) : isAtEnd ? (
                      <RotateCcw
                        aria-hidden="true"
                        className="size-4 shrink-0"
                      />
                    ) : (
                      <Play aria-hidden="true" className="size-4 shrink-0" />
                    )}
                    <span>{playLabel}</span>
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top">{playTooltip}</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    data-slot="playback-scroll-top"
                    disabled={transportDisabled}
                    aria-label={CHORD_SHEET_COPY.playbackScrollToTopLabel}
                    onClick={onScrollToTop}
                    className="inline-flex min-h-10 min-w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-background/85 text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45 motion-reduce:transition-none"
                  >
                    <RotateCcw aria-hidden="true" className="size-4 shrink-0" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top">
                  {CHORD_SHEET_COPY.playbackScrollToTopLabel}
                </TooltipContent>
              </Tooltip>
            </div>

            {/* Progressive speed slider cluster */}
            <div
              role="group"
              aria-label={CHORD_SHEET_COPY.playbackSpeedGroupAriaLabel}
              className="flex min-w-[8rem] flex-1 items-center gap-2 xl:max-w-sm"
            >
              <span
                aria-hidden="true"
                className="hidden shrink-0 text-[11px] font-medium text-muted-foreground sm:inline"
              >
                {CHORD_SHEET_COPY.playbackSpeedSlowCue}
              </span>
              <Slider
                min={PLAYBACK_SCROLL_SPEED_MIN}
                max={PLAYBACK_SCROLL_SPEED_MAX}
                step={PLAYBACK_SCROLL_SPEED_STEP}
                value={[speed]}
                aria-label={CHORD_SHEET_COPY.playbackSpeedLabel}
                aria-valuetext={CHORD_SHEET_COPY.playbackSpeedValueText(speed)}
                onValueChange={([next]) => {
                  if (typeof next !== 'number') return
                  onSpeedChange(next)
                }}
                className="flex-1"
              />
              <span
                aria-hidden="true"
                className="hidden shrink-0 text-[11px] font-medium text-muted-foreground sm:inline"
              >
                {CHORD_SHEET_COPY.playbackSpeedFastCue}
              </span>
              <span
                data-slot="playback-speed-readout"
                aria-hidden="true"
                className="inline-flex min-w-9 shrink-0 items-center justify-center rounded-full border border-border/80 bg-background/90 px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-foreground"
              >
                {formatPlaybackSpeed(speed)}
              </span>
            </div>
          </div>

          {/* Row 2 on <xl / Right on xl+: Viewing Instrument + Live Transposition + Chords + Diagrams + Font Scale */}
          <div className="flex min-w-0 shrink-0 flex-wrap items-center justify-between gap-1.5 sm:justify-end sm:gap-2">
            {/* Session-only viewing-instrument switcher (Spec 010 v1.4.2 FR-2):
                group tooltip only when disabled so enabled per-button tooltips are never nested. */}
            {hasChords ? (
              <ReadingInstrumentSwitcher
                size="stage"
                originalInstrument={originalInstrument}
                value={viewInstrument}
                onChange={onViewInstrumentChange}
              />
            ) : (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex shrink-0">
                    <ReadingInstrumentSwitcher
                      size="stage"
                      originalInstrument={originalInstrument}
                      value={viewInstrument}
                      disabled
                      onChange={onViewInstrumentChange}
                    />
                  </span>
                </TooltipTrigger>
                <TooltipContent side="top">
                  {CHORD_SHEET_COPY.playbackNoChordsHint}
                </TooltipContent>
              </Tooltip>
            )}

            {/* Session-only live transposition stepper */}
            <div
              role="group"
              aria-label={CHORD_SHEET_COPY.playbackTransposeGroupAriaLabel}
              data-slot="playback-transpose-group"
              className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-border bg-background/90 p-0.5"
            >
              <button
                type="button"
                data-slot="playback-transpose-down"
                disabled={!canStepDown}
                aria-label={CHORD_SHEET_COPY.transposeDownLabel}
                onClick={() => onTransposeChange(transposeSemitones - 1)}
                className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 sm:min-h-9 sm:min-w-9 pointer-coarse:min-h-10 pointer-coarse:min-w-10 motion-reduce:transition-none"
              >
                <Minus aria-hidden="true" className="size-3.5 shrink-0" />
              </button>

              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex">
                    <button
                      type="button"
                      data-slot="playback-transpose-offset"
                      disabled={!isTransposed}
                      aria-label={CHORD_SHEET_COPY.playbackTransposeResetAriaLabel}
                      onClick={() => onTransposeChange(0)}
                      className={cn(
                        'inline-flex min-h-10 min-w-11 items-center justify-center rounded-full px-1.5 font-mono text-xs font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none sm:min-h-9 pointer-coarse:min-h-10 motion-reduce:transition-none',
                        isTransposed
                          ? 'cursor-pointer font-semibold text-primary hover:bg-muted'
                          : 'text-muted-foreground',
                      )}
                    >
                      {formattedOffset}
                    </button>
                  </span>
                </TooltipTrigger>
                {!hasChords ? (
                  <TooltipContent side="top">
                    {CHORD_SHEET_COPY.transposeNoChordsHint}
                  </TooltipContent>
                ) : isTransposed ? (
                  <TooltipContent side="top">
                    {CHORD_SHEET_COPY.playbackTransposeResetAriaLabel}
                  </TooltipContent>
                ) : null}
              </Tooltip>

              <button
                type="button"
                data-slot="playback-transpose-up"
                disabled={!canStepUp}
                aria-label={CHORD_SHEET_COPY.transposeUpLabel}
                onClick={() => onTransposeChange(transposeSemitones + 1)}
                className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 sm:min-h-9 sm:min-w-9 pointer-coarse:min-h-10 pointer-coarse:min-w-10 motion-reduce:transition-none"
              >
                <Plus aria-hidden="true" className="size-3.5 shrink-0" />
              </button>
            </div>

            {/* Display toggles cluster: Chords + Diagrams */}
            <div
              role="group"
              aria-label={CHORD_SHEET_COPY.playbackDisplayGroupAriaLabel}
              className="flex shrink-0 items-center gap-1.5"
            >
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex">
                    <button
                      type="button"
                      data-slot="playback-chords-toggle"
                      aria-label={CHORD_SHEET_COPY.playbackChordsToggleAriaLabel}
                      aria-pressed={showChords}
                      disabled={!hasChords}
                      onClick={onToggleChords}
                      className={cn(
                        'inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45 sm:px-3 motion-reduce:transition-none',
                        showChords && hasChords
                          ? 'border-primary/40 bg-accent/85 text-accent-foreground hover:bg-accent'
                          : 'border-border bg-background/85 text-muted-foreground hover:bg-muted hover:text-foreground',
                      )}
                    >
                      {showChords ? (
                        <Eye
                          aria-hidden="true"
                          className="size-4 shrink-0 text-primary"
                        />
                      ) : (
                        <EyeOff aria-hidden="true" className="size-4 shrink-0" />
                      )}
                      <span>{CHORD_SHEET_COPY.playbackChordsLabel}</span>
                    </button>
                  </span>
                </TooltipTrigger>
                {!hasChords && (
                  <TooltipContent side="top">
                    {CHORD_SHEET_COPY.playbackNoChordsHint}
                  </TooltipContent>
                )}
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex">
                    <button
                      type="button"
                      data-slot="playback-diagrams-toggle"
                      aria-label={
                        CHORD_SHEET_COPY.playbackDiagramsToggleAriaLabel
                      }
                      aria-pressed={isDiagramsOpen}
                      aria-controls={hasChords && isDesktop ? chordsPanelId : undefined}
                      disabled={!hasChords}
                      onClick={onToggleDiagrams}
                      className={cn(
                        'inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45 sm:px-3 motion-reduce:transition-none',
                        isDiagramsOpen && hasChords
                          ? 'border-primary/40 bg-accent/85 text-accent-foreground hover:bg-accent'
                          : 'border-border bg-background/85 text-muted-foreground hover:bg-muted hover:text-foreground',
                      )}
                    >
                      {isDiagramsOpen && hasChords ? (
                        <PanelLeftClose
                          aria-hidden="true"
                          className="size-4 shrink-0 text-primary"
                        />
                      ) : (
                        <PanelLeftOpen
                          aria-hidden="true"
                          className="size-4 shrink-0"
                        />
                      )}
                      <span>{CHORD_SHEET_COPY.playbackDiagramsLabel}</span>
                      {hasChords && usedChordsCount > 0 && (
                        <Badge
                          variant="secondary"
                          className="h-auto min-h-4 px-1.5 font-mono text-[10px] tabular-nums"
                        >
                          {usedChordsCount}
                        </Badge>
                      )}
                    </button>
                  </span>
                </TooltipTrigger>
                {!hasChords && (
                  <TooltipContent side="top">
                    {CHORD_SHEET_COPY.playbackNoChordsHint}
                  </TooltipContent>
                )}
              </Tooltip>
            </div>

            <ReaderFontScaleControls
              size="stage"
              fontScale={fontScale}
              onDecrease={onDecreaseFontScale}
              onIncrease={onIncreaseFontScale}
              onReset={onResetFontScale}
              onAnnounce={onAnnounce}
              groupSlot="playback-font-scale-controls"
              valueSlot="playback-font-scale-value"
            />
          </div>
        </div>
      </TooltipProvider>
    </div>
  )
}
