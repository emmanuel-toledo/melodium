import {
  normalizeChordAccidentals,
  resolveChordDiagram,
} from '@/shared/utils/chordCatalog'
import type { UsedChordItem } from '../interfaces/chordSheet.interface'
import type { InstrumentId } from '../types/chordSheet.type'
import { normalizeChordSheetContent } from './chordSheet.schema'
import { CHORD_SHEET_LIMITS } from './chordSheetConstants'
import { extractChordTokens } from './detectMusicalKey'

/**
 * Extracts unique written chord symbols from `content` in order of first
 * appearance (deduplicating after Unicode accidental normalization while
 * preserving the musician's written spelling, e.g. `Bb`) without resolving
 * fretboard diagrams — optimized for list/table row previews (Spec 005 FR-4).
 */
export function extractUsedChordSymbols(content: string): string[] {
  const tokens = extractChordTokens(content)
  const seen = new Set<string>()
  const result: string[] = []

  for (const rawToken of tokens) {
    const symbol = normalizeChordAccidentals(rawToken)
    if (seen.has(symbol)) continue
    seen.add(symbol)
    result.push(symbol)
  }

  return result
}

/**
 * Extracts unique written chord symbols from `content` in order of first
 * appearance and resolves each symbol to its active instrument diagram
 * (Spec 003 FR-21, Spec 008 FR-2).
 */
export function extractUsedChords(
  content: string,
  instrument: InstrumentId = 'guitar',
): UsedChordItem[] {
  return extractUsedChordSymbols(content).map((symbol) => ({
    symbol,
    resolved: resolveChordDiagram(symbol, instrument),
  }))
}

export interface InsertChordResult {
  nextText: string
  nextCaret: number
  inserted: boolean
}

/**
 * Pure cursor-aware bracketed chord insertion helper (Spec 003 FR-19 / D28 / D31 / EC-34).
 * - Wraps `chordSymbol` in brackets (`[Am]`) so it is immediately recognized by the parser.
 * - Replaces selected text when `selectionStart !== selectionEnd`.
 * - Adds smart surrounding spaces so consecutive clicks build clean chord lines.
 * - Enforces `maxLength` (50,000) without silent truncation.
 */
export function insertChordIntoText(
  text: string,
  chordSymbol: string,
  selectionStart: number,
  selectionEnd: number,
  maxLength: number = CHORD_SHEET_LIMITS.contentMax,
): InsertChordResult {
  const safeStart = Math.max(0, Math.min(selectionStart, text.length))
  const safeEnd = Math.max(safeStart, Math.min(selectionEnd, text.length))

  const before = text.slice(0, safeStart)
  const after = text.slice(safeEnd)

  const needsLeadingSpace = before.length > 0 && !/\s$/.test(before)
  const needsTrailingSpace = after.length === 0 || !/^\s/.test(after)

  const prefix = needsLeadingSpace ? ' ' : ''
  const suffix = needsTrailingSpace ? ' ' : ''
  const snippet = `${prefix}[${chordSymbol}]${suffix}`

  const nextText = `${before}${snippet}${after}`
  if (normalizeChordSheetContent(nextText).length > maxLength) {
    return {
      nextText: text,
      nextCaret: safeEnd,
      inserted: false,
    }
  }

  const nextCaret = before.length + snippet.length
  return {
    nextText,
    nextCaret,
    inserted: true,
  }
}
