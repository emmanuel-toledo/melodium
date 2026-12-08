import { describe, expect, it } from 'vitest'
import {
  extractUsedChords,
  extractUsedChordSymbols,
  insertChordIntoText,
} from '@/features/chord-sheets/utils/extractUsedChords'

describe('extractUsedChords & insertChordIntoText (Spec 003 v1.2.2 FR-19/FR-21/D31)', () => {
  it('extracts unique bracketed chords in order of first appearance (lines and inline lyrics), preserving flat spellings and separating slash chords', () => {
    const content = [
      '[Verso]',
      '[Bb]   [F♯m]   [G]   [G/B]   [Bb]   [F#m]',
      'A veces miro al cielo y Am G sin corchetes no cuentan',
      'Hoy [C13b9]canto con [Dsus]pasión',
      '[Coro 1]',
    ].join('\n')

    const items = extractUsedChords(content)
    expect(items.map((i) => i.symbol)).toEqual([
      'Bb',
      'F#m',
      'G',
      'G/B',
      'C13b9',
      'Dsus',
    ])

    // Bb keeps written label "Bb" while resolving A# diagram
    expect(items[0].resolved.definition?.symbol).toBe('A#')
    expect(items[0].resolved.isBaseFallback).toBe(false)

    // G/B resolves G diagram with isBaseFallback: true
    expect(items[3].resolved.definition?.symbol).toBe('G')
    expect(items[3].resolved.isBaseFallback).toBe(true)

    // Exotic C13b9 stays visible as neutral fallback
    expect(items[4].resolved.definition).toBeNull()

    // Alias Dsus resolves Dsus4
    expect(items[5].resolved.definition?.symbol).toBe('Dsus4')
  })

  it('Spec 008 FR-2/FR-5: resolves real two-hand piano slash chords (isBaseFallback: false) alongside enharmonics, aliases, and unavailable chords', () => {
    const items = extractUsedChords('[Bb] [G/B] [C13b9] [Dsus]', 'piano')
    expect(items.map((i) => i.symbol)).toEqual(['Bb', 'G/B', 'C13b9', 'Dsus'])

    expect(items[0].resolved.definition?.instrument).toBe('piano')
    expect(items[0].resolved.definition?.symbol).toBe('A#')
    expect(items[0].resolved.isBaseFallback).toBe(false)

    // G/B on piano synthesizes a real two-hand slash voicing (MI 5 on B + MD G triad)
    const gbDef = items[1].resolved.definition
    expect(gbDef?.instrument).toBe('piano')
    expect(items[1].resolved.isBaseFallback).toBe(false)
    expect(gbDef?.symbol).toBe('G/B')
    if (gbDef?.instrument === 'piano') {
      expect(gbDef.voicings[0]?.bassKey).toBe(11)
    }

    expect(items[2].resolved.definition).toBeNull()
    expect(items[3].resolved.definition?.symbol).toBe('Dsus4')
  })

  it('recognizes any single bracketed chord including [A] and [E], while ignoring unbracketed chords and section tags', () => {
    expect(extractUsedChords('[C]').map((i) => i.symbol)).toEqual(['C'])
    expect(extractUsedChords('[A]').map((i) => i.symbol)).toEqual(['A'])
    expect(extractUsedChords('[E]').map((i) => i.symbol)).toEqual(['E'])
    expect(extractUsedChords('C G Am F')).toEqual([])
    expect(extractUsedChords('[Verso] [Coro] [Intro] [Am G]')).toEqual([])
    expect(
      extractUsedChords('A veces miro al cielo\nE imagino el mar'),
    ).toEqual([])
  })

  it('extractUsedChordSymbols returns deduplicated symbols in appearance order without diagram lookup', () => {
    expect(
      extractUsedChordSymbols(
        '[Verso]\n[Am] [G] [C] [F] [Am] [B♭] [F♯m] [E7]',
      ),
    ).toEqual(['Am', 'G', 'C', 'F', 'Bb', 'F#m', 'E7'])
    expect(extractUsedChordSymbols('Solo letra sin corchetes')).toEqual([])
  })

  it('inserts bracketed chords with smart surrounding spacing, supports replacing selection, and enforces 50,000-char limit', () => {
    // Empty text
    const r1 = insertChordIntoText('', 'Am', 0, 0)
    expect(r1).toEqual({ nextText: '[Am] ', nextCaret: 5, inserted: true })

    // Consecutive append after trailing space
    const r2 = insertChordIntoText('[Am] ', 'G', 5, 5)
    expect(r2).toEqual({ nextText: '[Am] [G] ', nextCaret: 9, inserted: true })

    // Append without trailing space
    const r3 = insertChordIntoText('[Am]', 'G', 4, 4)
    expect(r3).toEqual({ nextText: '[Am] [G] ', nextCaret: 9, inserted: true })

    // Mid-line insertion between two bracketed chords
    const r4 = insertChordIntoText('[Am] [F]', 'G', 4, 4)
    expect(r4).toEqual({ nextText: '[Am] [G] [F]', nextCaret: 8, inserted: true })

    // Replacing selected chord
    const r5 = insertChordIntoText('[Am] [G] [F]', 'Em7', 5, 8)
    expect(r5).toEqual({
      nextText: '[Am] [Em7] [F]',
      nextCaret: 10,
      inserted: true,
    })

    // Rejects overflow cleanly without silent truncation
    const nearLimit = 'x'.repeat(49_997)
    const r6 = insertChordIntoText(nearLimit, 'Am7', 49_997, 49_997)
    expect(r6).toEqual({
      nextText: nearLimit,
      nextCaret: 49_997,
      inserted: false,
    })
  })
})
