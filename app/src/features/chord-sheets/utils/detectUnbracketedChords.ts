import { normalizeChordAccidentals } from '@/shared/utils/chordTheory'
import { normalizeChordSheetContent } from './chordSheet.schema'
import { CHORD_SHEET_LIMITS } from './chordSheetConstants'
import { isValidChordToken } from './detectMusicalKey'

export interface UnbracketedChordMatch {
  readonly lineIndex: number
  readonly start: number
  readonly end: number
  readonly symbol: string
}

export interface UnbracketedChordsDetection {
  readonly matches: readonly UnbracketedChordMatch[]
  readonly count: number
  readonly lineCount: number
  readonly uniqueSymbols: readonly string[]
  readonly symbolCounts: Readonly<Record<string, number>>
}

export interface WrapUnbracketedChordsResult {
  readonly nextContent: string
  readonly wrappedCount: number
  readonly lineCount: number
  readonly exceedsLimit: boolean
}

interface RawLine {
  readonly lineIndex: number
  readonly start: number
  readonly text: string
}

interface OutsideSegment {
  readonly start: number
  readonly text: string
}

interface LocalChordSpan {
  readonly start: number
  readonly end: number
  readonly symbol: string
}

type LineKind =
  | 'blank'
  | 'section'
  | 'bracketed-chords-only'
  | 'pure-separators'
  | 'unbracketed-chord-certain'
  | 'single-letter-ambiguous'
  | 'lyric'

interface ClassifiedLine {
  readonly kind: LineKind
  readonly chords: readonly UnbracketedChordMatch[]
}

