import { cn } from '@/shared/utils/cn'
import type {
  PianoChordVoicing,
  PianoFinger,
  PianoHand,
} from '../../interfaces/chordDiagram.interface'
import { CHORD_SHEET_COPY } from '../../utils/chordSheetConstants'

const VIEWBOX_WIDTH = 168
const VIEWBOX_HEIGHT = 84

const KEYBOARD_TOP = 6
const WHITE_KEY_WIDTH = 12
const WHITE_KEY_HEIGHT = 74
const BLACK_KEY_WIDTH = 7.6
const BLACK_KEY_HEIGHT = 44

const WHITE_MARKER_CY = 63
const BLACK_MARKER_CY = 35

const WHITE_MD_RADIUS = 4.4
const WHITE_ROOT_RING_RADIUS = 5.4
const WHITE_MI_SQUARE = 9.0

const BLACK_MD_RADIUS = 4.0
const BLACK_ROOT_RING_RADIUS = 4.9
const BLACK_MI_SQUARE = 8.2

interface WhiteKeyLayout {
  readonly keyIndex: number
  readonly x: number
  readonly cx: number
}

interface BlackKeyLayout {
  readonly keyIndex: number
  readonly x: number
  readonly cx: number
}

const WHITE_SEMITONES = [0, 2, 4, 5, 7, 9, 11] as const
const BLACK_KEY_CENTERS_IN_OCTAVE: readonly {
  readonly semitone: number
  readonly cx: number
}[] = [
  { semitone: 1, cx: 11.8 },
  { semitone: 3, cx: 24.2 },
  { semitone: 6, cx: 47.4 },
  { semitone: 8, cx: 60.0 },
  { semitone: 10, cx: 72.6 },
] as const

const WHITE_KEYS: readonly WhiteKeyLayout[] = [0, 1].flatMap((octave) =>
  WHITE_SEMITONES.map((semitone, whiteIdx) => {
    const x = (octave * 7 + whiteIdx) * WHITE_KEY_WIDTH
    return {
      keyIndex: octave * 12 + semitone,
      x,
      cx: x + WHITE_KEY_WIDTH / 2,
    }
  }),
)

const BLACK_KEYS: readonly BlackKeyLayout[] = [0, 1].flatMap((octave) =>
  BLACK_KEY_CENTERS_IN_OCTAVE.map(({ semitone, cx }) => {
    const absoluteCx = octave * 7 * WHITE_KEY_WIDTH + cx
    return {
      keyIndex: octave * 12 + semitone,
      x: absoluteCx - BLACK_KEY_WIDTH / 2,
      cx: absoluteCx,
    }
  }),
)

interface ActiveKeyInfo {
  readonly finger: PianoFinger
  readonly hand: PianoHand
  readonly note: string
  readonly isRoot: boolean
}

function buildPianoAriaLabel(
  displaySymbol: string,
  voicing: PianoChordVoicing,
): string {
  const hasSlashBass =
    voicing.bassKey !== undefined && voicing.hands[0] === 'left'

  if (hasSlashBass) {
    const bassPart = `${voicing.notes[0]} con dedo ${voicing.fingers[0]}`
    const rhParts = voicing.notes
      .slice(1)
      .map((note, idx) => `${note} con dedo ${voicing.fingers[idx + 1]}`)
    return `Diagrama de piano para ${displaySymbol} (${voicing.label}): mano izquierda ${bassPart}; mano derecha ${rhParts.join(', ')}`
  }

  const rhParts = voicing.notes.map(
    (note, idx) => `${note} con dedo ${voicing.fingers[idx]}`,
  )
  return `Diagrama de piano para ${displaySymbol} (${voicing.label}): mano derecha, ${rhParts.join(', ')}`
}

export interface PianoChordDiagramProps {
  /** Written chord symbol shown to the user (e.g. `Am`, `Bb`, `G/B`). */
  displaySymbol: string
  voicing: PianoChordVoicing
  className?: string
}

/**
 * Pure, accessible, dual-theme 2-octave inline SVG piano chord diagram (`C–B × 2`,
 * `14` white keys, `10` black keys, Spec 008 FR-3 / D4 / D11):
 * - Upright bold `1–5` finger numerals centered inside strictly non-overlapping markers.
 * - Concentric outer halo ring distinguishes the harmonic root (`rootKey`, WCAG 1.4.1).
 * - High-contrast rounded-square badge distinguishes Left Hand (`MI`) slash bass `5`.
 * - Ascending canonical `#` note strip and inversion label rendered below the SVG.
 * - Never mirrored by `leftHandedChords`.
 */
