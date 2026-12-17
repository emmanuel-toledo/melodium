import type { MusicalKey } from '../types/chordSheet.type'
import {
  MAJOR_MUSICAL_KEYS,
  MINOR_MUSICAL_KEYS,
  MUSICAL_KEYS,
} from './chordSheetConstants'

type ChordQuality = 'major' | 'minor' | 'dim' | 'neutral'

interface ParsedChord {
  root: number // 0 (C) .. 11 (B)
  quality: ChordQuality
  isDominant7: boolean
  isHalfDim: boolean
}

const NOTE_TO_SEMITONE: Record<string, number> = {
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

const CHORD_PAREN_ITEM =
  '(?:[#b♯♭+-](?:5|9|11|13)|add(?:2|4|9|11|13)|sus[24]?|no[35]|alt|(?:maj|Maj|M)(?:7|9|11|13)?|(?:5|6|7|9|11|13))'
const CHORD_PAREN_GROUP = `\\(${CHORD_PAREN_ITEM}(?:,?${CHORD_PAREN_ITEM})*\\)`
const CHORD_TRIAD_MOD = `(?:sus[24]?|add(?:2|4|9|11|13)|no[35]|${CHORD_PAREN_GROUP}|[#b♯♭](?:5|9|11|13))`
const CHORD_EXT_MOD = `(?:sus[24]?|add(?:2|4|9|11|13)|no[35]|alt|${CHORD_PAREN_GROUP}|[#b♯♭-](?:5|9|11|13)|\\+(?:5|9|11|13)?)`

const CHORD_SUFFIX_BRANCHES = [
  '5',
  `(?:m|min)(?:Maj|maj|M)(?:13|11|9|7)${CHORD_EXT_MOD}*`,
  `(?:m(?!aj|Maj)|min|maj|M)?6\\/9${CHORD_EXT_MOD}*`,
  `(?:m(?!aj|Maj)|min|maj|M|dim|°|ø|aug|\\+)?(?:13|11|9|7|6)${CHORD_EXT_MOD}*`,
  `(?:m(?!aj|Maj)|min|maj|dim|°|ø|aug|\\+)?${CHORD_TRIAD_MOD}*`,
].join('|')

const MINOR_MAJOR_PREFIX_REGEX = /^(?:m|min)(?:Maj|maj|M)/
const SUFFIX_PARTS_REGEX =
  /^(m(?!aj|Maj)|min|maj|M(?=\d)|dim|°|ø|aug|\+)?(6\/9|13|11|9|7|6)?(.*)$/

/**
 * Case-sensitive American chord symbol regex supporting `#`/`b`/`♯`/`♭`,
 * standard harmonic qualities (`m`, `min`, `maj`, `M7`+, `mMaj7`, `dim`, `°`,
 * `ø`, `aug`, `+`), valid harmonic numeric extensions (`5`, `6`, `6/9`, `7`,
 * `9`, `11`, `13`), compound suffixes (`sus`, `sus2`, `sus4`, `add2/4/9/11/13`,
 * `no3`, `no5`, `alt`), single/multi-tension alterations (`(b5)`, `b5`, `-5`,
 * `+5`, `+9`, `+`, `#9`, `(b9,#11)`, `(alt)`), and slash bass, while rejecting
 * non-chord tokens (`A1`, `B2`, `A4`, `E0`, `G99`, `AM`, `FM`, `A-5`, `B-9`,
 * `F-11`, `Aalt`, `Cm5`, `C5sus4`, `Cdim6/9`).
 */
export const CHORD_TOKEN_REGEX = new RegExp(
  `^([A-G])([#b♯♭])?(${CHORD_SUFFIX_BRANCHES})(\\/[A-G][#b♯♭]?)?$`,
)

/** Matches non-empty bracketed tokens without whitespace (e.g. `[Am]`, `[D/F#]`, `[Bm7(b5)]`). */
const BRACKETED_CHORD_REGEX = /\[([^[\]\s]+)\]/g

function parseChordToken(rawToken: string): ParsedChord | null {
  const match = CHORD_TOKEN_REGEX.exec(rawToken)
  if (!match) return null

  const letter = match[1]
  const rawAccidental = match[2] ?? ''
  const accidental = rawAccidental.replace('♯', '#').replace('♭', 'b')
  const suffix = match[3] ?? ''

  const root = NOTE_TO_SEMITONE[`${letter}${accidental}`]
  if (root === undefined) return null

  if (suffix === '5') {
    return { root, quality: 'neutral', isDominant7: false, isHalfDim: false }
  }

  if (MINOR_MAJOR_PREFIX_REGEX.test(suffix)) {
    return { root, quality: 'minor', isDominant7: false, isHalfDim: false }
  }

  const suffixMatch = SUFFIX_PARTS_REGEX.exec(suffix)
  const rawQuality = suffixMatch?.[1] ?? ''
  const numberPart = suffixMatch?.[2] ?? ''
  const alterations = (suffixMatch?.[3] ?? '')
    .replace(/♯/g, '#')
    .replace(/♭/g, 'b')

  const hasFlatFive = /(?:b|-)5/.test(alterations)
  const isHalfDim =
    rawQuality === 'ø' ||
    ((rawQuality === 'm' || rawQuality === 'min') && hasFlatFive)

  let quality: ChordQuality
  if (rawQuality === 'dim' || rawQuality === '°' || isHalfDim) {
    quality = 'dim'
  } else if (rawQuality === 'm' || rawQuality === 'min') {
    quality = 'minor'
  } else if (
    rawQuality === '' &&
    numberPart === '' &&
    /^(?:sus|\(sus)/.test(alterations)
  ) {
    quality = 'neutral'
  } else {
    quality = 'major'
  }

  const isDominant7 =
    quality === 'major' &&
    rawQuality !== 'maj' &&
    rawQuality !== 'M' &&
    (numberPart === '7' ||
      numberPart === '9' ||
      numberPart === '11' ||
      numberPart === '13')

  return { root, quality, isDominant7, isHalfDim }
}

interface ExtractedChordEntry {
  chord: ParsedChord
  raw: string
}

function extractChordEntries(content: string): ExtractedChordEntry[] {
  const extracted: ExtractedChordEntry[] = []

  for (const match of content.matchAll(BRACKETED_CHORD_REGEX)) {
    const raw = match[1]
    const chord = parseChordToken(raw)
    if (chord) {
      extracted.push({ chord, raw })
    }
  }

  return extracted
}

/**
 * Returns `true` when `rawToken` (without outer square brackets) matches a valid
 * case-sensitive American chord symbol (shared single source of truth across
 * key detection, used-chords extraction, reader parsing, and transposition).
 */
export function isValidChordToken(rawToken: string): boolean {
  return parseChordToken(rawToken) !== null
}

/**
 * Pure bracketed chord-token extractor (`[Am]`, `[G]`, etc.) shared by
 * `detectMusicalKey` and `extractUsedChords` (Spec 003 FR-9, FR-21, D27, D31).
 */
export function extractChordTokens(content: string): string[] {
  return extractChordEntries(content).map((entry) => entry.raw)
}

function extractChords(content: string): ParsedChord[] {
  return extractChordEntries(content).map((entry) => entry.chord)
}

function scoreMajorKey(
  tonic: number,
  chords: readonly ParsedChord[],
): { score: number; diatonicCount: number; matchesFirst: boolean; matchesLast: boolean } {
  let score = 0
  let diatonicCount = 0

  for (const chord of chords) {
    const interval = (chord.root - tonic + 12) % 12
    const q = chord.quality

    if (interval === 0 && (q === 'major' || q === 'neutral')) {
      score += 3.0
      diatonicCount += 1
    } else if (interval === 2 && (q === 'minor' || q === 'neutral')) {
      score += 1.5
      diatonicCount += 1
    } else if (interval === 4 && (q === 'minor' || q === 'neutral')) {
      score += 1.0
      diatonicCount += 1
    } else if (interval === 5 && (q === 'major' || q === 'neutral')) {
      score += 2.0
      diatonicCount += 1
    } else if (interval === 7 && (q === 'major' || q === 'neutral')) {
      score += chord.isDominant7 ? 3.0 : 2.5
      diatonicCount += 1
    } else if (interval === 9 && (q === 'minor' || q === 'neutral')) {
      score += 1.5
      diatonicCount += 1
    } else if (interval === 11 && (q === 'dim' || chord.isHalfDim)) {
      score += 1.0
      diatonicCount += 1
    } else {
      score -= 1.0
    }
  }

  const first = chords[0]
  const last = chords[chords.length - 1]
  const matchesFirst =
    (first.root - tonic + 12) % 12 === 0 &&
    (first.quality === 'major' || first.quality === 'neutral')
  const matchesLast =
    (last.root - tonic + 12) % 12 === 0 &&
    (last.quality === 'major' || last.quality === 'neutral')

  if (matchesFirst) score += 3.0
  if (matchesLast) score += 2.5

  return { score, diatonicCount, matchesFirst, matchesLast }
}

function scoreMinorKey(
  tonic: number,
  chords: readonly ParsedChord[],
): { score: number; diatonicCount: number; matchesFirst: boolean; matchesLast: boolean } {
  let score = 0
  let diatonicCount = 0

  for (const chord of chords) {
    const interval = (chord.root - tonic + 12) % 12
    const q = chord.quality

    if (interval === 0 && (q === 'minor' || q === 'neutral')) {
      score += 3.0
      diatonicCount += 1
    } else if (interval === 2 && (q === 'dim' || chord.isHalfDim)) {
      score += 1.0
      diatonicCount += 1
    } else if (interval === 3 && (q === 'major' || q === 'neutral')) {
      score += 1.5
      diatonicCount += 1
    } else if (interval === 5 && (q === 'minor' || q === 'neutral')) {
      score += 2.0
      diatonicCount += 1
    } else if (interval === 7 && q === 'minor') {
      score += 1.5
      diatonicCount += 1
    } else if (interval === 7 && (q === 'major' || q === 'neutral')) {
      // Harmonic minor V / V7 (e.g. E / E7 resolving to Am).
      score += chord.isDominant7 ? 3.0 : 2.5
      diatonicCount += 1
    } else if (interval === 8 && (q === 'major' || q === 'neutral')) {
      score += 1.5
      diatonicCount += 1
    } else if (interval === 10 && (q === 'major' || q === 'neutral')) {
      score += 1.5
      diatonicCount += 1
    } else {
      score -= 1.0
    }
  }

  const first = chords[0]
  const last = chords[chords.length - 1]
  const matchesFirst =
    (first.root - tonic + 12) % 12 === 0 &&
    (first.quality === 'minor' || first.quality === 'neutral')
  const matchesLast =
    (last.root - tonic + 12) % 12 === 0 &&
    (last.quality === 'minor' || last.quality === 'neutral')

  if (matchesFirst) score += 3.0
  if (matchesLast) score += 2.5

  return { score, diatonicCount, matchesFirst, matchesLast }
}

/**
 * Pure client-side musical key detector (Spec 003 FR-9 / D12).
 * Evaluates written American chord shapes (ignoring capo) and returns the most
 * likely key in the canonical 24-key sharp catalog, or `null` if confidence is
 * below threshold (< 2 chords or < 50% diatonic fit).
 */
export function detectMusicalKey(content: string): MusicalKey | null {
  const chords = extractChords(content)
  if (chords.length < 2) return null

  interface CandidateResult {
    key: MusicalKey
    score: number
    diatonicCount: number
    matchesFirst: boolean
    matchesLast: boolean
    catalogIndex: number
  }

  let best: CandidateResult | null = null

  for (let tonic = 0; tonic < 12; tonic += 1) {
    const majorKey = MAJOR_MUSICAL_KEYS[tonic]
    const majorResult = scoreMajorKey(tonic, chords)
    const majorCandidate: CandidateResult = {
      key: majorKey,
      ...majorResult,
      catalogIndex: MUSICAL_KEYS.indexOf(majorKey),
    }

    const minorKey = MINOR_MUSICAL_KEYS[tonic]
    const minorResult = scoreMinorKey(tonic, chords)
    const minorCandidate: CandidateResult = {
      key: minorKey,
      ...minorResult,
      catalogIndex: MUSICAL_KEYS.indexOf(minorKey),
    }

    for (const candidate of [majorCandidate, minorCandidate]) {
      if (best === null || isBetterCandidate(candidate, best)) {
        best = candidate
      }
    }
  }

  if (best === null) return null
  if (best.score <= 0) return null
  if (best.diatonicCount / chords.length < 0.5) return null

  return best.key
}

function isBetterCandidate(
  next: {
    score: number
    matchesFirst: boolean
    matchesLast: boolean
    catalogIndex: number
  },
  current: {
    score: number
    matchesFirst: boolean
    matchesLast: boolean
    catalogIndex: number
  },
): boolean {
  if (next.score !== current.score) return next.score > current.score
  if (next.matchesFirst !== current.matchesFirst) return next.matchesFirst
  if (next.matchesLast !== current.matchesLast) return next.matchesLast
  return next.catalogIndex < current.catalogIndex
}
