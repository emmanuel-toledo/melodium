import {
  MAJOR_MUSICAL_KEYS,
  SPANISH_ENHARMONIC_SHARP_NAMES,
  SPANISH_FLAT_NOTE_NAMES,
  SPANISH_NOTE_NAMES,
} from '@/shared/constants/instruments'
import type {
  ChordLibraryFilterState,
  ChordQualityOption,
  ChordTheoryInfo,
  ChordTheoryInterval,
  ChordTheorySlashBass,
} from '@/shared/interfaces/chordDiagram.interface'
import type { ChordQualityId, MajorMusicalKey } from '@/shared/types/music.type'

/**
 * Canonical 11 Melodium chord qualities with harmonic-degree `theoryIntervals`
 * aligned 1:1 with `formulaLabels` (`Spec 009 FR-6`).
 * Note: `add9` uses `[0, 4, 7, 2]` (`1, 3, 5, 9`) independently of `PIANO_CHORD_INTERVALS.add9` (`[0, 2, 4, 7]`).
 */
export const CHORD_QUALITIES: readonly ChordQualityOption[] = [
  {
    id: 'major',
    suffix: '',
    label: 'Mayor',
    theoryIntervals: [0, 4, 7],
    formulaLabels: ['1', '3', '5'],
    spanishName: 'mayor',
  },
  {
    id: 'minor',
    suffix: 'm',
    label: 'Menor',
    theoryIntervals: [0, 3, 7],
    formulaLabels: ['1', 'b3', '5'],
    spanishName: 'menor',
  },
  {
    id: '7',
    suffix: '7',
    label: 'Séptima (7)',
    theoryIntervals: [0, 4, 7, 10],
    formulaLabels: ['1', '3', '5', 'b7'],
    spanishName: 'séptima dominante',
  },
  {
    id: 'maj7',
    suffix: 'maj7',
    label: 'Mayor 7 (maj7)',
    theoryIntervals: [0, 4, 7, 11],
    formulaLabels: ['1', '3', '5', '7'],
    spanishName: 'mayor 7',
  },
  {
    id: 'm7',
    suffix: 'm7',
    label: 'Menor 7 (m7)',
    theoryIntervals: [0, 3, 7, 10],
    formulaLabels: ['1', 'b3', '5', 'b7'],
    spanishName: 'menor 7',
  },
  {
    id: 'sus2',
    suffix: 'sus2',
    label: 'Sus2',
    theoryIntervals: [0, 2, 7],
    formulaLabels: ['1', '2', '5'],
    spanishName: 'suspendido 2',
  },
  {
    id: 'sus4',
    suffix: 'sus4',
    label: 'Sus4',
    theoryIntervals: [0, 5, 7],
    formulaLabels: ['1', '4', '5'],
    spanishName: 'suspendido 4',
  },
  {
    id: 'dim',
    suffix: 'dim',
    label: 'Disminuido (dim)',
    theoryIntervals: [0, 3, 6],
    formulaLabels: ['1', 'b3', 'b5'],
    spanishName: 'disminuido',
  },
  {
    id: 'aug',
    suffix: 'aug',
    label: 'Aumentado (aug)',
    theoryIntervals: [0, 4, 8],
    formulaLabels: ['1', '3', '#5'],
    spanishName: 'aumentado',
  },
  {
    id: 'add9',
    suffix: 'add9',
    label: 'Add9',
    theoryIntervals: [0, 4, 7, 2],
    formulaLabels: ['1', '3', '5', '9'],
    spanishName: 'con novena añadida',
  },
  {
    id: '5',
    suffix: '5',
    label: 'Quinta (5)',
    theoryIntervals: [0, 7],
    formulaLabels: ['1', '5'],
    spanishName: 'quinta (power chord)',
  },
] as const

const CHORD_QUALITY_BY_ID: Readonly<
  Record<ChordQualityId, ChordQualityOption>
> = Object.fromEntries(
  CHORD_QUALITIES.map((option) => [option.id, option]),
) as Readonly<Record<ChordQualityId, ChordQualityOption>>