export function PianoChordDiagram({
  displaySymbol,
  voicing,
  className,
}: PianoChordDiagramProps) {
  const activeByKey = new Map<number, ActiveKeyInfo>()
  for (let i = 0; i < voicing.keys.length; i += 1) {
    const keyIndex = voicing.keys[i]
    const hand = voicing.hands[i] ?? 'right'
    activeByKey.set(keyIndex, {
      finger: voicing.fingers[i] ?? 1,
      hand,
      note: voicing.notes[i] ?? '',
      isRoot: hand === 'right' && keyIndex === voicing.rootKey,
    })
  }

  const hasSlashBass =
    voicing.bassKey !== undefined && voicing.hands[0] === 'left'
  const ariaLabel = buildPianoAriaLabel(displaySymbol, voicing)

  return (
    <div
      data-slot="piano-chord-diagram-wrapper"
      className={cn('flex w-full flex-col gap-2', className)}
    >
      <svg
        role="img"
        aria-label={ariaLabel}
        viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
        width={VIEWBOX_WIDTH}
        height={VIEWBOX_HEIGHT}
        data-slot="piano-chord-diagram"
        data-keys={voicing.keys.join(',')}
        data-fingers={voicing.fingers.join(',')}
        data-root-key={voicing.rootKey}
        data-bass-key={
          voicing.bassKey !== undefined ? String(voicing.bassKey) : undefined
        }
        className="block h-auto w-full select-none overflow-visible"
      >
        {/* Top piano chassis bar grounding the keyboard */}
        <rect
          x={0.5}
          y={2}
          width={VIEWBOX_WIDTH - 1}
          height={5}
          rx={2}
          className="fill-zinc-800 dark:fill-zinc-700"
        />

        {/* 14 White keys (C..B × 2) */}
        {WHITE_KEYS.map((key) => {
          const active = activeByKey.get(key.keyIndex)
          return (
            <g key={`wk-${key.keyIndex}`}>
              <rect
                x={key.x + 0.5}
                y={KEYBOARD_TOP}
                width={WHITE_KEY_WIDTH - 1}
                height={WHITE_KEY_HEIGHT}
                rx={1.5}
                strokeWidth={0.9}
                data-slot="piano-white-key"
                data-key={key.keyIndex}
                data-active={active ? 'true' : 'false'}
                className={cn(
                  'stroke-zinc-300 dark:stroke-zinc-500',
                  active
                    ? active.hand === 'left'
                      ? 'fill-zinc-200 dark:fill-zinc-300'
                      : 'fill-primary/18 dark:fill-primary/25'
                    : 'fill-white dark:fill-zinc-100',
                )}
              />

              {active &&
                (active.hand === 'left' ? (
                  <g data-slot="piano-bass-marker" data-key={key.keyIndex}>
                    <rect
                      x={key.cx - WHITE_MI_SQUARE / 2}
                      y={WHITE_MARKER_CY - WHITE_MI_SQUARE / 2}
                      width={WHITE_MI_SQUARE}
                      height={WHITE_MI_SQUARE}
                      rx={2.2}
                      className="fill-zinc-900 dark:fill-zinc-950"
                    />
                    <text
                      x={key.cx}
                      y={WHITE_MARKER_CY}
                      textAnchor="middle"
                      dominantBaseline="central"
                      className="fill-white font-sans text-[6.8px] font-bold"
                    >
                      {active.finger}
                    </text>
                  </g>
                ) : (
                  <g
                    data-slot={
                      active.isRoot ? 'piano-root-marker' : 'piano-key-marker'
                    }
                    data-key={key.keyIndex}
                  >
                    {active.isRoot && (
                      <circle
                        cx={key.cx}
                        cy={WHITE_MARKER_CY}
                        r={WHITE_ROOT_RING_RADIUS}
                        fill="none"
                        strokeWidth={0.9}
                        className="stroke-primary"
                      />
                    )}
                    <circle
                      cx={key.cx}
                      cy={WHITE_MARKER_CY}
                      r={WHITE_MD_RADIUS}
                      className="fill-primary"
                    />
                    <text
                      x={key.cx}
                      y={WHITE_MARKER_CY}
                      textAnchor="middle"
                      dominantBaseline="central"
                      className="fill-primary-foreground font-sans text-[6.8px] font-bold"
                    >
                      {active.finger}
                    </text>
                  </g>
                ))}
            </g>
          )
        })}

        {/* 10 Black keys (C#, D#, F#, G#, A# × 2) */}
        {BLACK_KEYS.map((key) => {
          const active = activeByKey.get(key.keyIndex)
          return (
            <g key={`bk-${key.keyIndex}`}>
              <rect
                x={key.x}
                y={KEYBOARD_TOP}
                width={BLACK_KEY_WIDTH}
                height={BLACK_KEY_HEIGHT}
                rx={1.5}
                strokeWidth={0.75}
                data-slot="piano-black-key"
                data-key={key.keyIndex}
                data-active={active ? 'true' : 'false'}
                className={cn(
                  'stroke-zinc-950 dark:stroke-zinc-700',
                  active
                    ? 'fill-zinc-800 dark:fill-zinc-900'
                    : 'fill-zinc-900 dark:fill-zinc-950',
                )}
              />

              {active &&
                (active.hand === 'left' ? (
                  <g data-slot="piano-bass-marker" data-key={key.keyIndex}>
                    <rect
                      x={key.cx - BLACK_MI_SQUARE / 2}
                      y={BLACK_MARKER_CY - BLACK_MI_SQUARE / 2}
                      width={BLACK_MI_SQUARE}
                      height={BLACK_MI_SQUARE}
                      rx={2.0}
                      strokeWidth={0.7}
                      className="fill-white stroke-zinc-900 dark:fill-zinc-100"
                    />
                    <text
                      x={key.cx}
                      y={BLACK_MARKER_CY}
                      textAnchor="middle"
                      dominantBaseline="central"
                      className="fill-zinc-950 font-sans text-[6.4px] font-bold"
                    >
                      {active.finger}
                    </text>
                  </g>
                ) : (
                  <g
                    data-slot={
                      active.isRoot ? 'piano-root-marker' : 'piano-key-marker'
                    }
                    data-key={key.keyIndex}
                  >
                    {active.isRoot && (
                      <circle
                        cx={key.cx}
                        cy={BLACK_MARKER_CY}
                        r={BLACK_ROOT_RING_RADIUS}
                        fill="none"
                        strokeWidth={0.85}
                        className="stroke-primary"
                      />
                    )}
                    <circle
                      cx={key.cx}
                      cy={BLACK_MARKER_CY}
                      r={BLACK_MD_RADIUS}
                      className="fill-primary"
                    />
                    <text
                      x={key.cx}
                      y={BLACK_MARKER_CY}
                      textAnchor="middle"
                      dominantBaseline="central"
                      className="fill-primary-foreground font-sans text-[6.4px] font-bold"
                    >
                      {active.finger}
                    </text>
                  </g>
                ))}
            </g>
          )
        })}
      </svg>

      {/* Ascending canonical note strip + inversion/hand caption */}
      <div className="flex flex-col gap-1">
        <div
          data-slot="piano-note-strip"
          className="flex flex-wrap items-center justify-center gap-1"
        >
          {voicing.notes.map((note, idx) => {
            const keyIndex = voicing.keys[idx]
            const hand = voicing.hands[idx] ?? 'right'
            const isBass = hand === 'left'
            const isRoot = hand === 'right' && keyIndex === voicing.rootKey

            return (
              <span
                key={`${keyIndex}-${idx}`}
                data-slot={
                  isBass
                    ? 'piano-note-bass'
                    : isRoot
                      ? 'piano-note-root'
                      : 'piano-note'
                }
                className={cn(
                  'inline-flex items-center rounded-md border px-1.5 py-0.5 font-mono text-[11px] leading-none',
                  isBass
                    ? 'border-foreground/50 bg-foreground/10 font-bold text-foreground underline decoration-dotted underline-offset-2'
                    : isRoot
                      ? 'border-primary/40 bg-primary/14 font-bold text-primary dark:bg-primary/22'
                      : 'border-border/80 bg-muted/70 font-medium text-foreground',
                )}
              >
                {note}
              </span>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] leading-tight text-muted-foreground">
          <span data-slot="piano-voicing-label">{voicing.label}</span>
          {hasSlashBass && (
            <span
              data-slot="piano-slash-hands-hint"
              className="rounded-sm bg-muted px-1 py-0.5 font-mono text-[10px] font-medium text-foreground/85"
            >
              {CHORD_SHEET_COPY.pianoSlashHandsHint}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