const SINGLE_LETTER_CHORD_REGEX = /^[A-G]$/
const STANDALONE_SECTION_REGEX = /^\[([^[\]]+)\]$/
const EMPTY_PARENS_REGEX = /\([\s\u200B-\u200D\uFEFF]*\)/
const SEPARATOR_CHAR_REGEX = /[\s\u200B-\u200D\uFEFF]/
const NON_SEPARATOR_CHUNK_REGEX = /[^\s\u200B-\u200D\uFEFF]+/g
const ATOMIC_PURE_SEPARATOR_REGEX =
  /^(?:\|::|::\||\|:|:\||[|\-–—,;/*]+|\(+|\)+)$/
const BALANCED_REPEAT_MARKER_REGEX =
  /^(?:[xX×]\d+|\([xX×]\d+\)|\d+[xX×]|\(\d+[xX×]\))$/
const NO_CHORD_MARKER_REGEX = /^N\.?C\.?$/
const HARD_DELIMITER_REGEX =
  /\|::|::\||\|:|:\||[|–—,;*]|-(?!(?:5|9|11|13)(?![0-9xX×]))/g
const UNICODE_LETTER_REGEX = /\p{L}/u

const EMPTY_DETECTION: UnbracketedChordsDetection = {
  matches: [],
  count: 0,
  lineCount: 0,
  uniqueSymbols: [],
  symbolCounts: {},
}

function splitRawLines(content: string): RawLine[] {
  const lines: RawLine[] = []
  let i = 0
  let lineIndex = 0

  while (i < content.length) {
    const start = i
    while (i < content.length && content[i] !== '\n' && content[i] !== '\r') {
      i += 1
    }
    lines.push({
      lineIndex,
      start,
      text: content.slice(start, i),
    })
    lineIndex += 1

    if (i < content.length) {
      if (content[i] === '\r' && content[i + 1] === '\n') {
        i += 2
      } else {
        i += 1
      }
    }
  }

  return lines
}

function extractOutsideSegments(rawLine: string): {
  segments: OutsideSegment[]
  hasBracketedChord: boolean
} {
  const segments: OutsideSegment[] = []
  let hasBracketedChord = false
  let segStart = 0
  let i = 0

  while (i < rawLine.length) {
    if (rawLine[i] === '[') {
      if (i > segStart) {
        segments.push({
          start: segStart,
          text: rawLine.slice(segStart, i),
        })
      }

      const closeIdx = rawLine.indexOf(']', i + 1)
      if (closeIdx === -1) {
        // Unclosed `[` (e.g. mid-keystroke `[Am`): ignore remainder of line safely.
        segStart = rawLine.length
        break
      }

      const inner = rawLine.slice(i + 1, closeIdx)
      if (
        inner.length > 0 &&
        !SEPARATOR_CHAR_REGEX.test(inner) &&
        isValidChordToken(inner)
      ) {
        hasBracketedChord = true
      }

      i = closeIdx + 1
      segStart = i
    } else {
      i += 1
    }
  }

  if (segStart < rawLine.length) {
    segments.push({
      start: segStart,
      text: rawLine.slice(segStart),
    })
  }

  return { segments, hasBracketedChord }
}

function areOutsideParensValid(segments: readonly OutsideSegment[]): boolean {
  let depth = 0

  for (const segment of segments) {
    if (EMPTY_PARENS_REGEX.test(segment.text)) {
      return false
    }

    for (let i = 0; i < segment.text.length; i += 1) {
      const ch = segment.text[i]
      if (ch === '(') {
        depth += 1
      } else if (ch === ')') {
        depth -= 1
        if (depth < 0) return false
      }
    }
  }

  return depth === 0
}

function stripOuterUnbalancedParens(
  token: string,
  tokenStart: number,
): { start: number; end: number; text: string } {
  let left = 0
  let right = token.length

  while (left < right && token[left] === '(') {
    left += 1
  }

  let openCount = 0
  let closeCount = 0
  for (let i = left; i < right; i += 1) {
    if (token[i] === '(') openCount += 1
    else if (token[i] === ')') closeCount += 1
  }

  while (right > left && token[right - 1] === ')' && closeCount > openCount) {
    right -= 1
    closeCount -= 1
  }

  return {
    start: tokenStart + left,
    end: tokenStart + right,
    text: token.slice(left, right),
  }
}

function validateSubToken(
  sub: string,
  subStart: number,
): { valid: true; chord?: LocalChordSpan; isRepeat?: boolean } | { valid: false } {
  if (sub.length === 0) return { valid: true }
  if (ATOMIC_PURE_SEPARATOR_REGEX.test(sub)) return { valid: true }
  if (BALANCED_REPEAT_MARKER_REGEX.test(sub)) {
    return { valid: true, isRepeat: true }
  }
  if (NO_CHORD_MARKER_REGEX.test(sub)) return { valid: true }
  if (isValidChordToken(sub)) {
    return {
      valid: true,
      chord: { start: subStart, end: subStart + sub.length, symbol: sub },
    }
  }

  const stripped = stripOuterUnbalancedParens(sub, subStart)
  if (stripped.text.length === 0 || stripped.text === sub) {
    return { valid: false }
  }

  if (BALANCED_REPEAT_MARKER_REGEX.test(stripped.text)) {
    return { valid: true, isRepeat: true }
  }
  if (NO_CHORD_MARKER_REGEX.test(stripped.text)) {
    return { valid: true }
  }
  if (isValidChordToken(stripped.text)) {
    return {
      valid: true,
      chord: {
        start: stripped.start,
        end: stripped.end,
        symbol: stripped.text,
      },
    }
  }

  return { valid: false }
}

function analyzeChunk(
  chunk: string,
  chunkStart: number,
):
  | { valid: true; chords: LocalChordSpan[]; hasRepeat: boolean }
  | { valid: false } {
  if (ATOMIC_PURE_SEPARATOR_REGEX.test(chunk)) {
    return { valid: true, chords: [], hasRepeat: false }
  }
  if (BALANCED_REPEAT_MARKER_REGEX.test(chunk)) {
    return { valid: true, chords: [], hasRepeat: true }
  }
  if (NO_CHORD_MARKER_REGEX.test(chunk)) {
    return { valid: true, chords: [], hasRepeat: false }
  }
  if (isValidChordToken(chunk)) {
    return {
      valid: true,
      chords: [{ start: chunkStart, end: chunkStart + chunk.length, symbol: chunk }],
      hasRepeat: false,
    }
  }

  const chords: LocalChordSpan[] = []
  let hasRepeat = false
  let cursor = 0
  HARD_DELIMITER_REGEX.lastIndex = 0

  for (const delimMatch of chunk.matchAll(HARD_DELIMITER_REGEX)) {
    const delimStart = delimMatch.index ?? 0
    if (delimStart > cursor) {
      const subResult = validateSubToken(
        chunk.slice(cursor, delimStart),
        chunkStart + cursor,
      )
      if (!subResult.valid) return { valid: false }
      if (subResult.chord) chords.push(subResult.chord)
      if (subResult.isRepeat) hasRepeat = true
    }
    cursor = delimStart + delimMatch[0].length
  }

  if (cursor < chunk.length) {
    const subResult = validateSubToken(chunk.slice(cursor), chunkStart + cursor)
    if (!subResult.valid) return { valid: false }
    if (subResult.chord) chords.push(subResult.chord)
    if (subResult.isRepeat) hasRepeat = true
  }

  return { valid: true, chords, hasRepeat }
}

function classifyLine(line: RawLine): ClassifiedLine {
  const withoutSeparators = line.text.replace(/[\s\u200B-\u200D\uFEFF]/g, '')
  if (withoutSeparators.length === 0) {
    return { kind: 'blank', chords: [] }
  }

  const trimmed = line.text.trim()
  const sectionMatch = STANDALONE_SECTION_REGEX.exec(trimmed)
  if (sectionMatch) {
    const innerLabel = sectionMatch[1].trim()
    if (innerLabel.length > 0 && !isValidChordToken(innerLabel)) {
      return { kind: 'section', chords: [] }
    }
  }

  const { segments, hasBracketedChord } = extractOutsideSegments(line.text)
  let allOutsideValid = areOutsideParensValid(segments)
  const localChords: LocalChordSpan[] = []
  let hasExplicitRepeatMarker = false

  if (allOutsideValid) {
    for (const segment of segments) {
      NON_SEPARATOR_CHUNK_REGEX.lastIndex = 0
      for (const chunkMatch of segment.text.matchAll(NON_SEPARATOR_CHUNK_REGEX)) {
        const chunkText = chunkMatch[0]
        const chunkOffset = segment.start + (chunkMatch.index ?? 0)
        const result = analyzeChunk(chunkText, chunkOffset)
        if (!result.valid) {
          allOutsideValid = false
          break
        }
        if (result.hasRepeat) hasExplicitRepeatMarker = true
        for (const chord of result.chords) {
          localChords.push(chord)
        }
      }
      if (!allOutsideValid) break
    }
  }

  if (allOutsideValid) {
    if (localChords.length > 0) {
      const matches: UnbracketedChordMatch[] = localChords.map((chord) => ({
        lineIndex: line.lineIndex,
        start: line.start + chord.start,
        end: line.start + chord.end,
        symbol: chord.symbol,
      }))

      const isBareSingleLetter =
        matches.length === 1 &&
        !hasBracketedChord &&
        !hasExplicitRepeatMarker &&
        SINGLE_LETTER_CHORD_REGEX.test(matches[0].symbol)

      return {
        kind: isBareSingleLetter
          ? 'single-letter-ambiguous'
          : 'unbracketed-chord-certain',
        chords: matches,
      }
    }

    if (hasBracketedChord) {
      return { kind: 'bracketed-chords-only', chords: [] }
    }

    return { kind: 'pure-separators', chords: [] }
  }

  const hasAlphabeticOutsideText = segments.some((segment) =>
    UNICODE_LETTER_REGEX.test(segment.text),
  )

  return {
    kind: hasAlphabeticOutsideText ? 'lyric' : 'pure-separators',
    chords: [],
  }
}

/**
 * Pure two-pass linear-time detector for unbracketed American chord symbols written
 * on chord lines (Spec 011 v1.2.3 FR-1):
 * - Preserves exact raw character offsets across `\n`, `\r\n`, and standalone `\r`.
 * - Completely ignores text inside `[...]` and trailing text after an unclosed `[`.
 * - Rejects lines with lyric words, orphan `]`, empty `()`, unbalanced parens,
 *   bare `:`, unspaced non-bass `/`, prose punctuation (`.`, `?`, `!`), and `Am(x2)`.
 * - Disambiguates bare single-letter lines (`A`–`G`) via immediate `'lyric'`
 *   lookahead or explicit repeat marker (`A (x2)`).
 */
export function detectUnbracketedChords(
  content: string,
): UnbracketedChordsDetection {
  if (content.length === 0) return EMPTY_DETECTION

  const rawLines = splitRawLines(content)
  if (rawLines.length === 0) return EMPTY_DETECTION

  const classified = rawLines.map(classifyLine)
  const matches: UnbracketedChordMatch[] = []
  const lineIndices = new Set<number>()
  const uniqueSymbols: string[] = []
  const symbolCounts: Record<string, number> = {}

  for (let i = 0; i < classified.length; i += 1) {
    const entry = classified[i]
    const shouldInclude =
      entry.kind === 'unbracketed-chord-certain' ||
      (entry.kind === 'single-letter-ambiguous' &&
        classified[i + 1]?.kind === 'lyric')

    if (!shouldInclude) continue

    for (const match of entry.chords) {
      matches.push(match)
      lineIndices.add(match.lineIndex)
      const normalizedKey = normalizeChordAccidentals(match.symbol)
      if (symbolCounts[normalizedKey] === undefined) {
        symbolCounts[normalizedKey] = 1
        uniqueSymbols.push(match.symbol)
      } else {
        symbolCounts[normalizedKey] += 1
      }
    }
  }

  if (matches.length === 0) return EMPTY_DETECTION

  return {
    matches,
    count: matches.length,
    lineCount: lineIndices.size,
    uniqueSymbols,
    symbolCounts,
  }
}

/**
 * Wraps every detected unbracketed chord in `[...]` at its exact raw offset while
 * preserving whitespace, separators, line endings, bracketed tokens, and lyrics
 * byte-for-byte, enforcing `maxLength` without silent truncation (Spec 011 FR-2).
 */
export function wrapUnbracketedChords(
  content: string,
  maxLength: number = CHORD_SHEET_LIMITS.contentMax,
): WrapUnbracketedChordsResult {
  const detection = detectUnbracketedChords(content)
  if (detection.count === 0) {
    return {
      nextContent: content,
      wrappedCount: 0,
      lineCount: 0,
      exceedsLimit: false,
    }
  }

  const parts: string[] = []
  let cursor = 0
  for (const match of detection.matches) {
    parts.push(content.slice(cursor, match.start), '[', match.symbol, ']')
    cursor = match.end
  }
  parts.push(content.slice(cursor))

  const nextContent = parts.join('')
  if (normalizeChordSheetContent(nextContent).length > maxLength) {
    return {
      nextContent: content,
      wrappedCount: 0,
      lineCount: 0,
      exceedsLimit: true,
    }
  }

  return {
    nextContent,
    wrappedCount: detection.count,
    lineCount: detection.lineCount,
    exceedsLimit: false,
  }
}

/**
 * Formats up to `maxSymbols` unique detected chord symbols for compact banner/dialog
 * previews (e.g. `"Am, G, C, F"` or `"Am, G, C, F…"` when truncated).
 */
export function formatUnbracketedChordsPreview(
  uniqueSymbols: readonly string[],
  maxSymbols = 4,
): string {
  if (uniqueSymbols.length <= maxSymbols) {
    return uniqueSymbols.join(', ')
  }
  return `${uniqueSymbols.slice(0, maxSymbols).join(', ')}…`
}

/**
 * Returns `true` when every currently detected normalized chord symbol is covered
 * by the session-dismissed multiset `dismissedCounts` (Spec 011 FR-4).
 */
export function isUnbracketedDetectionDismissed(
  detection: UnbracketedChordsDetection,
  dismissedCounts: Readonly<Record<string, number>> | null,
): boolean {
  if (dismissedCounts === null || detection.count === 0) return false

  for (const [symbol, count] of Object.entries(detection.symbolCounts)) {
    if (count > (dismissedCounts[symbol] ?? 0)) {
      return false
    }
  }

  return true
}
