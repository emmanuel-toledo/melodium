import { Badge } from '@/shared/components/shadcn/ui/badge'
import type { ReaderFontScale } from '@/shared/constants/preferences'
import { cn } from '@/shared/utils/cn'
import {
  PREVIEW_PLAYBACK_CHORD_VOICINGS,
  PREVIEW_PLAYBACK_SNIPPET,
  SETTINGS_COPY,
} from '../utils/settingsConstants'

export interface PlaybackSettingsPreviewProps {
  fontScale: ReaderFontScale
  showChords: boolean
  showChordDiagrams: boolean
  leftHanded: boolean
  highlightEnabled: boolean
}

const FONT_SCALE_CLASSES: Record<ReaderFontScale, string> = {
  sm: 'text-[0.875rem] leading-[1.6]',
  md: 'text-[1rem] leading-[1.65]',
  lg: 'text-[1.1875rem] leading-[1.65]',
  xl: 'text-[1.375rem] leading-[1.7]',
}

const MINI_VIEWBOX_WIDTH = 56
const MINI_VIEWBOX_HEIGHT = 54
const MINI_GRID_LEFT = 8
const MINI_GRID_RIGHT = 48
const MINI_GRID_TOP = 10
const MINI_GRID_BOTTOM = 46
const MINI_STRING_COUNT = 6
const MINI_FRET_ROWS = 4
const MINI_STRING_SPACING =
  (MINI_GRID_RIGHT - MINI_GRID_LEFT) / (MINI_STRING_COUNT - 1)
const MINI_ROW_HEIGHT = (MINI_GRID_BOTTOM - MINI_GRID_TOP) / MINI_FRET_ROWS

function getMiniStringX(stringIndex: number, leftHanded: boolean): number {
  const visualIndex = leftHanded
    ? MINI_STRING_COUNT - 1 - stringIndex
    : stringIndex
  return MINI_GRID_LEFT + visualIndex * MINI_STRING_SPACING
}

