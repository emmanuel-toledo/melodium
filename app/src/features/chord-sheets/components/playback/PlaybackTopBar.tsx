import {
  ArrowLeft,
  ArrowRight,
  Maximize2,
  Minimize2,
  PanelBottomClose,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/shared/components/shadcn/ui/badge'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/shared/components/shadcn/ui/tooltip'
import { cn } from '@/shared/utils/cn'
import type { ChordSheetNavState } from '../../interfaces/chordSheet.interface'
import type { MusicalKey } from '../../types/chordSheet.type'
import { CHORD_SHEET_COPY } from '../../utils/chordSheetConstants'

export interface PlaybackTopBarProps {
  title: string
  exitTo: string
  exitState?: ChordSheetNavState
  originalKey: MusicalKey | null
  transposedKey: MusicalKey | null
  effectiveCapo: number
  adaptedFromCapo: number | null
  canFullscreen: boolean
  isFullscreen: boolean
  onToggleFullscreen: () => void
  onHideControls: () => void
  barRef?: (node: HTMLElement | null) => void
  hideButtonRef?: (node: HTMLButtonElement | null) => void
}

/**
 * Compact stage header bar sitting above `PlaybackCanvas` in the 3-part flex
 * column shell (`Spec 010 FR-1`, `FR-2`, `FR-6`):
 * - Exit link returning cleanly to Detail or filtered List.
 * - Single `<h1>` song title with optional transposed key / capo context badges.
 * - Feature-detected browser Fullscreen action button and `"Ocultar controles"`.
 */
export function PlaybackTopBar({
  title,
  exitTo,
  exitState,
  originalKey,
  transposedKey,
  effectiveCapo,
  adaptedFromCapo,
  canFullscreen,
  isFullscreen,
  onToggleFullscreen,
  onHideControls,
  barRef,
  hideButtonRef,
}: PlaybackTopBarProps) {
  const fullscreenLabel = isFullscreen
    ? CHORD_SHEET_COPY.playbackExitFullscreenLabel
    : CHORD_SHEET_COPY.playbackEnterFullscreenLabel
  const hasContextBadges =
    originalKey !== null || effectiveCapo > 0 || adaptedFromCapo !== null

  return (
    <header
      ref={barRef}
      data-slot="playback-top-bar"
      className="z-20 shrink-0 border-b border-border/80 bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur-md"
    >
      <TooltipProvider delayDuration={300}>
        <div className="flex min-h-13 w-full flex-wrap items-center justify-between gap-x-2 gap-y-1.5 px-3 py-1.5 sm:flex-nowrap sm:px-5">
          {/* Left cluster: Exit + song title */}
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-initial">
            <Link
              to={exitTo}
              state={exitState}
              data-slot="playback-exit-link"
              aria-label={CHORD_SHEET_COPY.playbackExitAriaLabel}
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-background/80 px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm motion-reduce:transition-none"
            >
              <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
              <span className="hidden xl:inline">{CHORD_SHEET_COPY.playbackExitLabel}</span>
            </Link>

            <span
              aria-hidden="true"
              className="hidden h-5 w-px shrink-0 bg-border/80 sm:block"
            />

            <h1 className="min-w-0 truncate font-heading text-sm font-semibold tracking-tight text-foreground sm:text-base">
              {title}
            </h1>
          </div>

          {/* Right cluster: Browser Fullscreen (when supported) + Hide Controls */}
          <div className="flex shrink-0 items-center gap-1.5 sm:order-3">
            {canFullscreen && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    data-slot="playback-fullscreen-toggle"
                    aria-label={fullscreenLabel}
                    onClick={onToggleFullscreen}
                    className="inline-flex min-h-10 min-w-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-border/80 bg-background/80 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:px-3 motion-reduce:transition-none"
                  >
                    {isFullscreen ? (
                      <Minimize2 aria-hidden="true" className="size-4 shrink-0" />
                    ) : (
                      <Maximize2 aria-hidden="true" className="size-4 shrink-0" />
                    )}
                    <span className="hidden md:inline">{fullscreenLabel}</span>
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom">{fullscreenLabel}</TooltipContent>
              </Tooltip>
            )}

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  ref={hideButtonRef}
                  type="button"
                  data-slot="playback-hide-controls"
                  aria-label={CHORD_SHEET_COPY.playbackHideControlsLabel}
                  onClick={onHideControls}
                  className="inline-flex min-h-10 min-w-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-border/80 bg-background/80 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:px-3 motion-reduce:transition-none"
                >
                  <PanelBottomClose
                    aria-hidden="true"
                    className="size-4 shrink-0"
                  />
                  <span className="hidden md:inline">
                    {CHORD_SHEET_COPY.playbackHideControlsLabel}
                  </span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                {CHORD_SHEET_COPY.playbackHideControlsLabel}
              </TooltipContent>
            </Tooltip>
          </div>

          {/* Stage context badges (single DOM instance, zero Tab-order shift):
              inline next to title on sm+; compact sub-row on mobile < 640px strictly when adaptedFromCapo !== null */}
          {hasContextBadges && (
            <div
              data-slot="playback-context-badges"
              data-mobile-visible={adaptedFromCapo !== null ? 'true' : 'false'}
              className={cn(
                'shrink-0 items-center gap-1.5 sm:order-2 sm:mr-auto sm:flex',
                adaptedFromCapo !== null
                  ? 'order-3 flex w-full flex-wrap border-t border-border/60 pt-1.5 sm:w-auto sm:flex-nowrap sm:border-t-0 sm:pt-0'
                  : 'hidden',
              )}
            >
              {originalKey !== null && (
                <Badge
                  variant="default"
                  data-slot="playback-key-badge"
                  className="h-auto gap-1 px-2 py-0.5 font-mono text-xs"
                >
                  <span>{originalKey}</span>
                  {transposedKey !== null && (
                    <>
                      <span className="sr-only"> a </span>
                      <ArrowRight aria-hidden="true" className="size-3" />
                      <span className="font-semibold">{transposedKey}</span>
                    </>
                  )}
                </Badge>
              )}

              {effectiveCapo > 0 && (
                <Badge
                  variant="outline"
                  data-slot="playback-capo-badge"
                  className="h-auto px-2 py-0.5 text-xs"
                >
                  {CHORD_SHEET_COPY.capoBarLabel(effectiveCapo)}
                </Badge>
              )}

              {adaptedFromCapo !== null && (
                <Badge
                  variant="secondary"
                  data-slot="playback-adapted-badge"
                  className="h-auto px-2 py-0.5 text-xs"
                >
                  {CHORD_SHEET_COPY.capoAdaptedShortBadge(adaptedFromCapo)}
                </Badge>
              )}
            </div>
          )}
        </div>
      </TooltipProvider>
    </header>
  )
}
