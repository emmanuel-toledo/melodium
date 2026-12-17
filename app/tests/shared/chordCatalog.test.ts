import { describe, expect, it } from 'vitest'
import {
  DEFAULT_CHORD_LIBRARY_FILTERS,
  getVoicingMidiNotes,
  getVoicingStorageKey,
  resolveChordDiagram,
  searchChordLibrary,
} from '@/shared/utils/chordCatalog'

describe('chordCatalog — searchChordLibrary, getVoicingStorageKey & getVoicingMidiNotes', () => {
  it('returns all 132 canonical chords when filters are empty for both guitar and piano', () => {
    const guitar = searchChordLibrary('guitar', DEFAULT_CHORD_LIBRARY_FILTERS)
    const piano = searchChordLibrary('piano', DEFAULT_CHORD_LIBRARY_FILTERS)

    expect(guitar.items).toHaveLength(132)
    expect(guitar.isDynamicSlashResult).toBe(false)
    expect(guitar.hiddenSlashMatch).toBeNull()
    expect(piano.items).toHaveLength(132)
  })

  it('preserves flat display symbols with canonical equivalence cues on flat queries (EC-2)', () => {
    const result = searchChordLibrary('guitar', {
      ...DEFAULT_CHORD_LIBRARY_FILTERS,
      query: 'bb',
    })

    expect(result.items.length).toBeGreaterThanOrEqual(11)
    const bbMajor = result.items.find((item) => item.canonicalSymbol === 'A#')
    const bbMinor7 = result.items.find(
      (item) => item.canonicalSymbol === 'A#m7',
    )

    expect(bbMajor).toMatchObject({
      displaySymbol: 'Bb',
      canonicalSymbol: 'A#',
      equivalentSymbol: 'A#',
      isDynamicSlash: false,
    })
    expect(bbMinor7).toMatchObject({
      displaySymbol: 'Bbm7',
      canonicalSymbol: 'A#m7',
      equivalentSymbol: 'A#m7',
    })
  })

  it('uses strict English chord notation without Spanish word collisions and separates CM7 from Cm7 (EC-2)', () => {
    // Single-letter "m" must NEVER match major chords like "C" or "G"
    const mResult = searchChordLibrary('guitar', {
      ...DEFAULT_CHORD_LIBRARY_FILTERS,
      query: 'm',
    })
    expect(
      mResult.items.some((item) => item.definition.quality === 'major'),
    ).toBe(false)
    expect(mResult.items.some((item) => item.canonicalSymbol === 'Am')).toBe(
      true,
    )
    expect(mResult.items.some((item) => item.canonicalSymbol === 'Cmaj7')).toBe(
      true,
    )

    // Explicit uppercase M vs lowercase m
    const cmaj7 = searchChordLibrary('piano', {
      ...DEFAULT_CHORD_LIBRARY_FILTERS,
      query: 'CM7',
    })
    expect(cmaj7.items.map((item) => item.canonicalSymbol)).toEqual(['Cmaj7'])

    const cm7 = searchChordLibrary('piano', {
      ...DEFAULT_CHORD_LIBRARY_FILTERS,
      query: 'Cm7',
    })
    expect(cm7.items.map((item) => item.canonicalSymbol)).toEqual(['Cm7'])

    // Prefix-matching precision for note-letter queries: no substring pollution ("G" != Caug, "A" != Cmaj7, "D" != Cdim, "Am" != Amaj7)
    const gResult = searchChordLibrary('guitar', {
      ...DEFAULT_CHORD_LIBRARY_FILTERS,
      query: 'G',
    })
    expect(gResult.items.every((item) => item.canonicalSymbol.startsWith('G'))).toBe(true)
    expect(gResult.items.some((item) => item.canonicalSymbol === 'Caug')).toBe(false)

    const aResult = searchChordLibrary('guitar', {
      ...DEFAULT_CHORD_LIBRARY_FILTERS,
      query: 'A',
    })
    expect(aResult.items.every((item) => item.canonicalSymbol.startsWith('A'))).toBe(true)
    expect(aResult.items.some((item) => item.canonicalSymbol === 'Cmaj7')).toBe(false)

    const dResult = searchChordLibrary('guitar', {
      ...DEFAULT_CHORD_LIBRARY_FILTERS,
      query: 'D',
    })
    expect(dResult.items.every((item) => item.canonicalSymbol.startsWith('D'))).toBe(true)
    expect(dResult.items.some((item) => item.canonicalSymbol === 'Cdim')).toBe(false)

    const amResult = searchChordLibrary('guitar', {
      ...DEFAULT_CHORD_LIBRARY_FILTERS,
      query: 'Am',
    })
    expect(amResult.items.some((item) => item.canonicalSymbol === 'Am')).toBe(true)
    expect(amResult.items.some((item) => item.canonicalSymbol === 'Am7')).toBe(true)
    expect(amResult.items.some((item) => item.canonicalSymbol === 'Amaj7')).toBe(false)

    // Quality-only queries starting with note letters (dim, aug, add9, °, +) return all 12 chords of that quality
    for (const qualityQuery of ['dim', 'aug', 'add9', '°', '+']) {
      const qualityResult = searchChordLibrary('guitar', {
        ...DEFAULT_CHORD_LIBRARY_FILTERS,
        query: qualityQuery,
      })
      expect(qualityResult.items, `query="${qualityQuery}"`).toHaveLength(12)
    }

    // Lowercase root+maj prefix ("Cmaj", "Bbmaj") matches maj7 without collapsing to root major triad
    const cmajPrefix = searchChordLibrary('guitar', {
      ...DEFAULT_CHORD_LIBRARY_FILTERS,
      query: 'Cmaj',
    })
    expect(cmajPrefix.items.map((item) => item.canonicalSymbol)).toEqual([
      'Cmaj7',
    ])

    const bbmajPrefix = searchChordLibrary('guitar', {
      ...DEFAULT_CHORD_LIBRARY_FILTERS,
      query: 'Bbmaj',
    })
    expect(bbmajPrefix.items.map((item) => item.displaySymbol)).toEqual([
      'Bbmaj7',
    ])
    expect(bbmajPrefix.items.map((item) => item.canonicalSymbol)).toEqual([
      'A#maj7',
    ])

    // Non-note quality searches retain substring matching
    const sus4Result = searchChordLibrary('guitar', {
      ...DEFAULT_CHORD_LIBRARY_FILTERS,
      query: 'sus4',
    })
    expect(sus4Result.items).toHaveLength(12)
  })

  it('canonicalizes voicing storage keys across enharmonic/alias spellings while keeping slash chords distinct', () => {
    expect(getVoicingStorageKey('guitar', 'Bb')).toBe(
      getVoicingStorageKey('guitar', 'A#'),
    )
    expect(getVoicingStorageKey('guitar', 'Dsus')).toBe(
      getVoicingStorageKey('guitar', 'Dsus4'),
    )
    expect(getVoicingStorageKey('piano', 'Bb/D')).toBe(
      getVoicingStorageKey('piano', 'A#/D'),
    )
    expect(getVoicingStorageKey('guitar', 'G/B')).not.toBe(
      getVoicingStorageKey('guitar', 'G'),
    )
    expect(getVoicingStorageKey('piano', 'G/B')).not.toBe(
      getVoicingStorageKey('piano', 'G'),
    )
  })

  it('resolves lowercase/flat/Unicode dynamic slash chords and surfaces hiddenSlashMatch when excluded by root or quality (EC-2 / EC-3)', () => {
    const pianoSlash = searchChordLibrary('piano', {
      ...DEFAULT_CHORD_LIBRARY_FILTERS,
      query: 'g/b',
    })
    expect(pianoSlash.isDynamicSlashResult).toBe(true)
    expect(pianoSlash.hiddenSlashMatch).toBeNull()
    expect(pianoSlash.items).toHaveLength(1)
    expect(pianoSlash.items[0]).toMatchObject({
      displaySymbol: 'G/B',
      canonicalSymbol: 'G/B',
      isBaseFallback: false,
      isDynamicSlash: true,
    })

    const guitarSlash = searchChordLibrary('guitar', {
      ...DEFAULT_CHORD_LIBRARY_FILTERS,
      query: 'bb/d',
    })
    expect(guitarSlash.isDynamicSlashResult).toBe(true)
    expect(guitarSlash.items[0]).toMatchObject({
      displaySymbol: 'Bb/D',
      canonicalSymbol: 'A#/D',
      equivalentSymbol: 'A#/D',
      isBaseFallback: true,
      isDynamicSlash: true,
    })

    // Partial/invalid slash query returns 0 cleanly without crashing
    expect(
      searchChordLibrary('piano', {
        ...DEFAULT_CHORD_LIBRARY_FILTERS,
        query: 'G/',
      }),
    ).toEqual({
      items: [],
      isDynamicSlashResult: false,
      hiddenSlashMatch: null,
    })

    // Redundant bass G/G collapses to standard non-dynamic G
    const sameBass = searchChordLibrary('piano', {
      ...DEFAULT_CHORD_LIBRARY_FILTERS,
      query: 'G/G',
    })
    expect(sameBass.isDynamicSlashResult).toBe(false)
    expect(sameBass.items[0]?.displaySymbol).toBe('G')
    expect(sameBass.items[0]?.isDynamicSlash).toBe(false)

    // Excluded solely by active root or quality surfaces hiddenSlashMatch
    const hiddenByRoot = searchChordLibrary('piano', {
      query: 'g/b',
      root: 'C',
      quality: 'all',
    })
    expect(hiddenByRoot.items).toHaveLength(0)
    expect(hiddenByRoot.isDynamicSlashResult).toBe(false)
    expect(hiddenByRoot.hiddenSlashMatch).toMatchObject({
      displaySymbol: 'G/B',
      canonicalSymbol: 'G/B',
      isDynamicSlash: true,
    })
  })

  it('computes voicing MIDI notes across guitar (with capo) and piano (including wrapped index & empty fallback)', () => {
    const guitarAm = resolveChordDiagram('Am', 'guitar').definition!
    expect(getVoicingMidiNotes(guitarAm, 0, 0)).toEqual([45, 52, 57, 60, 64])
    expect(getVoicingMidiNotes(guitarAm, 0, 2)).toEqual([47, 54, 59, 62, 66])
    // Negative / overflow voicing indices wrap cleanly
    expect(getVoicingMidiNotes(guitarAm, -guitarAm.voicings.length, 0)).toEqual(
      [45, 52, 57, 60, 64],
    )

    const pianoC = resolveChordDiagram('C', 'piano').definition!
    expect(getVoicingMidiNotes(pianoC, 0)).toEqual([60, 64, 67])

    // Empty voicing array returns []
    expect(
      getVoicingMidiNotes({ ...pianoC, voicings: [] }, 0),
    ).toEqual([])
  })
})