export const DEGREE_SPANISH_NAMES: Readonly<Record<string, string>> = {
  '1': 'Tónica',
  '2': 'Segunda mayor',
  b3: 'Tercera menor',
  '3': 'Tercera mayor',
  '4': 'Cuarta justa',
  b5: 'Quinta disminuida',
  '5': 'Quinta justa',
  '#5': 'Quinta aumentada',
  b7: 'Séptima menor',
  '7': 'Séptima mayor',
  '9': 'Novena mayor',
} as const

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

const FLEXIBLE_CHORD_PARTS_REGEX =
  /^([A-Ga-g])([#b♯♭])?(.*?)(?:\/([A-Ga-g])([#b♯♭])?)?$/

const TRANSPOSE_PAREN_ITEM =
  '(?:[#b♯♭+-](?:5|9|11|13)|add(?:2|4|9|11|13)|sus[24]?|no[35]|alt|(?:maj|Maj|M)(?:7|9|11|13)?|(?:5|6|7|9|11|13))'
const TRANSPOSE_PAREN_GROUP = `\\(${TRANSPOSE_PAREN_ITEM}(?:,?${TRANSPOSE_PAREN_ITEM})*\\)`
const TRANSPOSE_TRIAD_MOD = `(?:sus[24]?|add(?:2|4|9|11|13)|no[35]|${TRANSPOSE_PAREN_GROUP}|[#b♯♭](?:5|9|11|13))`
const TRANSPOSE_EXT_MOD = `(?:sus[24]?|add(?:2|4|9|11|13)|no[35]|alt|${TRANSPOSE_PAREN_GROUP}|[#b♯♭-](?:5|9|11|13)|\\+(?:5|9|11|13)?)`

/**
 * Strict chord-suffix grammar for `transposeChordSymbol` accepting all standard
 * harmonic qualities, `6/9`, minor-major 7ths, compound extensions, and
 * parenthesized tensions while rejecting arbitrary words (`"bad"`, `"apple"`),
 * malformed slashes (`"C/G/B"`, `"G/"`), and nonsensical suffixes (`"Cm5"`).
 */
const TRANSPOSE_QUALITY_REGEX = new RegExp(
  `^(?:${[
    '5',
    `(?:m|min)(?:Maj|maj|M)(?:13|11|9|7)${TRANSPOSE_EXT_MOD}*`,
    `(?:m(?!aj|Maj)|min|maj|Maj|M)?6\\/9${TRANSPOSE_EXT_MOD}*`,
    `(?:m(?!aj|Maj)|min|maj|Maj|M|dim|°|ø|aug|\\+)?(?:13|11|9|7|6)${TRANSPOSE_EXT_MOD}*`,
    `(?:m(?!aj|Maj)|min|maj|Maj|M|dim|°|ø|aug|\\+)?${TRANSPOSE_TRIAD_MOD}*`,
  ].join('|')})$`,
)

/** Default local filter state for chord libraries. */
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
  if (!normalized) return null
  const formatted = `${normalized[0].toUpperCase()}${normalized.slice(1)}`
  if (!Object.hasOwn(NOTE_TO_SEMITONE, formatted)) return null
  const semitone = NOTE_TO_SEMITONE[formatted]
  return MAJOR_MUSICAL_KEYS[semitone]
}

/** Formats a single note symbol into Spanish preserving flat spelling (`Bb` → `Si♭`). */
export function formatSpanishNoteName(rawNote: string): string {
  const normalized = normalizeChordAccidentals(rawNote)
  if (!normalized) return ''
  const formatted = `${normalized[0].toUpperCase()}${normalized.slice(1)}`

  if (Object.hasOwn(SPANISH_FLAT_NOTE_NAMES, formatted)) {
    return SPANISH_FLAT_NOTE_NAMES[formatted]
  }
  if (Object.hasOwn(SPANISH_ENHARMONIC_SHARP_NAMES, formatted)) {
    return SPANISH_ENHARMONIC_SHARP_NAMES[formatted]
  }
  const canonical = toCanonicalRoot(formatted)
  return canonical ? SPANISH_NOTE_NAMES[canonical] : formatted
}

export interface ParsedCanonicalChordParts {
  /** Written root note with clean uppercase letter (`'Bb'`, `'F#'`, `'C'`). */
  readonly writtenRoot: string
  readonly canonicalRoot: MajorMusicalKey
  readonly rootSemitone: number
  readonly canonicalQuality: ChordQualityId
  readonly baseCanonicalSymbol: string
  /** Display base symbol preserving written root spelling (`'Bb'`, `'Bbm7'`, `'G'`). */
  readonly baseDisplaySymbol: string
  readonly slashBass: MajorMusicalKey | null
  /** Written slash bass note with clean uppercase letter (`'Db'`, `'B'`), or `null`. */
  readonly writtenSlashBass: string | null
  readonly slashBassSemitone: number | null
}

function resolveQualityAlias(rawQuality: string): ChordQualityId | null {
  if (Object.hasOwn(QUALITY_ALIAS_MAP, rawQuality)) {
    return QUALITY_ALIAS_MAP[rawQuality]
  }
  const lower = rawQuality.toLowerCase()
  if (Object.hasOwn(QUALITY_ALIAS_MAP, lower)) {
    return QUALITY_ALIAS_MAP[lower]
  }
  return null
}

/**
 * Parses a raw chord symbol into canonical root, quality, base symbol, and optional
 * slash bass note (normalizing enharmonic flats, Unicode accidentals, lowercase mobile
 * root/bass letters such as `g/b` or `bb/d`, and exact quality aliases while preserving
 * `M` vs `m` distinction for `CM7` vs `Cm7`).
 */
export function parseCanonicalChordParts(
  rawSymbol: string,
): ParsedCanonicalChordParts | null {
  const normalized = normalizeChordAccidentals(rawSymbol)
  if (!normalized) return null

  const match = FLEXIBLE_CHORD_PARTS_REGEX.exec(normalized)
  if (!match) return null

  const writtenRoot = `${match[1].toUpperCase()}${match[2] ?? ''}`
  const canonicalRoot = toCanonicalRoot(writtenRoot)
  if (!canonicalRoot) return null

  const rawQuality = match[3] ?? ''
  // Reject partial/malformed trailing slash such as `"G/"` or `"G/1"`.
  if (rawQuality.includes('/')) return null

  const canonicalQuality = resolveQualityAlias(rawQuality)
  if (!canonicalQuality) return null

  const rawBassLetter = match[4]
  const rawBassAccidental = match[5] ?? ''
  let slashBass: MajorMusicalKey | null = null
  let writtenSlashBass: string | null = null
  let slashBassSemitone: number | null = null

  if (rawBassLetter) {
    writtenSlashBass = `${rawBassLetter.toUpperCase()}${rawBassAccidental}`
    slashBass = toCanonicalRoot(writtenSlashBass)
    if (!slashBass) return null
    slashBassSemitone = NOTE_TO_SEMITONE[slashBass]
  }

  const suffix = QUALITY_SUFFIX[canonicalQuality]
  return {
    writtenRoot,
    canonicalRoot,
    rootSemitone: NOTE_TO_SEMITONE[canonicalRoot],
    canonicalQuality,
    baseCanonicalSymbol: `${canonicalRoot}${suffix}`,
    baseDisplaySymbol: `${writtenRoot}${suffix}`,
    slashBass,
    writtenSlashBass,
    slashBassSemitone,
  }
}

/**
 * Computes complete music theory metadata for a chord symbol (`Spec 009 FR-6`):
 * - Preserves flat root/bass spelling in `displaySymbol` and `spanishFullName` (`Bb` → `"Si♭ mayor"`).
 * - Exposes canonical `#` notes and exact harmonic intervals (`add9` → `1, 3, 5, 9`).
 * - Classifies slash bass notes as chord-tone inversions (`3ª`, `5ª`, ...) vs external bass.
 */
export function getChordTheoryInfo(rawSymbol: string): ChordTheoryInfo | null {
  const parsed = parseCanonicalChordParts(rawSymbol)
  if (!parsed) return null

  const qualityOption = CHORD_QUALITY_BY_ID[parsed.canonicalQuality]
  const intervals: ChordTheoryInterval[] = qualityOption.theoryIntervals.map(
    (semitoneOffset, index) => {
      const degree = qualityOption.formulaLabels[index]
      const note = MAJOR_MUSICAL_KEYS[(parsed.rootSemitone + semitoneOffset) % 12]
      return {
        degree,
        semitone: semitoneOffset,
        note,
        spanishName: DEGREE_SPANISH_NAMES[degree] ?? degree,
        isRoot: semitoneOffset === 0,
      }
    },
  )

  const notes: readonly MajorMusicalKey[] = intervals.map((item) => item.note)

  const hasDistinctSlash =
    parsed.slashBass !== null &&
    parsed.writtenSlashBass !== null &&
    parsed.slashBassSemitone !== null &&
    parsed.slashBassSemitone !== parsed.rootSemitone

  let slashBass: ChordTheorySlashBass | null = null
  if (hasDistinctSlash && parsed.slashBass && parsed.writtenSlashBass) {
    const matchingInterval = intervals.find(
      (item) => item.note === parsed.slashBass,
    )
    slashBass = {
      displayNote: parsed.writtenSlashBass,
      canonicalNote: parsed.slashBass,
      spanishNoteName: formatSpanishNoteName(parsed.writtenSlashBass),
      matchingDegree: matchingInterval ? matchingInterval.degree : null,
    }
  }

  const displaySymbol = slashBass
    ? `${parsed.baseDisplaySymbol}/${slashBass.displayNote}`
    : parsed.baseDisplaySymbol
  const canonicalSymbol = slashBass
    ? `${parsed.baseCanonicalSymbol}/${slashBass.canonicalNote}`
    : parsed.baseCanonicalSymbol

  const rootSpanish = formatSpanishNoteName(parsed.writtenRoot)
  const baseSpanishName = `${rootSpanish} ${qualityOption.spanishName}`
  const spanishFullName = slashBass
    ? `${baseSpanishName} con bajo en ${slashBass.spanishNoteName}`
    : baseSpanishName

  return {
    displaySymbol,
    canonicalSymbol,
    isEnharmonicAlias: displaySymbol !== canonicalSymbol,
    root: parsed.canonicalRoot,
    quality: parsed.canonicalQuality,
    spanishFullName,
    notes,
    intervals,
    slashBass,
  }
}

/**
 * Transposes a chord symbol by `+semitones` (e.g. capo fret `0..12`) into
 * canonical sharp notation, shifting both root and optional slash bass.
 * Accepts lowercase root/bass letters and `6/9` chords, rejects non-chord words
 * and malformed slashes, and guards against non-finite semitone inputs.
 */
export function transposeChordSymbol(
  rawSymbol: string,
  semitones: number,
): string {
  const normalized = normalizeChordAccidentals(rawSymbol)
  if (!normalized || !Number.isFinite(semitones)) return normalized

  const shift = ((Math.trunc(semitones) % 12) + 12) % 12
  const match = FLEXIBLE_CHORD_PARTS_REGEX.exec(normalized)
  if (!match) return normalized

  const qualityPart = match[3] ?? ''
  if (!TRANSPOSE_QUALITY_REGEX.test(qualityPart)) return normalized

  const rootKey = `${match[1].toUpperCase()}${match[2] ?? ''}`
  if (!Object.hasOwn(NOTE_TO_SEMITONE, rootKey)) return normalized
  const rootSemitone = NOTE_TO_SEMITONE[rootKey]
  const nextRoot = MAJOR_MUSICAL_KEYS[(rootSemitone + shift) % 12]

  const rawBassLetter = match[4]
  const rawBassAccidental = match[5] ?? ''
  if (rawBassLetter) {
    const bassKey = `${rawBassLetter.toUpperCase()}${rawBassAccidental}`
    if (!Object.hasOwn(NOTE_TO_SEMITONE, bassKey)) return normalized
    const bassSemitone = NOTE_TO_SEMITONE[bassKey]
    const nextBass = MAJOR_MUSICAL_KEYS[(bassSemitone + shift) % 12]
    return `${nextRoot}${qualityPart}/${nextBass}`
  }

  return `${nextRoot}${qualityPart}`
}
