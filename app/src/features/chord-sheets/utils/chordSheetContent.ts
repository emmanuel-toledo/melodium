import {
  normalizeChordAccidentals,
  transposeChordSymbol,
} from '@/shared/utils/chordTheory'
import type { InstrumentId, MusicalKey } from '../types/chordSheet.type'
import { normalizeChordSheetContent } from './chordSheet.schema'
import {
  CHORD_SHEET_LIMITS,
  MAJOR_MUSICAL_KEYS,
  MINOR_MUSICAL_KEYS,
} from './chordSheetConstants'
import { isValidChordToken } from './detectMusicalKey'

export interface ChordSheetSectionOption {
  readonly id:
    | 'intro'
    | 'verso'
    | 'pre-coro'
    | 'coro'
    | 'puente'
    | 'solo'
    | 'outro'
  readonly label: string
}

/** Quick-action song structure buttons shown in Write mode (Spec 003 v1.5.0 FR-24). */
export const CHORD_SHEET_SECTIONS: readonly ChordSheetSectionOption[] = [
  { id: 'intro', label: 'Intro' },
  { id: 'verso', label: 'Verso' },
  { id: 'pre-coro', label: 'Pre-Coro' },
  { id: 'coro', label: 'Coro' },
  { id: 'puente', label: 'Puente' },
  { id: 'solo', label: 'Solo' },
  { id: 'outro', label: 'Outro' },
] as const

export type ParsedSectionKind = ChordSheetSectionOption['id'] | 'custom'

export interface ParsedChordDisplay {
  /** Active chord symbol displayed to the user (transposed if `semitones !== 0`). */
  symbol: string
  /** Underlying normalized written symbol before visual transposition. */
  originalSymbol: string
}

export type ChordOnlyToken =
  | { type: 'chord'; chord: ParsedChordDisplay }
  | { type: 'space'; text: string }

export interface ChordLyricSegment {
  chord: ParsedChordDisplay | null
  lyric: string
}

export type ParsedChordSheetLine =
  | { type: 'blank' }
  | { type: 'section'; label: string; kind: ParsedSectionKind }
  | { type: 'chords-only'; tokens: readonly ChordOnlyToken[] }
  | { type: 'chord-lyric'; segments: readonly ChordLyricSegment[] }
  | { type: 'lyric'; text: string }

export interface InsertSectionResult {
  nextText: string
  nextCaret: number
  inserted: boolean
}

export interface TransposeContentResult {
  nextContent: string
  transposedCount: number
  exceedsLimit: boolean
}

const BRACKETED_TOKEN_REGEX = /\[([^[\]\s]+)\]/g
const STANDALONE_SECTION_REGEX = /^\[([^[\]]+)\]$/

function classifySectionKind(label: string): ParsedSectionKind {
  const normalized = label
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

  if (normalized.startsWith('pre-coro') || normalized.startsWith('pre coro') || normalized.startsWith('precoro')) {
    return 'pre-coro'
  }
  if (normalized.startsWith('intro')) return 'intro'
  if (normalized.startsWith('verso') || normalized.startsWith('estrofa')) {
    return 'verso'
  }
  if (normalized.startsWith('coro') || normalized.startsWith('estribillo')) {
    return 'coro'
  }
  if (normalized.startsWith('puente') || normalized.startsWith('bridge')) {
    return 'puente'
  }
  if (normalized.startsWith('solo') || normalized.startsWith('instrumental')) {
    return 'solo'
  }
  if (normalized.startsWith('outro') || normalized.startsWith('final')) {
    return 'outro'
  }
  return 'custom'
}

function normalizeSemitoneShift(semitones: number): number {
  const truncated = Math.trunc(semitones)
  return ((truncated % 12) + 12) % 12
}

/**
 * Pure cursor-aware song section insertion helper (Spec 003 v1.5.0 FR-24 / EC-41).
 * - Inserts `[<sectionLabel>]` on its own cleanly separated line without creating
 *   triple blank lines.
 * - Replaces selected text when `selectionStart !== selectionEnd`.
 * - Places caret on the fresh line directly below the section header.
 * - Enforces `maxLength` (50,000) without silent truncation.
 */
export function insertSectionIntoText(
  text: string,
  sectionLabel: string,
  selectionStart: number,
  selectionEnd: number,
  maxLength: number = CHORD_SHEET_LIMITS.contentMax,
): InsertSectionResult {
  const safeStart = Math.max(0, Math.min(selectionStart, text.length))
  const safeEnd = Math.max(safeStart, Math.min(selectionEnd, text.length))

  const before = text.slice(0, safeStart)
  const after = text.slice(safeEnd)
  const tag = `[${sectionLabel}]`

  let prefix = ''
  if (before.trim().length > 0) {
    if (before.endsWith('\n\n')) {
      prefix = ''
    } else if (before.endsWith('\n')) {
      prefix = '\n'
    } else {
      prefix = '\n\n'
    }
  } else if (before.length > 0 && !before.endsWith('\n')) {
    prefix = '\n'
  }

  const suffix = '\n'
  const snippet = `${prefix}${tag}${suffix}`
  const nextText = `${before}${snippet}${after}`

  if (normalizeChordSheetContent(nextText).length > maxLength) {
    return {
      nextText: text,
      nextCaret: safeEnd,
      inserted: false,
    }
  }

  return {
    nextText,
    nextCaret: before.length + snippet.length,
    inserted: true,
  }
}

