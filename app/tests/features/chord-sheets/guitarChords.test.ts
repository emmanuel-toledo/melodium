import { describe, expect, it } from 'vitest'
import type { ChordQualityId } from '@/features/chord-sheets/interfaces/chordDiagram.interface'
import { MAJOR_MUSICAL_KEYS } from '@/features/chord-sheets/utils/chordSheetConstants'
import {
  CHORD_CATALOG_BY_INSTRUMENT,
  CHORD_QUALITIES,
  filterChordLibrary,
  resolveChordDiagram,
  transposeChordSymbol,
} from '@/features/chord-sheets/utils/chordCatalog'
import {
  getVoicingMaxFret,
  GUITAR_CHORD_CATALOG,
  GUITAR_OPEN_STRINGS_SEMITONES,
} from '@/features/chord-sheets/utils/guitarChords'

/** All valid pitch-class intervals (relative to root) per chord quality. */
const ALLOWED_INTERVALS: Record<ChordQualityId, readonly number[]> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  '7': [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  add9: [0, 2, 4, 7],
  '5': [0, 7],
}

/**
 * Essential intervals that must sound in every voicing.
 * Standard guitar harmony permits omitting the perfect 5th (7) in 4-note chords (e.g. open C7 x32310).
 */
const REQUIRED_INTERVALS: Record<ChordQualityId, readonly number[]> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  '7': [0, 4, 10],
  maj7: [0, 4, 11],
  m7: [0, 3, 10],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  add9: [0, 2, 4],
  '5': [0, 7],
}

