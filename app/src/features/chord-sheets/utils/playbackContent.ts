import {
  DEFAULT_PLAYBACK_SCROLL_SPEED,
  PLAYBACK_SCROLL_SPEED_MAX,
  PLAYBACK_SCROLL_SPEED_MIN,
  READER_FONT_SCALES,
  type ReaderFontScale,
} from '@/shared/constants/preferences'
import type { ChordSheetPlaybackNavState } from '../interfaces/chordSheet.interface'
import type { InstrumentId } from '../types/chordSheet.type'
import { CHORD_SHEET_LIMITS, CHORD_SHEETS_ROUTES } from './chordSheetConstants'
import type {
  ChordLyricSegment,
  ChordOnlyToken,
  ParsedChordSheetLine,
  ParsedSectionKind,
} from './chordSheetContent'

/** Target upper-third reading band ratio once scrolled past the opening ramp (Spec 010 FR-7). */
export const PLAYBACK_FOCAL_RATIO = 0.32 as const

const INTERNAL_PATH_REGEX = /^\/(?!\/)/

export type PlaybackBlock =
  | { readonly id: string; readonly type: 'blank'; readonly highlightIndex: null }
  | {
      readonly id: string
      readonly type: 'section'
      readonly label: string
      readonly kind: ParsedSectionKind
      readonly highlightIndex: null
    }
  | {
      readonly id: string
      readonly type: 'chord-lyric-pair'
      readonly chordTokens: readonly ChordOnlyToken[]
      readonly lyricText: string
      readonly highlightIndex: number
    }
  | {
      readonly id: string
      readonly type: 'chords-only'
      readonly tokens: readonly ChordOnlyToken[]
      readonly highlightIndex: number
    }
  | {
      readonly id: string
      readonly type: 'chord-lyric'
      readonly segments: readonly ChordLyricSegment[]
      readonly highlightIndex: number
    }
  | {
      readonly id: string
      readonly type: 'lyric'
      readonly text: string
      readonly highlightIndex: number
    }

export interface BuildPlaybackBlocksResult {
  readonly blocks: readonly PlaybackBlock[]
  readonly highlightableCount: number
  readonly hiddenChordsOnlySheet: boolean
}

export interface PlaybackBlockRect {
  readonly index: number
  readonly top: number
  readonly bottom: number
}

export interface SanitizedPlaybackNavState {
  readonly returnTo: string
  readonly returnOrigin: 'detail' | 'list' | undefined
  readonly fromSearch: string | undefined
  readonly transposeSemitones: number
  readonly viewInstrument: InstrumentId
}

export function getFontScalePercentage(scale: ReaderFontScale): number {
  return READER_FONT_SCALES.find((item) => item.id === scale)?.percentage ?? 100
}

/**
 * Maps playback speed (`1..10`) to pixels per second via a musically tuned
 * progressive curve (`12 px/s` at `1`, ~`32 px/s` at `3`, `62 px/s` at `5`,
 * `180 px/s` at `10`), scaled proportionally to the active reading font scale
 * so lines-per-minute reading cadence stays constant (Spec 010 FR-5).
 */
export function playbackSpeedToPixelsPerSecond(
  speed: number,
  fontScalePercentage = 100,
): number {
  const safeSpeed = Number.isFinite(speed)
    ? Math.min(
        PLAYBACK_SCROLL_SPEED_MAX,
        Math.max(PLAYBACK_SCROLL_SPEED_MIN, speed),
      )
    : DEFAULT_PLAYBACK_SCROLL_SPEED
  const t =
    (safeSpeed - PLAYBACK_SCROLL_SPEED_MIN) /
    (PLAYBACK_SCROLL_SPEED_MAX - PLAYBACK_SCROLL_SPEED_MIN)
  const basePxPerSec = 12 + t * 68 + t * t * 100
  const scaleFactor =
    Number.isFinite(fontScalePercentage) && fontScalePercentage > 0
      ? fontScalePercentage / 100
      : 1
  return basePxPerSec * scaleFactor
}