/**
 * Transposes every valid bracketed chord token (`[Am]`, `[D/F#]`, `[Bm7(b5)]`)
 * in `content` by `semitones` into canonical sharp (`#`) notation while leaving
 * section headers (`[Intro]`, `[Verso]`), non-chord brackets, lyrics, and line
 * breaks untouched (Spec 003 v1.5.0 FR-24 / D37 / EC-44).
 */
export function transposeChordSheetContent(
  content: string,
  semitones: number,
  maxLength: number = CHORD_SHEET_LIMITS.contentMax,
): TransposeContentResult {
  const shift = normalizeSemitoneShift(semitones)
  if (shift === 0) {
    return {
      nextContent: content,
      transposedCount: 0,
      exceedsLimit: false,
    }
  }

  let transposedCount = 0
  const nextContent = content.replace(
    BRACKETED_TOKEN_REGEX,
    (fullMatch, rawToken: string) => {
      if (!isValidChordToken(rawToken)) {
        return fullMatch
      }
      transposedCount += 1
      return `[${transposeChordSymbol(rawToken, shift)}]`
    },
  )

  const exceedsLimit = normalizeChordSheetContent(nextContent).length > maxLength
  return {
    nextContent: exceedsLimit ? content : nextContent,
    transposedCount,
    exceedsLimit,
  }
}

/**
 * Transposes a canonical `MusicalKey` (`C`..`B`, `Cm`..`Bm`) by `semitones`,
 * preserving major/minor mode (Spec 003 v1.5.0 FR-24 / D37).
 */
export function transposeMusicalKey(
  key: MusicalKey,
  semitones: number,
): MusicalKey {
  const shift = normalizeSemitoneShift(semitones)
  if (shift === 0) return key

  const isMinor = key.endsWith('m')
  const catalog = isMinor ? MINOR_MUSICAL_KEYS : MAJOR_MUSICAL_KEYS
  const currentIndex = catalog.indexOf(key as never)
  if (currentIndex < 0) return key

  return catalog[(currentIndex + shift) % catalog.length]
}

/**
 * Formats a signed semitone offset for Spanish UI display (`+2`, `-3`, `0`).
 */
export function formatSemitoneOffset(semitones: number): string {
  const value = Math.trunc(semitones)
  if (value > 0) return `+${value}`
  return String(value)
}

export interface ReadingInstrumentStateInput {
  readonly originalInstrument: InstrumentId
  readonly originalCapo: number
  readonly viewInstrument: InstrumentId
  readonly transposeSemitones: number
  readonly hasChords: boolean
}

export interface ReadingInstrumentState {
  /** True when a Guitar sheet with effective capo (`1..11`) and chords is viewed in Piano mode. */
  readonly isCapoAdaptedToPiano: boolean
  /** Capo fret shown in adaptation notices when `isCapoAdaptedToPiano` is true, else `null`. */
  readonly adaptedFromCapo: number | null
  /** Semitone shift added automatically for capo-to-real-pitch piano adaptation (`0` or `1..11`). */
  readonly capoAdaptationSemitones: number
  /** Active capo passed to chord diagrams (`originalCapo` only when original & view are both `'guitar'`, else `0`). */
  readonly effectiveDiagramCapo: number
  /** User's transposition offset gated by `hasChords`. */
  readonly effectiveTransposeSemitones: number
  /** Total semitone shift passed to `ChordSheetReader` and `UsedChordsPanel` (`capoAdaptationSemitones + effectiveTransposeSemitones`). */
  readonly totalDisplaySemitones: number
  /** Effective chromatic shift modulo 12 (`0..11`); when `0`, key arrows like `Am → Am` are suppressed. */
  readonly effectivePitchShiftMod12: number
}

/**
 * Pure multi-instrument reading-state derivation shared by Detail and Editor Read mode
 * (Spec 008 FR-7 / D6 / D12, zero `useEffect`).
 */