function MiniChordDiagram({
  symbol,
  frets,
  leftHanded,
}: {
  symbol: string
  frets: readonly number[]
  leftHanded: boolean
}) {
  return (
    <div className="flex flex-col items-center gap-0.5 rounded-lg border border-border/70 bg-background/80 px-1.5 py-1">
      <span className="font-mono text-[10px] font-bold leading-none text-foreground">
        {symbol}
      </span>
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${MINI_VIEWBOX_WIDTH} ${MINI_VIEWBOX_HEIGHT}`}
        width={48}
        height={46}
        className="block select-none overflow-visible"
      >
        {frets.map((fret, stringIndex) => {
          const x = getMiniStringX(stringIndex, leftHanded)
          if (fret === 0) {
            return (
              <circle
                key={`o-${stringIndex}`}
                cx={x}
                cy={4.5}
                r={1.9}
                fill="none"
                strokeWidth={1.1}
                className="stroke-foreground/75"
              />
            )
          }
          if (fret < 0) {
            return (
              <path
                key={`x-${stringIndex}`}
                d={`M ${x - 1.8} 2.7 L ${x + 1.8} 6.3 M ${x + 1.8} 2.7 L ${x - 1.8} 6.3`}
                fill="none"
                strokeWidth={1.15}
                strokeLinecap="round"
                className="stroke-muted-foreground"
              />
            )
          }
          return null
        })}

        {Array.from({ length: MINI_FRET_ROWS + 1 }, (_, rowIndex) => {
          const y = MINI_GRID_TOP + rowIndex * MINI_ROW_HEIGHT
          return (
            <line
              key={`f-${rowIndex}`}
              x1={MINI_GRID_LEFT}
              y1={y}
              x2={MINI_GRID_RIGHT}
              y2={y}
              strokeWidth={rowIndex === 0 ? 1.8 : 0.75}
              className={
                rowIndex === 0
                  ? 'stroke-foreground/80'
                  : 'stroke-foreground/25'
              }
            />
          )
        })}

        {Array.from({ length: MINI_STRING_COUNT }, (_, stringIndex) => {
          const x = getMiniStringX(stringIndex, leftHanded)
          return (
            <line
              key={`s-${stringIndex}`}
              x1={x}
              y1={MINI_GRID_TOP}
              x2={x}
              y2={MINI_GRID_BOTTOM}
              strokeWidth={0.85}
              className="stroke-foreground/35"
            />
          )
        })}

        {frets.map((fret, stringIndex) => {
          if (fret <= 0 || fret > MINI_FRET_ROWS) return null
          const cx = getMiniStringX(stringIndex, leftHanded)
          const cy = MINI_GRID_TOP + (fret - 0.5) * MINI_ROW_HEIGHT
          return (
            <circle
              key={`d-${stringIndex}`}
              cx={cx}
              cy={cy}
              r={2.9}
              className="fill-primary"
            />
          )
        })}
      </svg>
    </div>
  )
}

/**
 * Self-contained live mini preview scoped strictly to the Playback Viewer
 * subsection in `/settings` (Spec 010 FR-9):
 * - Zero imports from `features/chord-sheets` (`react-architecture`).
 * - Reacts instantaneously to `showChords`, `showChordDiagrams`, `leftHanded`,
 *   `highlightEnabled`, `fontScale`, `theme`, and `accentColor` without altering
 *   `SettingsMusicalPreview`.
 */
export function PlaybackSettingsPreview({
  fontScale,
  showChords,
  showChordDiagrams,
  leftHanded,
  highlightEnabled,
}: PlaybackSettingsPreviewProps) {
  return (
    <div
      data-slot="settings-playback-preview"
      data-show-chords={showChords ? 'true' : 'false'}
      data-show-diagrams={showChordDiagrams ? 'true' : 'false'}
      data-left-handed={leftHanded ? 'true' : 'false'}
      data-highlight-enabled={highlightEnabled ? 'true' : 'false'}
      className="flex h-full flex-col justify-between gap-3.5 rounded-2xl border border-border/80 bg-background/80 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted-foreground">
          {SETTINGS_COPY.playbackPreviewTitle}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="secondary" className="text-[11px] font-medium">
            {showChords
              ? SETTINGS_COPY.playbackPreviewChordsVisibleBadge
              : SETTINGS_COPY.playbackPreviewChordsHiddenBadge}
          </Badge>
          {showChordDiagrams && (
            <Badge
              variant="secondary"
              data-slot="settings-playback-preview-diagrams-badge"
              className="text-[11px] font-medium"
            >
              {SETTINGS_COPY.playbackPreviewDiagramsOnBadge}
            </Badge>
          )}
          <Badge variant="outline" className="text-[11px] font-medium">
            {highlightEnabled
              ? SETTINGS_COPY.playbackPreviewHighlightOnBadge
              : SETTINGS_COPY.playbackPreviewHighlightOffBadge}
          </Badge>
        </div>
      </div>

      <div
        data-slot="settings-playback-preview-stage"
        data-font-scale={fontScale}
        className="flex min-w-0 items-stretch gap-3 rounded-xl border border-border/70 bg-card/90 p-3.5"
      >
        {showChordDiagrams && (
          <div
            aria-hidden="true"
            data-slot="settings-playback-preview-diagrams"
            className="flex shrink-0 flex-col justify-center gap-1.5 border-r border-border/70 pr-2.5"
          >
            {PREVIEW_PLAYBACK_CHORD_VOICINGS.map((chord) => (
              <MiniChordDiagram
                key={chord.symbol}
                symbol={chord.symbol}
                frets={chord.frets}
                leftHanded={leftHanded}
              />
            ))}
          </div>
        )}

        <div
          className={cn(
            'studio-scroll min-w-0 flex-1 overflow-x-auto font-mono',
            FONT_SCALE_CLASSES[fontScale],
          )}
        >
          <div className="w-max min-w-full">
            <div className="mb-[0.65em] pl-3">
              <span className="inline-flex items-center rounded-md border-l-2 border-l-primary bg-primary/14 px-[0.55em] py-[0.15em] text-[0.82em] font-semibold text-primary dark:bg-primary/22">
                {PREVIEW_PLAYBACK_SNIPPET.section}
              </span>
            </div>

            <div className="flex flex-col gap-[0.55em]">
              {PREVIEW_PLAYBACK_SNIPPET.blocks.map((block, index) => {
                const isActive = highlightEnabled && index === 0
                const isDimmed = highlightEnabled && index > 0

                return (
                  <div
                    key={block.id}
                    data-slot="playback-block"
                    data-playback-active={isActive ? 'true' : undefined}
                    data-playback-dimmed={isDimmed ? 'true' : undefined}
                    className={cn(
                      'rounded-r-lg border-l-[3px] py-1.5 pr-3 pl-2.5 transition-[background-color,border-color,opacity] duration-150 motion-reduce:transition-none',
                      isActive
                        ? 'border-l-primary bg-primary/10 opacity-100 dark:bg-primary/16'
                        : isDimmed
                          ? 'border-l-transparent opacity-55'
                          : 'border-l-transparent opacity-100',
                    )}
                  >
                    {showChords && (
                      <div
                        data-slot="settings-playback-preview-chords"
                        className="mb-[0.2em] flex flex-nowrap items-center gap-[0.65em]"
                      >
                        {block.chords.map((chord) => (
                          <span
                            key={chord}
                            className={cn(
                              'inline-flex items-center rounded-md px-[0.45em] py-[0.05em] text-[0.88em] font-bold text-primary',
                              isActive
                                ? 'border border-primary/35 bg-background/95 dark:bg-background'
                                : 'bg-primary/14 dark:bg-primary/22',
                            )}
                          >
                            {chord}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="whitespace-pre text-foreground">
                      {block.lyric}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
