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

/**
 * Case-sensitive American chord symbol regex supporting `#`/`b`/`♯`/`♭`,
 * standard qualities (`m`, `maj7`, `dim`, `°`, `ø`, `aug`, `sus2`, `sus4`,
 * `add9`, power `5`), parenthesized tensions (`(b5)`, `(add9)`), and slash bass.
 */
const CHORD_TOKEN_REGEX =
  /^([A-G])([#b♯♭])?(m(?!aj)|maj|M|min|dim|°|ø|aug|\+|sus[24]?|add\d+)?(\d+)?((?:\((?:[#b♯♭]?\d+|add\d+|no\d+|maj\d*)\)|[#b♯♭]\d+)*)(\/[A-G][#b♯♭]?)?$/

/** Leading section markers like `[Verso]`, `[Coro 1]`, `Intro:`, `Pre-coro:`. */
const SECTION_PREFIX_REGEX =
  /^(?:\[(?:intro|verso|coro|estribillo|puente|pre-?coro|outro|solo|final|interludio|bridge|verse|chorus|tag)(?:\s*\d*)?\]|(?:intro|verso|coro|estribillo|puente|pre-?coro|outro|solo|final|interludio|bridge|verse|chorus|tag)(?:\s*\d*)?:)\s*/i

/** Standalone separator / repetition tokens ignored on chord lines. */
const SEPARATOR_TOKEN_REGEX = /^(?:[|\-–—·•,;/\\*~]+|\(x\d+\)|x\d+)$/i

function parseChordToken(rawToken: string): ParsedChord | null {
  const match = CHORD_TOKEN_REGEX.exec(rawToken)
  if (!match) return null

  const letter = match[1]
  const rawAccidental = match[2] ?? ''
  const accidental = rawAccidental.replace('♯', '#').replace('♭', 'b')
  const rawQuality = match[3] ?? ''
  const numberPart = match[4] ?? ''
  const alterations = (match[5] ?? '').replace(/♯/g, '#').replace(/♭/g, 'b')

  const root = NOTE_TO_SEMITONE[`${letter}${accidental}`]
  if (root === undefined) return null

  const hasFlatFive = /b5/.test(alterations)
  const isHalfDim =
    rawQuality === 'ø' ||
    ((rawQuality === 'm' || rawQuality === 'min') && hasFlatFive)

  let quality: ChordQuality
  if (rawQuality === 'dim' || rawQuality === '°' || isHalfDim) {
    quality = 'dim'
  } else if (rawQuality === 'm' || rawQuality === 'min') {
    quality = 'minor'
  } else if (rawQuality.startsWith('sus') || numberPart === '5') {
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

function expandToken(token: string): string[] {
  if (!token.includes('-')) return [token]
  const segments = token.split('-').filter((part) => part.length > 0)
  if (segments.length >= 2 && segments.every((seg) => CHORD_TOKEN_REGEX.test(seg))) {
    return segments
  }
  return [token]
}

function extractChords(content: string): ParsedChord[] {
  const lines = content.replace(/\r\n?/g, '\n').split('\n')
  const extracted: Array<{ chord: ParsedChord; isWeakSingleLetter: boolean }> =
    []
  let hasStrongEvidence = false

  for (const rawLine of lines) {
    let cleanedLine = rawLine.trim()
    if (!cleanedLine) continue

    // Strip repeated leading section labels (e.g. "[Coro] Intro: Am G C F").
    while (SECTION_PREFIX_REGEX.test(cleanedLine)) {
      cleanedLine = cleanedLine.replace(SECTION_PREFIX_REGEX, '').trim()
    }
    if (!cleanedLine) continue

    const rawTokens = cleanedLine
      .split(/\s+/)
      .filter((token) => token.length > 0 && !SEPARATOR_TOKEN_REGEX.test(token))
      .flatMap(expandToken)

    if (rawTokens.length === 0) continue

    const lineChords: Array<{
      chord: ParsedChord
      raw: string
    }> = []

    for (const token of rawTokens) {
      const parsed = parseChordToken(token)
      if (parsed) lineChords.push({ chord: parsed, raw: token })
    }

    // Require chord-dominant lines (>= 50%) so Spanish/English lyric lines
    // like "A veces miro al cielo" or "E imagino el mar" are ignored.
    if (lineChords.length / rawTokens.length < 0.5) continue

    const isSingleBareLetter =
      rawTokens.length === 1 &&
      lineChords.length === 1 &&
      lineChords[0].raw.length === 1

    if (!isSingleBareLetter) {
      hasStrongEvidence = true
    }

    for (const item of lineChords) {
      extracted.push({
        chord: item.chord,
        isWeakSingleLetter: isSingleBareLetter,
      })
    }
  }

  return extracted
    .filter((entry) => !entry.isWeakSingleLetter || hasStrongEvidence)
    .map((entry) => entry.chord)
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