export function computeReadingInstrumentState({
  originalInstrument,
  originalCapo,
  viewInstrument,
  transposeSemitones,
  hasChords,
}: ReadingInstrumentStateInput): ReadingInstrumentState {
  const safeCapo =
    originalInstrument === 'guitar' && originalCapo > 0 ? originalCapo : 0
  const capoMod12 = safeCapo % 12
  const isCapoAdaptedToPiano =
    hasChords &&
    originalInstrument === 'guitar' &&
    capoMod12 > 0 &&
    viewInstrument === 'piano'

  const capoAdaptationSemitones = isCapoAdaptedToPiano ? capoMod12 : 0
  const effectiveDiagramCapo =
    originalInstrument === 'guitar' && viewInstrument === 'guitar'
      ? safeCapo
      : 0
  const effectiveTransposeSemitones = hasChords ? transposeSemitones : 0
  const totalDisplaySemitones = hasChords
    ? capoAdaptationSemitones + effectiveTransposeSemitones
    : 0
  const effectivePitchShiftMod12 = normalizeSemitoneShift(totalDisplaySemitones)

  return {
    isCapoAdaptedToPiano,
    adaptedFromCapo: isCapoAdaptedToPiano ? safeCapo : null,
    capoAdaptationSemitones,
    effectiveDiagramCapo,
    effectiveTransposeSemitones,
    totalDisplaySemitones,
    effectivePitchShiftMod12,
  }
}

interface MatchedChordSpan {
  start: number
  end: number
  chord: ParsedChordDisplay
}

function findValidChordSpans(line: string, shift: number): MatchedChordSpan[] {
  const spans: MatchedChordSpan[] = []

  for (const match of line.matchAll(BRACKETED_TOKEN_REGEX)) {
    const rawToken = match[1]
    if (!isValidChordToken(rawToken)) continue

    const originalSymbol = normalizeChordAccidentals(rawToken)
    const symbol =
      shift === 0
        ? originalSymbol
        : transposeChordSymbol(originalSymbol, shift)

    spans.push({
      start: match.index ?? 0,
      end: (match.index ?? 0) + match[0].length,
      chord: { symbol, originalSymbol },
    })
  }

  return spans
}

/**
 * Parses a raw chord sheet document into structured lines for the monospace
 * hybrid ChordPro reader (`ChordSheetReader`, Spec 003 v1.5.0 FR-24 / D36):
 * - Empty lines → `blank`
 * - Standalone `[NonChord]` lines → `section` (with semantic kind)
 * - Lines with only valid `[Chord]` tokens & spaces → `chords-only` (preserving spacing)
 * - Lines mixing `[Chord]` tokens & lyrics → `chord-lyric` (chord floating above its syllable)
 * - Plain text lines → `lyric`
 */
export function parseChordSheetDocument(
  content: string,
  semitones = 0,
): ParsedChordSheetLine[] {
  const normalized = normalizeChordSheetContent(content)
  if (normalized.trim().length === 0) {
    return []
  }

  const shift = normalizeSemitoneShift(semitones)
  const rawLines = normalized.split('\n')

  return rawLines.map((line): ParsedChordSheetLine => {
    if (line.trim().length === 0) {
      return { type: 'blank' }
    }

    const trimmed = line.trim()
    const sectionMatch = STANDALONE_SECTION_REGEX.exec(trimmed)
    if (sectionMatch) {
      const innerLabel = sectionMatch[1].trim()
      if (innerLabel.length > 0 && !isValidChordToken(innerLabel)) {
        return {
          type: 'section',
          label: innerLabel,
          kind: classifySectionKind(innerLabel),
        }
      }
    }

    const chordSpans = findValidChordSpans(line, shift)
    if (chordSpans.length === 0) {
      return { type: 'lyric', text: line }
    }

    // Check whether all characters outside valid chord spans are whitespace
    let cursor = 0
    let isChordsOnly = true
    for (const span of chordSpans) {
      const between = line.slice(cursor, span.start)
      if (between.trim().length > 0) {
        isChordsOnly = false
        break
      }
      cursor = span.end
    }
    if (isChordsOnly && line.slice(cursor).trim().length > 0) {
      isChordsOnly = false
    }

    if (isChordsOnly) {
      const tokens: ChordOnlyToken[] = []
      let pos = 0
      for (const span of chordSpans) {
        if (span.start > pos) {
          tokens.push({ type: 'space', text: line.slice(pos, span.start) })
        }
        tokens.push({ type: 'chord', chord: span.chord })
        pos = span.end
      }
      if (pos < line.length) {
        tokens.push({ type: 'space', text: line.slice(pos) })
      }
      return { type: 'chords-only', tokens }
    }

    // Hybrid ChordPro chord-lyric line: pair each chord with the lyric text immediately following it
    const segments: ChordLyricSegment[] = []
    if (chordSpans[0].start > 0) {
      segments.push({
        chord: null,
        lyric: line.slice(0, chordSpans[0].start),
      })
    }

    for (let i = 0; i < chordSpans.length; i += 1) {
      const current = chordSpans[i]
      const nextStart =
        i + 1 < chordSpans.length ? chordSpans[i + 1].start : line.length
      segments.push({
        chord: current.chord,
        lyric: line.slice(current.end, nextStart),
      })
    }

    return { type: 'chord-lyric', segments }
  })
}
