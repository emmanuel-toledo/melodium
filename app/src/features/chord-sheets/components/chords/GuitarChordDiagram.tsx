import type { ChordVoicing } from '../../interfaces/chordDiagram.interface'
import { CHORD_SHEET_COPY } from '../../utils/chordSheetConstants'
import { getVoicingMaxFret } from '../../utils/guitarChords'
import { cn } from '@/shared/utils/cn'

const VIEWBOX_WIDTH = 120
const VIEWBOX_HEIGHT = 144

const GRID_LEFT = 26
const GRID_RIGHT = 106
const STRING_COUNT = 6
const STRING_SPACING = (GRID_RIGHT - GRID_LEFT) / (STRING_COUNT - 1)
const STRING_STROKE_WIDTHS = [1.45, 1.32, 1.2, 1.08, 0.96, 0.85] as const

function getStringX(stringIndex: number, leftHanded: boolean): number {
  const visualIndex = leftHanded ? STRING_COUNT - 1 - stringIndex : stringIndex
  return GRID_LEFT + visualIndex * STRING_SPACING
}

export interface GuitarChordDiagramProps {
  /** Written symbol shown to the user (e.g. `G`, `Bb`, `G/B`). */
  displaySymbol: string
  /** Canonical catalog symbol whose voicing is rendered (e.g. `G`, `A#`). */
  canonicalSymbol?: string
  voicing: ChordVoicing
  /** Active capo fret (`0–12`). */
  capo: number
  /** Sounding chord symbol when `capo > 0` (e.g. `A` for `G` with capo 2). */
  transposedSymbol?: string
  /** True when rendering a base-chord voicing for a slash chord (e.g. `G/B`). */
  isBaseFallback?: boolean
  /** Mirrors strings horizontally (`1ª` high e → `6ª` low E) for left-handed players (Spec 007 FR-6). */
  leftHanded?: boolean
  className?: string
}

/**
 * Pure, accessible, dual-theme inline SVG guitar fretboard diagram (Spec 003 FR-20, FR-22;
 * extended with left-handed horizontal mirroring in Spec 007 FR-6).
 * Uses a fixed uniform `viewBox` (`0 0 120 144`) so 4-fret and 5-fret voicings align
 * evenly in grids, dynamically renders a branded `Capo N` clamp bar for open-position
 * shapes (`baseFret === 1 && capo > 0`), and offsets fret labels (`Tr. N`) by `capo + baseFret`.
 */
