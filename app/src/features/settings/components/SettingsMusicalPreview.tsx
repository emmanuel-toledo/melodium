import { Badge } from '@/shared/components/shadcn/ui/badge'
import type { ReaderFontScale } from '@/shared/constants/preferences'
import { cn } from '@/shared/utils/cn'
import {
  PREVIEW_C_MAJOR_VOICING,
  PREVIEW_CHORD_SNIPPET,
  SETTINGS_COPY,
} from '../utils/settingsConstants'

export interface SettingsMusicalPreviewProps {
  fontScale: ReaderFontScale
  leftHanded: boolean
}

const FONT_SCALE_CLASSES: Record<ReaderFontScale, string> = {
  sm: 'text-[0.875rem] leading-[1.6]',
  md: 'text-[1rem] leading-[1.65]',
  lg: 'text-[1.1875rem] leading-[1.65]',
  xl: 'text-[1.375rem] leading-[1.7]',
}

const VIEWBOX_WIDTH = 120
const VIEWBOX_HEIGHT = 136
const GRID_LEFT = 22
const GRID_RIGHT = 98
const GRID_TOP = 28
const GRID_BOTTOM = 126
const STRING_COUNT = 6
const FRET_ROWS = 4
const STRING_SPACING = (GRID_RIGHT - GRID_LEFT) / (STRING_COUNT - 1)
const ROW_HEIGHT = (GRID_BOTTOM - GRID_TOP) / FRET_ROWS
const STRING_STROKE_WIDTHS = [1.45, 1.32, 1.2, 1.08, 0.96, 0.85] as const

function getStringX(stringIndex: number, leftHanded: boolean): number {
  const visualIndex = leftHanded ? STRING_COUNT - 1 - stringIndex : stringIndex
  return GRID_LEFT + visualIndex * STRING_SPACING
}

/**
 * Self-contained live musical preview for `/settings` (Spec 007 FR-7 / Plan D14):
 * - Zero imports from `features/chord-sheets` (`react-architecture`).
 * - Renders a monospace ChordPro snippet using exact `rem`/`em` scale tokens
 *   paired with an asymmetric `C` major (`x32010`) guitar SVG reacting live to
 *   `fontScale`, `leftHanded`, `theme`, and `accentColor`.
 */
