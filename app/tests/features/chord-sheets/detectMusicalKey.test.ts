import { describe, expect, it } from 'vitest'
import { detectMusicalKey } from '@/features/chord-sheets/utils/detectMusicalKey'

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
})
