import { describe, expect, it } from 'vitest'
import {
  DEFAULT_CHORD_LIBRARY_FILTERS,
  filterChordLibrary,
  getVoicingStorageKey,
  resolveChordDiagram,
} from '@/features/chord-sheets/utils/chordCatalog'
import { MAJOR_MUSICAL_KEYS } from '@/features/chord-sheets/utils/chordSheetConstants'
import { NOTE_TO_SEMITONE } from '@/features/chord-sheets/utils/chordTheory'
import {
  computeRightHandFingers,
  formatPianoNoteName,
  PIANO_CHORD_CATALOG,
  PIANO_CHORD_INTERVALS,
} from '@/features/chord-sheets/utils/pianoChords'

describe('pianoChords catalog, ergonomic 1–5 fingerings & dynamic slash chords (Spec 008 FR-2)', () => {
  it('contains all 132 canonical piano chords (12 roots × 11 qualities) satisfying every geometric, pitch-class, and fingering invariant', () => {
    expect(PIANO_CHORD_CATALOG).toHaveLength(132)

    const seenSymbols = new Set<string>()
    for (const def of PIANO_CHORD_CATALOG) {
      expect(def.instrument).toBe('piano')
      expect(seenSymbols.has(def.symbol)).toBe(false)
      seenSymbols.add(def.symbol)

      const rootSemitone = NOTE_TO_SEMITONE[def.root]
      const expectedIntervals = PIANO_CHORD_INTERVALS[def.quality]
      const expectedPitchClasses = new Set(
        expectedIntervals.map((i) => (rootSemitone + i) % 12),
      )

      expect(def.voicings).toHaveLength(expectedIntervals.length)

      for (const voicing of def.voicings) {
        expect(voicing.keys).toHaveLength(expectedIntervals.length)
        expect(voicing.fingers).toHaveLength(expectedIntervals.length)
        expect(voicing.hands).toHaveLength(expectedIntervals.length)
        expect(voicing.notes).toHaveLength(expectedIntervals.length)
        expect(voicing.bassKey).toBeUndefined()

        // First key normalized in lower octave 0..11; every key strictly ascending within 0..22
        expect(voicing.keys[0]).toBeGreaterThanOrEqual(0)
        expect(voicing.keys[0]).toBeLessThanOrEqual(11)
        for (let i = 0; i < voicing.keys.length; i += 1) {
          expect(voicing.keys[i]).toBeGreaterThanOrEqual(0)
          expect(voicing.keys[i]).toBeLessThanOrEqual(22)
          if (i > 0) {
            expect(voicing.keys[i]).toBeGreaterThan(voicing.keys[i - 1])
            expect(voicing.fingers[i]).toBeGreaterThan(voicing.fingers[i - 1])
          }
          expect(voicing.fingers[i]).toBeGreaterThanOrEqual(1)
          expect(voicing.fingers[i]).toBeLessThanOrEqual(5)
          expect(voicing.hands[i]).toBe('right')
          expect(voicing.notes[i]).toBe(formatPianoNoteName(voicing.keys[i]))
        }

        // Exact pitch-class set and valid rootKey
        const actualPitchClasses = new Set(voicing.keys.map((k) => k % 12))
        expect(actualPitchClasses).toEqual(expectedPitchClasses)
        expect(voicing.keys).toContain(voicing.rootKey)
        expect(voicing.rootKey % 12).toBe(rootSemitone)
      }
    }
  })

  it('assigns exact ergonomic 1–5 Right Hand fingerings across triads, minor 1st inversions, sus, dim, 7th, add9, and power chords (D10)', () => {
    const getVoicings = (symbol: string) => {
      const resolved = resolveChordDiagram(symbol, 'piano')
      expect(resolved.definition).not.toBeNull()
      expect(resolved.definition?.instrument).toBe('piano')
      if (!resolved.definition || resolved.definition.instrument !== 'piano') {
        throw new Error(`Missing piano definition for ${symbol}`)
      }
      return resolved.definition.voicings
    }

    // Major triads: root [1,3,5], 1st inv [1,2,5], 2nd inv [1,3,5]
    expect(getVoicings('C').map((v) => v.fingers)).toEqual([
      [1, 3, 5],
      [1, 2, 5],
      [1, 3, 5],
    ])

    // Minor triads: 1st inv (gaps 4, 5) MUST also yield [1, 2, 5]
    expect(getVoicings('Cm').map((v) => v.fingers)).toEqual([
      [1, 3, 5],
      [1, 2, 5],
      [1, 3, 5],
    ])

    // Sus4: root (gaps 5, 2) -> [1, 4, 5]; 1st inv (gaps 2, 5) -> [1, 2, 5]; 2nd inv (gaps 5, 5) -> [1, 3, 5]
    expect(getVoicings('Csus4').map((v) => v.fingers)).toEqual([
      [1, 4, 5],
      [1, 2, 5],
      [1, 3, 5],
    ])

    // Sus2: root (gaps 2, 5) -> [1, 2, 5]; 1st inv (gaps 5, 5) -> [1, 3, 5]; 2nd inv (gaps 5, 2) -> [1, 4, 5]
    expect(getVoicings('Csus2').map((v) => v.fingers)).toEqual([
      [1, 2, 5],
      [1, 3, 5],
      [1, 4, 5],
    ])

    // Diminished 1st inversion (gaps 3, 6) -> [1, 2, 5]
    expect(getVoicings('Cdim')[1]?.fingers).toEqual([1, 2, 5])

    // Seventh chords: root [1,2,3,5], 1st inv (gap3=2) -> [1,2,4,5], 2nd/3rd inv
    expect(getVoicings('C7').map((v) => v.fingers)).toEqual([
      [1, 2, 3, 5],
      [1, 2, 4, 5],
      [1, 2, 3, 5],
      [1, 2, 3, 5],
    ])

    // add9: 2nd inv (gap3=2) -> [1,2,4,5], 3rd inv (gaps 5,2,2) -> [1,3,4,5]
    expect(getVoicings('Cadd9').map((v) => v.fingers)).toEqual([
      [1, 2, 3, 5],
      [1, 2, 3, 5],
      [1, 2, 4, 5],
      [1, 3, 4, 5],
    ])

    // Power chord ('5'): root (gap 7) -> [1, 5], 1st inv (gap 5) -> [1, 4]
    expect(getVoicings('C5').map((v) => v.fingers)).toEqual([
      [1, 5],
      [1, 4],
    ])

    // Fallback for uncommon lengths
    expect(computeRightHandFingers([0])).toEqual([1])
    expect(computeRightHandFingers([0, 2, 4, 7, 11])).toEqual([1, 2, 3, 4, 5])
  })

  it('exhaustively validates all 1,452 dynamic two-hand piano slash chords (12 × 11 × 11) with MI 5 bass and strictly above MD voicing in 0..23', () => {
    let slashCount = 0

    for (const def of PIANO_CHORD_CATALOG) {
      const rootSemitone = NOTE_TO_SEMITONE[def.root]
      const expectedIntervals = PIANO_CHORD_INTERVALS[def.quality]
      const expectedBasePitchClasses = new Set(
        expectedIntervals.map((i) => (rootSemitone + i) % 12),
      )

      for (const bass of MAJOR_MUSICAL_KEYS) {
        if (bass === def.root) continue
        slashCount += 1

        const bassSemitone = NOTE_TO_SEMITONE[bass]
        const resolved = resolveChordDiagram(`${def.symbol}/${bass}`, 'piano')
        expect(resolved.isBaseFallback).toBe(false)
        expect(resolved.definition).not.toBeNull()
        expect(resolved.definition?.instrument).toBe('piano')
        if (!resolved.definition || resolved.definition.instrument !== 'piano') continue

        const slashDef = resolved.definition
        expect(slashDef.symbol).toBe(`${def.symbol}/${bass}`)
        expect(slashDef.voicings.length).toBeGreaterThanOrEqual(1)
        expect(slashDef.voicings.length).toBeLessThanOrEqual(2)

        const seenLabels = new Set<string>()
        slashDef.voicings.forEach((v, idx) => {
          expect(v.bassKey).toBe(bassSemitone)
          expect(v.keys[0]).toBe(bassSemitone)
          expect(v.hands[0]).toBe('left')
          expect(v.fingers[0]).toBe(5)

          const rhKeys = v.keys.slice(1)
          expect(rhKeys).toHaveLength(expectedIntervals.length)
          expect(rhKeys[0]).toBeGreaterThan(bassSemitone)
          expect(rhKeys[rhKeys.length - 1]).toBeLessThanOrEqual(23)

          for (let i = 1; i < v.keys.length; i += 1) {
            expect(v.keys[i]).toBeGreaterThan(v.keys[i - 1])
            expect(v.hands[i]).toBe('right')
            expect(v.fingers[i]).toBeGreaterThanOrEqual(1)
            expect(v.fingers[i]).toBeLessThanOrEqual(5)
            if (i > 1) {
              expect(v.fingers[i]).toBeGreaterThan(v.fingers[i - 1])
            }
          }

          expect(new Set(rhKeys.map((k) => k % 12))).toEqual(
            expectedBasePitchClasses,
          )
          expect(rhKeys).toContain(v.rootKey)
          expect(v.rootKey % 12).toBe(rootSemitone)

          const expectedLabel =
            slashDef.voicings.length > 1
              ? `Bajo en ${bass} (Pos. ${idx + 1})`
              : `Bajo en ${bass}`
          expect(v.label).toBe(expectedLabel)
          expect(seenLabels.has(v.label)).toBe(false)
          seenLabels.add(v.label)
        })
      }
    }

    expect(slashCount).toBe(1452)
  })

  it('resolves concrete piano slash chords, enharmonics, aliases, redundant root slash, and unavailable symbols cleanly', () => {
    // G/B duplicates B one octave up in MD -> keys [11, 14, 19, 23]
    const gb = resolveChordDiagram('G/B', 'piano')
    expect(gb.definition?.instrument).toBe('piano')
    if (gb.definition?.instrument === 'piano') {
      expect(gb.isBaseFallback).toBe(false)
      expect(gb.definition.voicings[0]).toMatchObject({
        bassKey: 11,
        keys: [11, 14, 19, 23],
        hands: ['left', 'right', 'right', 'right'],
        fingers: [5, 1, 3, 5],
        rootKey: 19,
        notes: ['B', 'D', 'G', 'B'],
      })
    }

    // Extreme upper-register slash chord A#maj7/B stays strictly within 0..23
    const highSlash = resolveChordDiagram('A#maj7/B', 'piano')
    expect(highSlash.definition?.instrument).toBe('piano')
    if (highSlash.definition?.instrument === 'piano') {
      expect(highSlash.definition.voicings[0]?.keys.at(-1)).toBeLessThanOrEqual(
        23,
      )
      expect(highSlash.definition.voicings[0]?.bassKey).toBe(11)
    }

    // Flat & Unicode spellings
    const bbSlash = resolveChordDiagram('Bb/D', 'piano')
    expect(bbSlash.definition?.symbol).toBe('A#/D')

    const unicodeSharp = resolveChordDiagram('F♯m/C♯', 'piano')
    expect(unicodeSharp.definition?.symbol).toBe('F#m/C#')

    // Redundant bass === root (G/G) resolves as standard G without bassKey
    const sameBass = resolveChordDiagram('G/G', 'piano')
    expect(sameBass.isBaseFallback).toBe(false)
    expect(sameBass.definition?.symbol).toBe('G')
    if (sameBass.definition?.instrument === 'piano') {
      expect(sameBass.definition.voicings[0]?.bassKey).toBeUndefined()
    }

    // Exotic / unsupported chord returns null definition safely
    const exotic = resolveChordDiagram('C13b9', 'piano')
    expect(exotic.definition).toBeNull()
  })

  it('filters PIANO_CHORD_CATALOG by flat search, alias, root, and quality, and scopes voicing storage keys per instrument', () => {
    expect(
      filterChordLibrary(
        PIANO_CHORD_CATALOG,
        { ...DEFAULT_CHORD_LIBRARY_FILTERS, query: 'Bbm7' },
        'piano',
      ).map((c) => c.symbol),
    ).toEqual(['A#m7'])

    expect(
      filterChordLibrary(
        PIANO_CHORD_CATALOG,
        { ...DEFAULT_CHORD_LIBRARY_FILTERS, query: 'Dsus' },
        'piano',
      ).map((c) => c.symbol),
    ).toEqual(['Dsus2', 'Dsus4'])

    expect(
      filterChordLibrary(
        PIANO_CHORD_CATALOG,
        { ...DEFAULT_CHORD_LIBRARY_FILTERS, root: 'G', quality: 'minor' },
        'piano',
      ).map((c) => c.symbol),
    ).toEqual(['Gm'])

    expect(getVoicingStorageKey('guitar', 'G')).toBe('guitar:G')
    expect(getVoicingStorageKey('piano', 'G')).toBe('piano:G')
  })
})