export function GuitarChordDiagram({
  displaySymbol,
  canonicalSymbol,
  voicing,
  capo,
  transposedSymbol,
  isBaseFallback = false,
  leftHanded = false,
  className,
}: GuitarChordDiagramProps) {
  const maxFret = getVoicingMaxFret(voicing)
  const fretSpan = maxFret > 0 ? maxFret - voicing.baseFret + 1 : 4
  const fretRows = fretSpan > 4 ? 5 : 4

  const isOpenPosition = voicing.baseFret === 1
  const showCapoBar = capo > 0 && isOpenPosition
  const showNutBar = capo === 0 && isOpenPosition
  const physicalBaseFret = capo + voicing.baseFret

  const indicatorY = showCapoBar ? 10 : 14
  const gridTop = showCapoBar ? 34 : showNutBar ? 29 : 26
  const gridBottom = 135
  const gridHeight = gridBottom - gridTop
  const rowHeight = gridHeight / fretRows
  const dotRadius = fretRows === 5 ? 6.4 : 7.2

  const barres = voicing.barres ?? []

  const ariaParts: string[] = [
    `Diagrama de guitarra para ${displaySymbol} (${voicing.label})`,
  ]
  if (capo > 0) {
    ariaParts.push(`con capotraste en traste ${capo}`)
    if (transposedSymbol) {
      ariaParts.push(`suena como ${transposedSymbol}`)
    }
  }
  if (!isOpenPosition) {
    ariaParts.push(`desde traste ${physicalBaseFret}`)
  }
  if (isBaseFallback && canonicalSymbol) {
    ariaParts.push(`digitación base de ${canonicalSymbol}`)
  }
  if (leftHanded) {
    ariaParts.push('vista para zurdos')
  }

  const isStringCoveredByBarre = (stringIndex: number, fret: number): boolean =>
    barres.some(
      (barre) =>
        barre.fret === fret &&
        stringIndex >= barre.fromString &&
        stringIndex <= barre.toString,
    )

  return (
    <svg
      role="img"
      aria-label={ariaParts.join(', ')}
      viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
      width={VIEWBOX_WIDTH}
      height={VIEWBOX_HEIGHT}
      data-slot="guitar-chord-diagram"
      data-capo={capo}
      data-base-fret={voicing.baseFret}
      data-fret-rows={fretRows}
      data-left-handed={leftHanded ? 'true' : 'false'}
      className={cn('block select-none overflow-visible', className)}
    >
      {/* Open (O) and muted (X) string indicators above nut/capo */}
      {voicing.frets.map((fret, stringIndex) => {
        const x = getStringX(stringIndex, leftHanded)
        if (fret === 0) {
          return (
            <circle
              key={`open-${stringIndex}`}
              cx={x}
              cy={indicatorY}
              r={3.5}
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
              d={`M ${x - 3} ${indicatorY - 3} L ${x + 3} ${indicatorY + 3} M ${x + 3} ${indicatorY - 3} L ${x - 3} ${indicatorY + 3}`}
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
      {Array.from({ length: fretRows + 1 }, (_, rowIndex) => {
        const y = gridTop + rowIndex * rowHeight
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

      {/* Vertical strings (Low E6 -> High e1 with subtle gauge taper; mirrored when leftHanded) */}
      {STRING_STROKE_WIDTHS.map((strokeWidth, stringIndex) => {
        const x = getStringX(stringIndex, leftHanded)
        return (
          <line
            key={`string-${stringIndex}`}
            x1={x}
            y1={gridTop}
            x2={x}
            y2={gridBottom}
            strokeWidth={strokeWidth}
            className="stroke-foreground/38"
          />
        )
      })}

      {/* Standard nut bar (capo === 0 && baseFret === 1) */}
      {showNutBar && (
        <rect
          x={GRID_LEFT - 1.5}
          y={gridTop - 4.5}
          width={GRID_RIGHT - GRID_LEFT + 3}
          height={5}
          rx={1.5}
          data-slot="chord-nut-bar"
          className="fill-foreground"
        />
      )}

      {/* Dynamic branded Capo clamp bar (capo > 0 && baseFret === 1, no redundant numeral below) */}
      {showCapoBar && (
        <g data-slot="chord-capo-bar">
          <rect
            x={GRID_LEFT - 6}
            y={gridTop - 15}
            width={GRID_RIGHT - GRID_LEFT + 12}
            height={14}
            rx={7}
            className="fill-primary"
          />
          <text
            x={(GRID_LEFT + GRID_RIGHT) / 2}
            y={gridTop - 8}
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-primary-foreground font-sans text-[8.5px] font-bold tracking-tight"
          >
            {CHORD_SHEET_COPY.capoBarLabel(capo)}
          </text>
        </g>
      )}

      {/* Spanish left fret label ("Tr. N") for movable/upper-neck voicings (baseFret > 1) */}
      {!isOpenPosition && (
        <text
          x={GRID_LEFT - 5}
          y={gridTop + rowHeight / 2}
          textAnchor="end"
          dominantBaseline="central"
          data-slot="chord-fret-label"
          className="fill-muted-foreground font-mono text-[8.5px] font-semibold"
        >
          {CHORD_SHEET_COPY.fretShortLabel(physicalBaseFret)}
        </text>
      )}

      {/* Rounded barre indicators (clamped via min/max so left-handed mirroring keeps positive width) */}
      {barres.map((barre, barreIndex) => {
        const rowIndex = barre.fret - voicing.baseFret
        if (rowIndex < 0 || rowIndex >= fretRows) return null
        const cy = gridTop + (rowIndex + 0.5) * rowHeight
        const rawStart = getStringX(barre.fromString, leftHanded)
        const rawEnd = getStringX(barre.toString, leftHanded)
        const x1 = Math.min(rawStart, rawEnd) - dotRadius
        const x2 = Math.max(rawStart, rawEnd) + dotRadius
        const centerX = (rawStart + rawEnd) / 2

        return (
          <g key={`barre-${barreIndex}`} data-slot="chord-barre">
            <rect
              x={x1}
              y={cy - dotRadius}
              width={x2 - x1}
              height={dotRadius * 2}
              rx={dotRadius}
              className="fill-primary"
            />
            <text
              x={centerX}
              y={cy}
              textAnchor="middle"
              dominantBaseline="central"
              className="fill-primary-foreground font-sans text-[9px] font-bold"
            >
              {barre.finger}
            </text>
          </g>
        )
      })}

      {/* Individual finger dots */}
      {voicing.frets.map((fret, stringIndex) => {
        if (fret <= 0) return null
        if (isStringCoveredByBarre(stringIndex, fret)) return null
        const rowIndex = fret - voicing.baseFret
        if (rowIndex < 0 || rowIndex >= fretRows) return null

        const cx = getStringX(stringIndex, leftHanded)
        const cy = gridTop + (rowIndex + 0.5) * rowHeight
        const finger = voicing.fingers[stringIndex]

        return (
          <g key={`dot-${stringIndex}`} data-slot="chord-finger-dot">
            <circle cx={cx} cy={cy} r={dotRadius} className="fill-primary" />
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
  )
}