export function SettingsMusicalPreview({
  fontScale,
  leftHanded,
}: SettingsMusicalPreviewProps) {
  return (
    <div
      data-slot="settings-musical-preview"
      className="flex h-full flex-col justify-between gap-4 rounded-2xl border border-border/80 bg-background/80 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted-foreground">
          {SETTINGS_COPY.previewTitle}
        </span>
        <Badge
          variant="secondary"
          data-slot="settings-preview-orientation"
          className="text-[11px] font-medium"
        >
          {leftHanded
            ? SETTINGS_COPY.previewLeftHandedCaption
            : SETTINGS_COPY.previewRightHandedCaption}
        </Badge>
      </div>

      {/* Live ChordPro typography snippet */}
      <div
        data-slot="settings-preview-snippet"
        data-font-scale={fontScale}
        className={cn(
          'studio-scroll overflow-x-auto rounded-xl border border-border/70 bg-card/90 p-3.5 font-mono',
          FONT_SCALE_CLASSES[fontScale],
        )}
      >
        <div className="mb-[0.65em]">
          <span className="inline-flex items-center rounded-md border-l-2 border-l-primary bg-primary/14 px-[0.55em] py-[0.15em] text-[0.82em] font-semibold text-primary dark:bg-primary/22">
            {PREVIEW_CHORD_SNIPPET.section}
          </span>
        </div>

        <div className="flex flex-col gap-[0.65em]">
          {PREVIEW_CHORD_SNIPPET.lines.map((line) => (
            <div key={line.lyric} className="flex flex-col gap-[0.15em]">
              <div className="flex flex-wrap items-center gap-[0.65em]">
                {line.chords.map((chord) => (
                  <span
                    key={chord}
                    className="inline-flex items-center rounded-md bg-primary/14 px-[0.45em] py-[0.05em] text-[0.88em] font-bold text-primary dark:bg-primary/22"
                  >
                    {chord}
                  </span>
                ))}
              </div>
              <p className="text-foreground">{line.lyric}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Live C major (x32010) fretboard SVG preview */}
      <div className="flex items-center justify-between gap-4 rounded-xl border border-border/70 bg-card/90 px-4 py-3">
        <div className="flex flex-col gap-0.5">
          <span className="font-mono text-base font-semibold text-foreground">
            {PREVIEW_C_MAJOR_VOICING.symbol}
          </span>
          <span className="text-xs text-muted-foreground">
            {leftHanded
              ? SETTINGS_COPY.previewLeftHandedCaption
              : SETTINGS_COPY.previewRightHandedCaption}
          </span>
        </div>

        <svg
          role="img"
          aria-label={SETTINGS_COPY.previewChordAriaLabel(leftHanded)}
          viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
          width={92}
          height={104}
          data-slot="settings-preview-chord"
          data-left-handed={leftHanded ? 'true' : 'false'}
          className="block shrink-0 select-none overflow-visible"
        >
          {/* Open (O) and muted (X) indicators */}
          {PREVIEW_C_MAJOR_VOICING.frets.map((fret, stringIndex) => {
            const x = getStringX(stringIndex, leftHanded)
            if (fret === 0) {
              return (
                <circle
                  key={`open-${stringIndex}`}
                  cx={x}
                  cy={14}
                  r={3.4}
                  fill="none"
                  strokeWidth={1.5}
                  className="stroke-foreground/80"
                />
              )
            }
            if (fret < 0) {
              return (
                <path
                  key={`muted-${stringIndex}`}
                  d={`M ${x - 3} 11 L ${x + 3} 17 M ${x + 3} 11 L ${x - 3} 17`}
                  fill="none"
                  strokeWidth={1.6}
                  strokeLinecap="round"
                  className="stroke-muted-foreground"
                />
              )
            }
            return null
          })}

          {/* Horizontal fret wires */}
          {Array.from({ length: FRET_ROWS + 1 }, (_, rowIndex) => {
            const y = GRID_TOP + rowIndex * ROW_HEIGHT
            return (
              <line
                key={`fret-${rowIndex}`}
                x1={GRID_LEFT}
                y1={y}
                x2={GRID_RIGHT}
                y2={y}
                strokeWidth={rowIndex === 0 ? 1.4 : 1}
                className={
                  rowIndex === 0
                    ? 'stroke-foreground/45'
                    : 'stroke-foreground/22'
                }
              />
            )
          })}

          {/* Vertical strings with mirrored gauge taper */}
          {STRING_STROKE_WIDTHS.map((strokeWidth, stringIndex) => {
            const x = getStringX(stringIndex, leftHanded)
            return (
              <line
                key={`string-${stringIndex}`}
                x1={x}
                y1={GRID_TOP}
                x2={x}
                y2={GRID_BOTTOM}
                strokeWidth={strokeWidth}
                className="stroke-foreground/38"
              />
            )
          })}

          {/* Nut bar */}
          <rect
            x={GRID_LEFT - 1.5}
            y={GRID_TOP - 4.5}
            width={GRID_RIGHT - GRID_LEFT + 3}
            height={5}
            rx={1.5}
            className="fill-foreground"
          />

          {/* Fretted dots with upright finger numbers */}
          {PREVIEW_C_MAJOR_VOICING.frets.map((fret, stringIndex) => {
            if (fret <= 0) return null
            const cx = getStringX(stringIndex, leftHanded)
            const cy = GRID_TOP + (fret - 0.5) * ROW_HEIGHT
            const finger = PREVIEW_C_MAJOR_VOICING.fingers[stringIndex]

            return (
              <g key={`dot-${stringIndex}`} data-slot="preview-finger-dot">
                <circle cx={cx} cy={cy} r={7} className="fill-primary" />
                {finger > 0 && (
                  <text
                    x={cx}
                    y={cy}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="fill-primary-foreground font-sans text-[9px] font-bold"
                  >
                    {finger}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      </div>
    </div>
  )
}
