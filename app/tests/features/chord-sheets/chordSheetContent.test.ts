import { describe, expect, it } from 'vitest'
import {
  CHORD_SHEET_SECTIONS,
  computeReadingInstrumentState,
  formatSemitoneOffset,
  insertSectionIntoText,
  parseChordSheetDocument,
  transposeChordSheetContent,
  transposeMusicalKey,
} from '@/features/chord-sheets/utils/chordSheetContent'

describe('chordSheetContent utilities (Spec 003 v1.5.0 FR-24)', () => {
  it('exposes the 7 standard song structure sections in order', () => {
    expect(CHORD_SHEET_SECTIONS.map((s) => s.label)).toEqual([
      'Intro',
      'Verso',
      'Pre-Coro',
      'Coro',
      'Puente',
      'Solo',
      'Outro',
    ])
  })

  it('insertSectionIntoText inserts cleanly at start, mid-line, after single/double newline, with selection, and enforces 50k limit', () => {
    const onEmpty = insertSectionIntoText('', 'Intro', 0, 0)
    expect(onEmpty).toEqual({
      nextText: '[Intro]\n',
      nextCaret: 8,
      inserted: true,
    })

    const onSpacesOnly = insertSectionIntoText('   ', 'Intro', 3, 3)
    expect(onSpacesOnly).toEqual({
      nextText: '   \n[Intro]\n',
      nextCaret: 12,
      inserted: true,
    })

    const afterText = insertSectionIntoText('[Am] [G]', 'Verso', 8, 8)
    expect(afterText).toEqual({
      nextText: '[Am] [G]\n\n[Verso]\n',
      nextCaret: 18,
      inserted: true,
    })

    const afterSingleNewline = insertSectionIntoText(
      '[Am] [G]\n',
      'Coro',
      9,
      9,
    )
    expect(afterSingleNewline).toEqual({
      nextText: '[Am] [G]\n\n[Coro]\n',
      nextCaret: 17,
      inserted: true,
    })

    const afterDoubleNewline = insertSectionIntoText(
      '[Am] [G]\n\n',
      'Puente',
      10,
      10,
    )
    expect(afterDoubleNewline).toEqual({
      nextText: '[Am] [G]\n\n[Puente]\n',
      nextCaret: 19,
      inserted: true,
    })

    const replaceSelection = insertSectionIntoText(
      '[Intro]\nOLD\n[Am]',
      'Solo',
      8,
      11,
    )
    expect(replaceSelection.inserted).toBe(true)
    expect(replaceSelection.nextText).toBe('[Intro]\n\n[Solo]\n\n[Am]')

    const blocked = insertSectionIntoText('a'.repeat(49_998), 'Outro', 49_998, 49_998)
    expect(blocked).toEqual({
      nextText: 'a'.repeat(49_998),
      nextCaret: 49_998,
      inserted: false,
    })
  })

  it('transposeChordSheetContent transposes bracketed chords & slash basses while preserving sections, non-chord brackets, and 50k bound', () => {
    const raw =
      '[Intro]\n[Em]   [D/F#]   [Bb]\n[Verso 1]\n[Em]Me quieren [risas] agi[Bm]tar'

    const unchanged = transposeChordSheetContent(raw, 0)
    expect(unchanged).toEqual({
      nextContent: raw,
      transposedCount: 0,
      exceedsLimit: false,
    })

    const up2 = transposeChordSheetContent(raw, 2)
    expect(up2.exceedsLimit).toBe(false)
    expect(up2.transposedCount).toBe(5)
    expect(up2.nextContent).toBe(
      '[Intro]\n[F#m]   [E/G#]   [C]\n[Verso 1]\n[F#m]Me quieren [risas] agi[C#m]tar',
    )

    // Flat re-transposition normalizes to canonical sharp (EC-44)
    const flatUp1 = transposeChordSheetContent('[Bb]', 1)
    expect(flatUp1.nextContent).toBe('[B]')
    const backDown1 = transposeChordSheetContent(flatUp1.nextContent, -1)
    expect(backDown1.nextContent).toBe('[A#]')

    // Natural-to-sharp expansion exceeding 50,000 chars aborts safely without mutating
    const nearLimit = `${'x'.repeat(49_997)}[A]`
    const overflow = transposeChordSheetContent(nearLimit, 1)
    expect(overflow.exceedsLimit).toBe(true)
    expect(overflow.nextContent).toBe(nearLimit)
  })

  it('transposeMusicalKey preserves major/minor mode across chromatic wrap-around and formatSemitoneOffset formats signed values', () => {
    expect(transposeMusicalKey('Em', 2)).toBe('F#m')
    expect(transposeMusicalKey('Am', -2)).toBe('Gm')
    expect(transposeMusicalKey('G', -2)).toBe('F')
    expect(transposeMusicalKey('A#', 2)).toBe('C')
    expect(transposeMusicalKey('C', -1)).toBe('B')
    expect(transposeMusicalKey('D', 0)).toBe('D')

    expect(formatSemitoneOffset(3)).toBe('+3')
    expect(formatSemitoneOffset(-2)).toBe('-2')
    expect(formatSemitoneOffset(0)).toBe('0')
  })

  it('parseChordSheetDocument parses sections, chords-only lines, hybrid chord-lyric lines, plain lyrics, blank lines, and visual transposition', () => {
    expect(parseChordSheetDocument('   \n  ')).toEqual([])

    const doc = [
      '[Intro]',
      '  [A]   [D/F#]  ',
      '',
      '[Verso 1]',
      'Me [Em]quieren [risas] agi[Bm][G]',
      'Solo letra pura',
      '[Pre-Coro]',
      '[Coro]',
      '[Puente]',
      '[Solo]',
      '[Outro]',
      '[Interludio]',
      '[A]',
    ].join('\n')

    const parsed = parseChordSheetDocument(doc, 2)

    expect(parsed[0]).toEqual({ type: 'section', label: 'Intro', kind: 'intro' })
    expect(parsed[1]).toEqual({
      type: 'chords-only',
      tokens: [
        { type: 'space', text: '  ' },
        { type: 'chord', chord: { symbol: 'B', originalSymbol: 'A' } },
        { type: 'space', text: '   ' },
        { type: 'chord', chord: { symbol: 'E/G#', originalSymbol: 'D/F#' } },
        { type: 'space', text: '  ' },
      ],
    })
    expect(parsed[2]).toEqual({ type: 'blank' })
    expect(parsed[3]).toEqual({
      type: 'section',
      label: 'Verso 1',
      kind: 'verso',
    })
    expect(parsed[4]).toEqual({
      type: 'chord-lyric',
      segments: [
        { chord: null, lyric: 'Me ' },
        {
          chord: { symbol: 'F#m', originalSymbol: 'Em' },
          lyric: 'quieren [risas] agi',
        },
        { chord: { symbol: 'C#m', originalSymbol: 'Bm' }, lyric: '' },
        { chord: { symbol: 'A', originalSymbol: 'G' }, lyric: '' },
      ],
    })
    expect(parsed[5]).toEqual({ type: 'lyric', text: 'Solo letra pura' })
    expect(parsed[6]).toEqual({
      type: 'section',
      label: 'Pre-Coro',
      kind: 'pre-coro',
    })
    expect(parsed[7]).toEqual({ type: 'section', label: 'Coro', kind: 'coro' })
    expect(parsed[8]).toEqual({
      type: 'section',
      label: 'Puente',
      kind: 'puente',
    })
    expect(parsed[9]).toEqual({ type: 'section', label: 'Solo', kind: 'solo' })
    expect(parsed[10]).toEqual({
      type: 'section',
      label: 'Outro',
      kind: 'outro',
    })
    expect(parsed[11]).toEqual({
      type: 'section',
      label: 'Interludio',
      kind: 'custom',
    })
    // Single valid chord token [A] on its own line is chords-only, never a section (EC-31)
    expect(parsed[12]).toEqual({
      type: 'chords-only',
      tokens: [{ type: 'chord', chord: { symbol: 'B', originalSymbol: 'A' } }],
    })
  })

  it('Spec 008 FR-7: computeReadingInstrumentState adapts guitar capo 1..11 to piano, handles capo 12 & 0-chord sheets, and tracks mod-12 net key shift', () => {
    // Guitar capo 7 viewed in Guitar: keeps capo 7, 0 adaptation
    expect(
      computeReadingInstrumentState({
        originalInstrument: 'guitar',
        viewInstrument: 'guitar',
        originalCapo: 7,
        transposeSemitones: 0,
        hasChords: true,
      }),
    ).toEqual({
      isCapoAdaptedToPiano: false,
      adaptedFromCapo: null,
      capoAdaptationSemitones: 0,
      effectiveDiagramCapo: 7,
      effectiveTransposeSemitones: 0,
      totalDisplaySemitones: 0,
      effectivePitchShiftMod12: 0,
    })

    // Guitar capo 7 viewed in Piano: +7 adaptation, capo 0
    expect(
      computeReadingInstrumentState({
        originalInstrument: 'guitar',
        viewInstrument: 'piano',
        originalCapo: 7,
        transposeSemitones: 0,
        hasChords: true,
      }),
    ).toEqual({
      isCapoAdaptedToPiano: true,
      adaptedFromCapo: 7,
      capoAdaptationSemitones: 7,
      effectiveDiagramCapo: 0,
      effectiveTransposeSemitones: 0,
      totalDisplaySemitones: 7,
      effectivePitchShiftMod12: 7,
    })

    // Guitar capo 7 viewed in Piano + manual +2 st: total +9 st
    expect(
      computeReadingInstrumentState({
        originalInstrument: 'guitar',
        viewInstrument: 'piano',
        originalCapo: 7,
        transposeSemitones: 2,
        hasChords: true,
      }),
    ).toEqual({
      isCapoAdaptedToPiano: true,
      adaptedFromCapo: 7,
      capoAdaptationSemitones: 7,
      effectiveDiagramCapo: 0,
      effectiveTransposeSemitones: 2,
      totalDisplaySemitones: 9,
      effectivePitchShiftMod12: 9,
    })

    // Guitar capo 7 viewed in Piano + manual -7 st: net 0 mod 12 suppresses Am -> Am
    expect(
      computeReadingInstrumentState({
        originalInstrument: 'guitar',
        viewInstrument: 'piano',
        originalCapo: 7,
        transposeSemitones: -7,
        hasChords: true,
      }),
    ).toEqual({
      isCapoAdaptedToPiano: true,
      adaptedFromCapo: 7,
      capoAdaptationSemitones: 7,
      effectiveDiagramCapo: 0,
      effectiveTransposeSemitones: -7,
      totalDisplaySemitones: 0,
      effectivePitchShiftMod12: 0,
    })

    // Guitar capo 12 (exact octave) viewed in Piano: no adaptation needed
    expect(
      computeReadingInstrumentState({
        originalInstrument: 'guitar',
        viewInstrument: 'piano',
        originalCapo: 12,
        transposeSemitones: 0,
        hasChords: true,
      }),
    ).toEqual({
      isCapoAdaptedToPiano: false,
      adaptedFromCapo: null,
      capoAdaptationSemitones: 0,
      effectiveDiagramCapo: 0,
      effectiveTransposeSemitones: 0,
      totalDisplaySemitones: 0,
      effectivePitchShiftMod12: 0,
    })

    // 0-chord Guitar capo 7 sheet viewed in Piano: no adaptation
    expect(
      computeReadingInstrumentState({
        originalInstrument: 'guitar',
        viewInstrument: 'piano',
        originalCapo: 7,
        transposeSemitones: 0,
        hasChords: false,
      }),
    ).toEqual({
      isCapoAdaptedToPiano: false,
      adaptedFromCapo: null,
      capoAdaptationSemitones: 0,
      effectiveDiagramCapo: 0,
      effectiveTransposeSemitones: 0,
      totalDisplaySemitones: 0,
      effectivePitchShiftMod12: 0,
    })

    // Piano original viewed in Guitar: capo remains 0
    expect(
      computeReadingInstrumentState({
        originalInstrument: 'piano',
        viewInstrument: 'guitar',
        originalCapo: 0,
        transposeSemitones: 3,
        hasChords: true,
      }),
    ).toEqual({
      isCapoAdaptedToPiano: false,
      adaptedFromCapo: null,
      capoAdaptationSemitones: 0,
      effectiveDiagramCapo: 0,
      effectiveTransposeSemitones: 3,
      totalDisplaySemitones: 3,
      effectivePitchShiftMod12: 3,
    })
  })
})