/**
 * Transforms parsed chord sheet lines into playback stage blocks (Spec 010 FR-3):
 * - When `showChords === true`: pairs a `chords-only` line with the immediately
 *   following line strictly when it is a plain `lyric` line (`chord-lyric-pair`);
 *   otherwise keeps standalone `chords-only`, `chord-lyric`, `lyric`, `section`,
 *   and `blank` blocks in exact document order.
 * - When `showChords === false`: omits `chords-only` lines, renders `chord-lyric`
 *   lines as pure lyric text without chord pills or extra chord-row height, and
 *   preserves all original `blank` lines and `section` headers verbatim (`CA-06`).
 */
export function buildPlaybackBlocks(
  lines: readonly ParsedChordSheetLine[],
  showChords: boolean,
  hasChords?: boolean,
): BuildPlaybackBlocksResult {
  const blocks: PlaybackBlock[] = []
  let highlightableCount = 0
  const sheetHasChords =
    hasChords ??
    lines.some(
      (line) => line.type === 'chords-only' || line.type === 'chord-lyric',
    )

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]

    if (line.type === 'blank') {
      blocks.push({
        id: `blank-${i}`,
        type: 'blank',
        highlightIndex: null,
      })
      continue
    }

    if (line.type === 'section') {
      blocks.push({
        id: `section-${i}`,
        type: 'section',
        label: line.label,
        kind: line.kind,
        highlightIndex: null,
      })
      continue
    }

    if (showChords) {
      if (line.type === 'chords-only') {
        const nextLine = lines[i + 1]
        if (nextLine && nextLine.type === 'lyric') {
          blocks.push({
            id: `pair-${i}`,
            type: 'chord-lyric-pair',
            chordTokens: line.tokens,
            lyricText: nextLine.text,
            highlightIndex: highlightableCount,
          })
          highlightableCount += 1
          i += 1
          continue
        }

        blocks.push({
          id: `chords-${i}`,
          type: 'chords-only',
          tokens: line.tokens,
          highlightIndex: highlightableCount,
        })
        highlightableCount += 1
        continue
      }

      if (line.type === 'chord-lyric') {
        blocks.push({
          id: `chord-lyric-${i}`,
          type: 'chord-lyric',
          segments: line.segments,
          highlightIndex: highlightableCount,
        })
        highlightableCount += 1
        continue
      }

      blocks.push({
        id: `lyric-${i}`,
        type: 'lyric',
        text: line.text,
        highlightIndex: highlightableCount,
      })
      highlightableCount += 1
      continue
    }

    // Chords hidden: omit chords-only lines, flatten chord-lyric into pure lyric verbatim
    if (line.type === 'chords-only') {
      continue
    }

    if (line.type === 'chord-lyric') {
      const text = line.segments.map((segment) => segment.lyric).join('')
      blocks.push({
        id: `lyric-${i}`,
        type: 'lyric',
        text,
        highlightIndex: highlightableCount,
      })
      highlightableCount += 1
      continue
    }

    blocks.push({
      id: `lyric-${i}`,
      type: 'lyric',
      text: line.text,
      highlightIndex: highlightableCount,
    })
    highlightableCount += 1
  }

  return {
    blocks,
    highlightableCount,
    hiddenChordsOnlySheet:
      !showChords && sheetHasChords && highlightableCount === 0,
  }
}

/**
 * Progressive upper-third focal Y anchor in scroll-content coordinates:
 * begins aligned with line 1 at the top (zero wasted empty void on open) and
 * transitions smoothly into the `32%` upper-third band as the user scrolls
 * (Spec 010 FR-7).
 */
export function resolveFocalY(
  scrollTop: number,
  clientHeight: number,
  contentTopOffset: number,
): number {
  const safeScrollTop = Math.max(0, scrollTop)
  const safeClientHeight = Math.max(0, clientHeight)
  const safeContentTop = Math.max(0, contentTopOffset)
  const targetFocalOffset = Math.max(
    safeContentTop,
    safeClientHeight * PLAYBACK_FOCAL_RATIO,
  )
  const ramp = Math.max(1, targetFocalOffset - safeContentTop)
  const focalOffset = safeContentTop + Math.min(safeScrollTop, ramp)
  return safeScrollTop + focalOffset
}