describe('guitarChords catalog & music-theory invariants (Spec 003 v1.2.1 FR-19/FR-20/FR-22)', () => {
  it('provides all 132 canonical guitar chords (12 roots × 11 qualities) with ≥ 2 playable voicings each', () => {
    expect(CHORD_CATALOG_BY_INSTRUMENT.guitar).toBe(GUITAR_CHORD_CATALOG)
    expect(GUITAR_CHORD_CATALOG).toHaveLength(
      MAJOR_MUSICAL_KEYS.length * CHORD_QUALITIES.length,
    )
    expect(GUITAR_CHORD_CATALOG).toHaveLength(132)

    for (const chord of GUITAR_CHORD_CATALOG) {
      expect(chord.voicings.length).toBeGreaterThanOrEqual(2)
      expect(chord.voicings.length).toBeLessThanOrEqual(3)
    }
  })

  it('mathematically verifies EVERY voicing of all 132 chords produces exact required pitch classes on standard EADGBE tuning', () => {
    for (const chord of GUITAR_CHORD_CATALOG) {
      const rootSemitone = MAJOR_MUSICAL_KEYS.indexOf(chord.root)
      const allowedSet = new Set(ALLOWED_INTERVALS[chord.quality])
      const requiredIntervals = REQUIRED_INTERVALS[chord.quality]

      for (const voicing of chord.voicings) {
        const soundedIntervals = new Set<number>()

        for (let s = 0; s < 6; s += 1) {
          const fret = voicing.frets[s]
          const finger = voicing.fingers[s]
          if (fret <= 0) {
            expect(
              finger,
              `Open/muted string ${6 - s} must have finger 0 in ${chord.symbol} (${voicing.label})`,
            ).toBe(0)
          } else {
            expect(
              finger,
              `Fretted string ${6 - s} must use finger 1-4 in ${chord.symbol} (${voicing.label})`,
            ).toBeGreaterThanOrEqual(1)
            expect(finger).toBeLessThanOrEqual(4)
          }
          if (fret < 0) continue
          const pitchClass = (GUITAR_OPEN_STRINGS_SEMITONES[s] + fret) % 12
          const interval = (pitchClass - rootSemitone + 12) % 12
          soundedIntervals.add(interval)
          expect(
            allowedSet.has(interval),
            `Unexpected interval ${interval} in ${chord.symbol} (${voicing.label}) string ${6 - s} fret ${fret}`,
          ).toBe(true)
        }

        for (const req of requiredIntervals) {
          expect(
            soundedIntervals.has(req),
            `Missing interval ${req} in ${chord.symbol} (${voicing.label}) frets=${voicing.frets.join(',')}`,
          ).toBe(true)
        }

        // Playable fret window: maxFret - baseFret <= 4 (fits in 4–5 visible fret rows)
        const maxFret = getVoicingMaxFret(voicing)
        if (maxFret > 0) {
          expect(
            maxFret - voicing.baseFret,
            `Fret span too wide in ${chord.symbol} (${voicing.label})`,
          ).toBeLessThanOrEqual(4)
        }
      }
    }
  })

  it('resolves canonical chords, enharmonic flats, Unicode accidentals, exact aliases, slash fallbacks, and unsupported chords', () => {
    expect(resolveChordDiagram('Am').definition?.symbol).toBe('Am')
    expect(resolveChordDiagram('Am').isBaseFallback).toBe(false)

    // Enharmonic flats & Unicode
    expect(resolveChordDiagram('Bb').definition?.symbol).toBe('A#')
    expect(resolveChordDiagram('B♭m7').definition?.symbol).toBe('A#m7')
    expect(resolveChordDiagram('F♯m').definition?.symbol).toBe('F#m')
    expect(resolveChordDiagram('Eb').definition?.symbol).toBe('D#')

    // Exact aliases (EC-31)
    expect(resolveChordDiagram('Dsus').definition?.symbol).toBe('Dsus4')
    expect(resolveChordDiagram('Cmaj').definition?.symbol).toBe('C')
    expect(resolveChordDiagram('CM').definition?.symbol).toBe('C')
    expect(resolveChordDiagram('Amin').definition?.symbol).toBe('Am')
    expect(resolveChordDiagram('B°').definition?.symbol).toBe('Bdim')
    expect(resolveChordDiagram('C+').definition?.symbol).toBe('Caug')
    expect(resolveChordDiagram('G(add9)').definition?.symbol).toBe('Gadd9')

    // Slash fallback (EC-32)
    expect(resolveChordDiagram('G/B')).toMatchObject({
      isBaseFallback: true,
      definition: { symbol: 'G' },
    })
    expect(resolveChordDiagram('D/F#')).toMatchObject({
      isBaseFallback: true,
      definition: { symbol: 'D' },
    })

    // Unsupported exotic extensions & invalid input (EC-33)
    expect(resolveChordDiagram('C13b9')).toEqual({
      definition: null,
      isBaseFallback: false,
    })
    expect(resolveChordDiagram('H#m')).toEqual({
      definition: null,
      isBaseFallback: false,
    })
  })

  it('transposes chord symbols accurately across capo frets 0–12 including slash basses', () => {
    expect(transposeChordSymbol('G', 0)).toBe('G')
    expect(transposeChordSymbol('G', 2)).toBe('A')
    expect(transposeChordSymbol('Am7', 3)).toBe('Cm7')
    expect(transposeChordSymbol('Bb', 2)).toBe('C')
    expect(transposeChordSymbol('D/F#', 2)).toBe('E/G#')
    expect(transposeChordSymbol('G', 12)).toBe('G')
    expect(transposeChordSymbol('invalid', 2)).toBe('invalid')
  })

  it('filters library by root, quality, and case-/flat-/alias-insensitive search query', () => {
    const minorChords = filterChordLibrary(GUITAR_CHORD_CATALOG, {
      query: '',
      root: 'all',
      quality: 'minor',
    })
    expect(minorChords).toHaveLength(12)

    const aRootChords = filterChordLibrary(GUITAR_CHORD_CATALOG, {
      query: '',
      root: 'A',
      quality: 'all',
    })
    expect(aRootChords).toHaveLength(11)

    const flatSearch = filterChordLibrary(GUITAR_CHORD_CATALOG, {
      query: 'Bbm7',
      root: 'all',
      quality: 'all',
    })
    expect(flatSearch.map((c) => c.symbol)).toContain('A#m7')

    const aliasSearch = filterChordLibrary(GUITAR_CHORD_CATALOG, {
      query: 'Dsus',
      root: 'all',
      quality: 'all',
    })
    expect(aliasSearch.map((c) => c.symbol)).toContain('Dsus4')

    const noMatches = filterChordLibrary(GUITAR_CHORD_CATALOG, {
      query: 'zzzz',
      root: 'all',
      quality: 'all',
    })
    expect(noMatches).toHaveLength(0)
  })
})
