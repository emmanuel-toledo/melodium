import { describe, expect, it } from 'vitest'
import { MAJOR_MUSICAL_KEYS } from '@/shared/constants/instruments'
import {
  CHORD_QUALITIES,
  formatSpanishNoteName,
  getChordTheoryInfo,
  parseCanonicalChordParts,
  toCanonicalRoot,
  transposeChordSymbol,
} from '@/shared/utils/chordTheory'

describe('chordTheory — music theory, Spanish flat names, intervals & parsing', () => {
  it('computes accurate notes and harmonic intervals for every single one of the 11 canonical qualities across all 12 roots', () => {
    for (const root of MAJOR_MUSICAL_KEYS) {
      for (const quality of CHORD_QUALITIES) {
        const symbol = `${root}${quality.suffix}`
        const info = getChordTheoryInfo(symbol)
        expect(info, `Missing theory info for ${symbol}`).not.toBeNull()
        if (!info) continue

        expect(info.displaySymbol).toBe(symbol)
        expect(info.canonicalSymbol).toBe(symbol)
        expect(info.isEnharmonicAlias).toBe(false)
        expect(info.root).toBe(root)
        expect(info.quality).toBe(quality.id)
        expect(info.intervals).toHaveLength(quality.theoryIntervals.length)
        expect(info.intervals.map((item) => item.degree)).toEqual(
          quality.formulaLabels,
        )
        expect(info.intervals[0]?.isRoot).toBe(true)
        expect(info.notes[0]).toBe(root)
        expect(info.slashBass).toBeNull()
      }
    }
  })

  it('maps add9 harmonic intervals strictly as 1 (0), 3 (4), 5 (7), 9 (2) rather than ascending keyboard order', () => {
    const cAdd9 = getChordTheoryInfo('Cadd9')
    expect(cAdd9).not.toBeNull()
    expect(cAdd9?.notes).toEqual(['C', 'E', 'G', 'D'])
    expect(
      cAdd9?.intervals.map(({ degree, semitone, note }) => ({
        degree,
        semitone,
        note,
      })),
    ).toEqual([
      { degree: '1', semitone: 0, note: 'C' },
      { degree: '3', semitone: 4, note: 'E' },
      { degree: '5', semitone: 7, note: 'G' },
      { degree: '9', semitone: 2, note: 'D' },
    ])
    expect(cAdd9?.spanishFullName).toBe('Do con novena añadida')
  })

  it('preserves all 7 flat spellings and uncommon enharmonic sharps (E#, B#) in Spanish full names and marks enharmonic aliases', () => {
    const flatCases = [
      ['Cb', 'B', 'Do♭ mayor'],
      ['Db', 'C#', 'Re♭ mayor'],
      ['Eb', 'D#', 'Mi♭ mayor'],
      ['Fb', 'E', 'Fa♭ mayor'],
      ['Gb', 'F#', 'Sol♭ mayor'],
      ['Ab', 'G#', 'La♭ mayor'],
      ['Bb', 'A#', 'Si♭ mayor'],
      ['Bbm7', 'A#m7', 'Si♭ menor 7'],
      ['E#', 'F', 'Mi# mayor'],
      ['B#', 'C', 'Si# mayor'],
    ] as const

    for (const [input, canonical, expectedSpanish] of flatCases) {
      const info = getChordTheoryInfo(input)
      expect(info).not.toBeNull()
      expect(info?.displaySymbol).toBe(input)
      expect(info?.canonicalSymbol).toBe(canonical)
      expect(info?.isEnharmonicAlias).toBe(true)
      expect(info?.spanishFullName).toBe(expectedSpanish)
    }

    expect(formatSpanishNoteName('Bb')).toBe('Si♭')
    expect(formatSpanishNoteName('F#')).toBe('Fa#')
    expect(formatSpanishNoteName('')).toBe('')
    expect(toCanonicalRoot('')).toBeNull()
    expect(toCanonicalRoot('H')).toBeNull()
  })

  it('differentiates chord-tone slash bass inversions from external slash basses and normalizes lowercase mobile slash queries', () => {
    // G/B → B is the 3rd of G major
    const gb = getChordTheoryInfo('g/b')
    expect(gb).not.toBeNull()
    expect(gb?.displaySymbol).toBe('G/B')
    expect(gb?.canonicalSymbol).toBe('G/B')
    expect(gb?.spanishFullName).toBe('Sol mayor con bajo en Si')
    expect(gb?.slashBass).toEqual({
      displayNote: 'B',
      canonicalNote: 'B',
      spanishNoteName: 'Si',
      matchingDegree: '3',
    })

    // Am/G → G is external to A-C-E
    const amG = getChordTheoryInfo('am/g')
    expect(amG).not.toBeNull()
    expect(amG?.displaySymbol).toBe('Am/G')
    expect(amG?.slashBass).toEqual({
      displayNote: 'G',
      canonicalNote: 'G',
      spanishNoteName: 'Sol',
      matchingDegree: null,
    })

    // Flat slash chord: bb/d → Bb/D (canonical A#/D, D is 3rd)
    const bbD = getChordTheoryInfo('bb/d')
    expect(bbD).not.toBeNull()
    expect(bbD?.displaySymbol).toBe('Bb/D')
    expect(bbD?.canonicalSymbol).toBe('A#/D')
    expect(bbD?.isEnharmonicAlias).toBe(true)
    expect(bbD?.spanishFullName).toBe('Si♭ mayor con bajo en Re')
    expect(bbD?.slashBass?.matchingDegree).toBe('3')

    // Redundant root bass G/G collapses to standard G without slashBass
    const gg = getChordTheoryInfo('G/G')
    expect(gg?.displaySymbol).toBe('G')
    expect(gg?.slashBass).toBeNull()
  })

  it('preserves CM7 (major 7) vs Cm7 (minor 7) distinction and rejects malformed/unsupported symbols cleanly', () => {
    expect(parseCanonicalChordParts('CM7')?.baseCanonicalSymbol).toBe('Cmaj7')
    expect(parseCanonicalChordParts('Cm7')?.baseCanonicalSymbol).toBe('Cm7')
    expect(parseCanonicalChordParts('F♯m/C♯')).toMatchObject({
      baseCanonicalSymbol: 'F#m',
      slashBass: 'C#',
    })

    expect(parseCanonicalChordParts('')).toBeNull()
    expect(parseCanonicalChordParts('   ')).toBeNull()
    expect(parseCanonicalChordParts('G/')).toBeNull()
    expect(parseCanonicalChordParts('G/1')).toBeNull()
    expect(parseCanonicalChordParts('C13b9')).toBeNull()
    expect(getChordTheoryInfo('C13b9')).toBeNull()
  })

  it('safely handles Object.prototype keys like Cconstructor and CtoString without throwing', () => {
    expect(parseCanonicalChordParts('Cconstructor')).toBeNull()
    expect(parseCanonicalChordParts('CtoString')).toBeNull()
    expect(parseCanonicalChordParts('GvalueOf')).toBeNull()
    expect(getChordTheoryInfo('Cconstructor')).toBeNull()
    expect(getChordTheoryInfo('ChasOwnProperty')).toBeNull()
  })

  it('hardens transposeChordSymbol against non-finite semitones, lowercase inputs, malformed slashes, and zero-shift canonicalization', () => {
    expect(transposeChordSymbol('Am', Number.NaN)).toBe('Am')
    expect(transposeChordSymbol('Am', Number.POSITIVE_INFINITY)).toBe('Am')
    expect(transposeChordSymbol('am', 2)).toBe('Bm')
    expect(transposeChordSymbol('g/b', 2)).toBe('A/C#')
    // Canonicalizes flats to sharp notation even when shift mod 12 === 0
    expect(transposeChordSymbol('Bb', 0)).toBe('A#')
    expect(transposeChordSymbol('Bb', 12)).toBe('A#')
    expect(transposeChordSymbol('Bb/F', 0)).toBe('A#/F')
    // Supports 6/9 (and slash 6/9) plus extended qualities cleanly
    expect(transposeChordSymbol('C6/9', 2)).toBe('D6/9')
    expect(transposeChordSymbol('C6/9/G', 2)).toBe('D6/9/A')
    expect(transposeChordSymbol('Am7b5', 2)).toBe('Bm7b5')
    // Rejects non-chord English/Spanish words starting with A–G
    expect(transposeChordSymbol('bad', 2)).toBe('bad')
    expect(transposeChordSymbol('apple', 2)).toBe('apple')
    expect(transposeChordSymbol('error', 2)).toBe('error')
    expect(transposeChordSymbol('cafe', 2)).toBe('cafe')
    // Rejects malformed slash chains cleanly by returning original symbol
    expect(transposeChordSymbol('C/G/B', 2)).toBe('C/G/B')
    expect(transposeChordSymbol('G/1', 2)).toBe('G/1')
    expect(transposeChordSymbol('G/', 2)).toBe('G/')
  })
})