/**
 * Resolves which highlightable block corresponds to the current scroll offset:
 * - Returns `-1` when there are no highlightable blocks (`EC-15`).
 * - Returns the first block at the very top (`scrollTop <= 1`) and the last
 *   block at the very bottom (`maxScrollTop > 1 && scrollTop >= maxScrollTop - 1`).
 * - Otherwise picks the block containing `focalY`, or the nearest block to
 *   `focalY` when `focalY` falls in a blank/section gap (tie-breaking toward
 *   the entering/later block, Spec 010 FR-7).
 */
export function resolveActiveBlockIndex(
  rects: readonly PlaybackBlockRect[],
  scrollTop: number,
  maxScrollTop: number,
  clientHeight: number,
  contentTopOffset: number,
): number {
  if (rects.length === 0) return -1
  if (scrollTop <= 1) return rects[0].index
  if (maxScrollTop > 1 && scrollTop >= maxScrollTop - 1) {
    return rects[rects.length - 1].index
  }

  const focalY = resolveFocalY(scrollTop, clientHeight, contentTopOffset)

  for (const rect of rects) {
    if (rect.top <= focalY && focalY <= rect.bottom) {
      return rect.index
    }
  }

  let bestIndex = rects[0].index
  let bestDistance = Number.POSITIVE_INFINITY

  for (const rect of rects) {
    const distance =
      focalY < rect.top
        ? rect.top - focalY
        : focalY > rect.bottom
          ? focalY - rect.bottom
          : 0
    if (distance <= bestDistance) {
      bestDistance = distance
      bestIndex = rect.index
    }
  }

  return bestIndex
}

/**
 * Validates an internal `returnTo` path to prevent open redirects (`^\/(?!\/)`).
 */
export function sanitizePlaybackReturnTo(
  returnTo: unknown,
  fallback: string,
): string {
  if (typeof returnTo === 'string' && INTERNAL_PATH_REGEX.test(returnTo)) {
    return returnTo
  }
  return fallback
}

/**
 * Sanitizes router `location.state` entering `/chord-sheets/:id/play` so
 * direct URL visits, reloads, or tampered state always degrade safely (`EC-10`).
 */
export function sanitizePlaybackNavState(
  state: unknown,
  sheetId: string,
  originalInstrument: InstrumentId,
): SanitizedPlaybackNavState {
  const fallbackReturnTo = CHORD_SHEETS_ROUTES.detail(sheetId)
  if (typeof state !== 'object' || state === null) {
    return {
      returnTo: fallbackReturnTo,
      returnOrigin: undefined,
      fromSearch: undefined,
      transposeSemitones: 0,
      viewInstrument: originalInstrument,
    }
  }

  const raw = state as ChordSheetPlaybackNavState
  const fromSearch =
    typeof raw.fromSearch === 'string' && raw.fromSearch.startsWith('?')
      ? raw.fromSearch
      : undefined
  const returnOrigin =
    raw.returnOrigin === 'detail' || raw.returnOrigin === 'list'
      ? raw.returnOrigin
      : undefined
  const returnTo = sanitizePlaybackReturnTo(raw.returnTo, fallbackReturnTo)

  const rawTranspose =
    typeof raw.transposeSemitones === 'number' &&
    Number.isFinite(raw.transposeSemitones)
      ? Math.trunc(raw.transposeSemitones)
      : 0
  const transposeSemitones = Math.min(
    CHORD_SHEET_LIMITS.transposeMax,
    Math.max(CHORD_SHEET_LIMITS.transposeMin, rawTranspose),
  )

  const viewInstrument: InstrumentId =
    raw.viewInstrument === 'guitar' || raw.viewInstrument === 'piano'
      ? raw.viewInstrument
      : originalInstrument

  return {
    returnTo,
    returnOrigin,
    fromSearch,
    transposeSemitones,
    viewInstrument,
  }
}
