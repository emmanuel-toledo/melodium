import type {
  ChordLibraryFilterState,
  ChordQualityId,
  ChordQualityOption,
} from '../interfaces/chordDiagram.interface'
import type { MajorMusicalKey } from '../types/chordSheet.type'
import { MAJOR_MUSICAL_KEYS } from './chordSheetConstants'

export const CHORD_QUALITIES: readonly ChordQualityOption[] = [
  { id: 'major', suffix: '', label: 'Mayor' },
  { id: 'minor', suffix: 'm', label: 'Menor' },
  { id: '7', suffix: '7', label: 'Séptima (7)' },
  { id: 'maj7', suffix: 'maj7', label: 'Mayor 7 (maj7)' },
  { id: 'm7', suffix: 'm7', label: 'Menor 7 (m7)' },
  { id: 'sus2', suffix: 'sus2', label: 'Sus2' },
  { id: 'sus4', suffix: 'sus4', label: 'Sus4' },
  { id: 'dim', suffix: 'dim', label: 'Disminuido (dim)' },
  { id: 'aug', suffix: 'aug', label: 'Aumentado (aug)' },
  { id: 'add9', suffix: 'add9', label: 'Add9' },
  { id: '5', suffix: '5', label: 'Quinta (5)' },
] as const

export const QUALITY_SUFFIX: Record<ChordQualityId, string> = {
  major: '',
  minor: 'm',
  '7': '7',
  maj7: 'maj7',
  m7: 'm7',
  sus2: 'sus2',
  sus4: 'sus4',
  dim: 'dim',
  aug: 'aug',
  add9: 'add9',
  '5': '5',
}

export const NOTE_TO_SEMITONE: Record<string, number> = {
  C: 0,
  'B#': 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  Fb: 4,
  F: 5,
  'E#': 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
  Cb: 11,
}

/** Exact quality aliases mapped cleanly into the 11 canonical qualities (EC-31 / D25). */
export const QUALITY_ALIAS_MAP: Record<string, ChordQualityId> = {
  '': 'major',
  maj: 'major',
  M: 'major',
  m: 'minor',
  min: 'minor',
  '7': '7',
  maj7: 'maj7',
  M7: 'maj7',
  m7: 'm7',
  min7: 'm7',
  sus2: 'sus2',
  sus4: 'sus4',
  sus: 'sus4',
  dim: 'dim',
  '°': 'dim',
  aug: 'aug',
  '+': 'aug',
  add9: 'add9',
  '(add9)': 'add9',
  '5': '5',
}

export const CHORD_PARTS_REGEX =
  /^([A-G])([#b♯♭])?(.*?)(?:\/([A-G][#b♯♭]?))?$/

/** Default local filter state for the chord library panel. */
export const DEFAULT_CHORD_LIBRARY_FILTERS: ChordLibraryFilterState = {
  query: '',
  root: 'all',
  quality: 'all',
}

/** Normalizes Unicode accidentals (`♯` → `#`, `♭` → `b`). */
export function normalizeChordAccidentals(symbol: string): string {
  return symbol.trim().replace(/♯/g, '#').replace(/♭/g, 'b')
}

export function toCanonicalRoot(rawNote: string): MajorMusicalKey | null {
  const normalized = normalizeChordAccidentals(rawNote)
  const semitone = NOTE_TO_SEMITONE[normalized]
  if (semitone === undefined) return null
  return MAJOR_MUSICAL_KEYS[semitone]
}

export interface ParsedCanonicalChordParts {
  readonly canonicalRoot: MajorMusicalKey
  readonly rootSemitone: number
  readonly canonicalQuality: ChordQualityId
  readonly baseCanonicalSymbol: string
  readonly slashBass: MajorMusicalKey | null
  readonly slashBassSemitone: number | null
}

/**
 * Parses a raw chord symbol into canonical root, quality, base symbol, and optional
 * slash bass note (normalizing enharmonic flats, Unicode accidentals, and aliases).
 */
export function parseCanonicalChordParts(
  rawSymbol: string,
): ParsedCanonicalChordParts | null {
  const normalized = normalizeChordAccidentals(rawSymbol)
  const match = CHORD_PARTS_REGEX.exec(normalized)
  if (!match) return null

  const canonicalRoot = toCanonicalRoot(`${match[1]}${match[2] ?? ''}`)
  if (!canonicalRoot) return null

  const rawQuality = match[3] ?? ''
  const canonicalQuality = QUALITY_ALIAS_MAP[rawQuality]
  if (!canonicalQuality) return null

  const rawBass = match[4]
  let slashBass: MajorMusicalKey | null = null
  let slashBassSemitone: number | null = null

  if (rawBass) {
    slashBass = toCanonicalRoot(rawBass)
    if (!slashBass) return null
    slashBassSemitone = NOTE_TO_SEMITONE[slashBass]
  }

  return {
    canonicalRoot,
    rootSemitone: NOTE_TO_SEMITONE[canonicalRoot],
    canonicalQuality,
    baseCanonicalSymbol: `${canonicalRoot}${QUALITY_SUFFIX[canonicalQuality]}`,
    slashBass,
    slashBassSemitone,
  }
}

/**
 * Transposes a chord symbol by `+semitones` (e.g. capo fret `0..12`) into
 * canonical sharp notation, shifting both root and optional slash bass.
 */
export function transposeChordSymbol(
  rawSymbol: string,
  semitones: number,
): string {
  const normalized = normalizeChordAccidentals(rawSymbol)
  const shift = ((semitones % 12) + 12) % 12
  if (shift === 0) return normalized

  const match = CHORD_PARTS_REGEX.exec(normalized)
  if (!match) return normalized

  const rootSemitone = NOTE_TO_SEMITONE[`${match[1]}${match[2] ?? ''}`]
  if (rootSemitone === undefined) return normalized

  const nextRoot = MAJOR_MUSICAL_KEYS[(rootSemitone + shift) % 12]
  const qualityPart = match[3] ?? ''
  const rawBass = match[4]

  if (rawBass) {
    const bassSemitone = NOTE_TO_SEMITONE[rawBass]
    if (bassSemitone !== undefined) {
      const nextBass = MAJOR_MUSICAL_KEYS[(bassSemitone + shift) % 12]
      return `${nextRoot}${qualityPart}/${nextBass}`
    }
  }

  return `${nextRoot}${qualityPart}`
}
