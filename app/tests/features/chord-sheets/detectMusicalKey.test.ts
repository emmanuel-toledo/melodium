import { describe, expect, it } from 'vitest'
import {
  MAJOR_MUSICAL_KEYS,
  MINOR_MUSICAL_KEYS,
} from '@/shared/constants/instruments'
import {
  CHORD_TOKEN_REGEX,
  detectMusicalKey,
  isValidChordToken,
} from '@/features/chord-sheets/utils/detectMusicalKey'

describe('detectMusicalKey (FR-9 / D12 / D31)', () => {
  it('detects common major key progressions accurately using bracketed chords', () => {
    expect(
      detectMusicalKey(
        '[Verso]\n[C]       [G]       [Am]      [F]\nHoy vuelvo a cantar\n[C]       [G]       [C]',
      ),
    ).toBe('C')
    expect(
      detectMusicalKey('[G]   [D]   [Em]   [C]\nLetra en sol mayor\n[G]   [D]   [G]'),
    ).toBe('G')
    expect(detectMusicalKey('[D]  [A]  [Bm]  [G]  [D]')).toBe('D')
  })

  it('disambiguates relative minor vs relative major via tonic cadence and harmonic-minor V/V7', () => {
    expect(detectMusicalKey('[Am]   [G]   [C]   [F]')).toBe('Am')
    expect(detectMusicalKey('[C]    [G]   [Am]  [F]')).toBe('C')
    expect(detectMusicalKey('[Am]   [Dm]  [E7]  [Am]')).toBe('Am')
    expect(detectMusicalKey('[Em]   [C]   [G]   [D]')).toBe('Em')
    expect(detectMusicalKey('[Em]   [Am]  [B7]  [Em]')).toBe('Em')
  })

  it('normalizes enharmonic flats and Unicode chord symbols into the canonical 24-key sharp catalog', () => {
    expect(detectMusicalKey('[Bb]   [F]   [Gm]   [Eb]   [Bb]')).toBe('A#')
    expect(detectMusicalKey('[Eb]   [Bb]  [Cm]   [Ab]   [Eb]')).toBe('D#')
    expect(detectMusicalKey('[F♯m]  [D]   [A]    [E]    [F♯m]')).toBe('F#m')
    expect(detectMusicalKey('[B♭]   [F]   [Gm]   [E♭]')).toBe('A#')
    expect(detectMusicalKey('[C]    [Am]  [Dm7]  [G7]   [B°]   [C]')).toBe('C')
    expect(detectMusicalKey('[Am]   [Bm7(b5)]  [E7]  [Am]')).toBe('Am')
    expect(detectMusicalKey('[G(add9)]  [D/F#]  [Em7]  [Cadd9]  [G]')).toBe('G')
  })

  it('detects bracketed chords inline within lyrics, ignores section tags, and supports power/sus chords and 2-chord minimal progressions', () => {
    expect(
      detectMusicalKey('[Am]Hoy vuelvo a [G]cantar [C]contigo [F]siempre'),
    ).toBe('Am')
    expect(
      detectMusicalKey('[Coro 1] Intro: [Am] - [G] - [C] - [F] (x2)'),
    ).toBe('Am')
    expect(detectMusicalKey('[C]\n[Am]\n[F]\n[G]')).toBe('C')
    expect(detectMusicalKey('[Dsus4]  [A5]  [Bm7]  [G]  [D]')).toBe('D')
    expect(detectMusicalKey('[Am]  [G]')).toBe('Am')
    expect(detectMusicalKey('[A]\n[E]')).toBe('A')
  })

  it('ignores unbracketed chords, plain lyrics, section labels, Latin chords, lowercase tokens, and bracketed phrases with spaces', () => {
    expect(detectMusicalKey('Am   G   C   F')).toBeNull()
    expect(detectMusicalKey('C  G  Am  F\nHoy vuelvo a cantar')).toBeNull()
    expect(
      detectMusicalKey(
        'Esta canción solo tiene letra\nA veces miro al cielo\nE imagino el mar\nAm I dreaming tonight?',
      ),
    ).toBeNull()
    expect(detectMusicalKey('[Verso] [Coro 1] [Intro] [Puente]')).toBeNull()
    expect(detectMusicalKey('[Do]   [Sol]   [Lam]   [Fa]')).toBeNull()
    expect(detectMusicalKey('[am]   [g]   [c]   [f]')).toBeNull()
    expect(detectMusicalKey('[Am G] [C F] [] [ ]')).toBeNull()
  })

  it('returns null when empty, fewer than 2 bracketed chords, or low diatonic confidence', () => {
    expect(detectMusicalKey('')).toBeNull()
    expect(detectMusicalKey('   \n  ')).toBeNull()
    expect(detectMusicalKey('[Verso]\n[Am]')).toBeNull()
    // Chromatic / nonsensical cluster (< 50% diatonic fit)
    expect(
      detectMusicalKey(
        '[C] [C#] [D] [D#] [E] [F] [F#] [G] [G#] [A] [A#] [B]',
      ),
    ).toBeNull()
  })

  it('is deterministic across repeated calls with identical content', () => {
    const content = '[G]  [D/F#]  [Em7]  [Cadd9]\nLetra de prueba\n[G]  [D]  [Em]  [C]'
    expect(detectMusicalKey(content)).toBe('G')
    expect(detectMusicalKey(content)).toBe('G')
  })

  it('detects all 24 canonical major and minor keys accurately via I-IV-V-I / i-iv-V7-i cadences', () => {
    const roots = MAJOR_MUSICAL_KEYS
    for (let i = 0; i < 12; i += 1) {
      const I = roots[i]
      const IV = roots[(i + 5) % 12]
      const V = roots[(i + 7) % 12]
      const vi = MINOR_MUSICAL_KEYS[(i + 9) % 12]
      expect(detectMusicalKey(`[${I}] [${V}] [${vi}] [${IV}] [${I}]`)).toBe(I)

      const minorRoot = MINOR_MUSICAL_KEYS[i]
      const ivMinor = MINOR_MUSICAL_KEYS[(i + 5) % 12]
      const V7 = `${roots[(i + 7) % 12]}7`
      expect(
        detectMusicalKey(`[${minorRoot}] [${ivMinor}] [${V7}] [${minorRoot}]`),
      ).toBe(minorRoot)
    }
  })

  it('exports tightened CHORD_TOKEN_REGEX accepting extended/suspended/half-dim/altered chords while rejecting non-chord form/radio/invalid combinations', () => {
    expect(CHORD_TOKEN_REGEX).toBeInstanceOf(RegExp)

    const validChords = [
      'G7sus4',
      'D7sus4',
      'A9sus4',
      'Emadd9',
      'Amadd9',
      'C6/9',
      'C7alt',
      'G7(alt)',
      'Bm7-5',
      'Bm7b5',
      'Bm7(-5)',
      'C7-9',
      'C7+5',
      'C7+9',
      'C7+',
      'AmMaj7',
      'Ammaj7',
      'AmM7',
      'Cm(M7)',
      'Cno3',
      'Cno5',
      'C(sus4)',
      'C7(b9,#11)',
      'C7(b9#11)',
      'C7(#9b13)',
      'F#m7(b5)',
      'Bb/D',
    ]
    for (const token of validChords) {
      expect(isValidChordToken(token), `Expected valid chord: ${token}`).toBe(true)
    }

    const rejectedCodes = [
      'A1',
      'A2',
      'B1',
      'B2',
      'A4',
      'C4',
      'E0',
      'G99',
      'AM',
      'FM',
      'A-5',
      'B-9',
      'F-11',
      'Aalt',
      'Balt',
      'Cm5',
      'Cmaj5',
      'Cdim5',
      'Caug5',
      'Cø5',
      'C+5',
      'C5sus4',
      'C5add9',
      'Cdim6/9',
    ]
    for (const token of rejectedCodes) {
      expect(isValidChordToken(token), `Expected rejected token: ${token}`).toBe(false)
    }
    expect(detectMusicalKey('[A1] [B2] [C4] [AM] [FM] [A-5] [Aalt]')).toBeNull()
  })
})
