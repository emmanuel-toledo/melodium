import { describe, expect, it } from 'vitest'
import { CHORD_SHEET_LIMITS } from '@/features/chord-sheets/utils/chordSheetConstants'
import {
  detectUnbracketedChords,
  formatUnbracketedChordsPreview,
  isUnbracketedDetectionDismissed,
  wrapUnbracketedChords,
} from '@/features/chord-sheets/utils/detectUnbracketedChords'

describe('detectUnbracketedChords & wrapUnbracketedChords', () => {
  it('returns empty detection for empty, blank, section-only, and already-bracketed content', () => {
    for (const input of [
      '',
      '   \n\t\n  ',
      '[Intro]\n\n[Verso 1]\n[Coro]',
      '[Am]   [G]   [C]   [F]\nMe quieren agitar',
      '[Em]Me quieren [Bm]agitar\n[Am]Me incitan a [Em]gritar',
      '---\n| |\n(x2)\nN.C.',
    ]) {
      const detection = detectUnbracketedChords(input)
      expect(detection.count).toBe(0)
      expect(detection.matches).toEqual([])
      expect(detection.lineCount).toBe(0)
      expect(detection.uniqueSymbols).toEqual([])
      expect(detection.symbolCounts).toEqual({})

      const wrapped = wrapUnbracketedChords(input)
      expect(wrapped).toEqual({
        nextContent: input,
        wrappedCount: 0,
        lineCount: 0,
        exceedsLimit: false,
      })
    }
  })

  it('detects and wraps standard chord-over-lyric and instrumental chord lines while preserving exact spacing', () => {
    const input = [
      '[Intro]',
      'Am   G   C   F',
      '',
      '[Verso]',
      '      Em        Bm',
      'Me quieren agitar',
      '      Am        Em',
      'Me incitan a gritar',
    ].join('\n')

    const detection = detectUnbracketedChords(input)
    expect(detection.count).toBe(8)
    expect(detection.lineCount).toBe(3)
    expect(detection.uniqueSymbols).toEqual(['Am', 'G', 'C', 'F', 'Em', 'Bm'])
    expect(detection.symbolCounts).toEqual({
      Am: 2,
      G: 1,
      C: 1,
      F: 1,
      Em: 2,
      Bm: 1,
    })

    const wrapped = wrapUnbracketedChords(input)
    expect(wrapped.exceedsLimit).toBe(false)
    expect(wrapped.wrappedCount).toBe(8)
    expect(wrapped.lineCount).toBe(3)
    expect(wrapped.nextContent).toBe(
      [
        '[Intro]',
        '[Am]   [G]   [C]   [F]',
        '',
        '[Verso]',
        '      [Em]        [Bm]',
        'Me quieren agitar',
        '      [Am]        [Em]',
        'Me incitan a gritar',
      ].join('\n'),
    )
    // Idempotency invariant (FR-2)
    expect(detectUnbracketedChords(wrapped.nextContent).count).toBe(0)
  })

  it('EC-1: strictly ignores lyric lines even when words match chord symbols', () => {
    const input = [
      'A veces me voy',
      'Am I dreaming tonight',
      'E res mi luz y mi camino',
      'Am G C F sin corchetes',
      'Verso 1',
      'Coro:',
      'D/F# en la guitarra',
    ].join('\n')

    expect(detectUnbracketedChords(input).count).toBe(0)
    expect(wrapUnbracketedChords(input).nextContent).toBe(input)
  })

  it('EC-2 & EC-3: ignores text inside [...], handles mixed lines, section-prefixed lines, empty [], unclosed [, and orphan ]', () => {
    expect(wrapUnbracketedChords('[Am]   G   [C]   F').nextContent).toBe(
      '[Am]   [G]   [C]   [F]',
    )
    expect(wrapUnbracketedChords('[Intro] Am G C F').nextContent).toBe(
      '[Intro] [Am] [G] [C] [F]',
    )
    expect(wrapUnbracketedChords('[]   Am   G').nextContent).toBe(
      '[]   [Am]   [G]',
    )
    // Unclosed `[` mid-keystroke (EC-8)
    expect(detectUnbracketedChords('[Am').count).toBe(0)
    expect(detectUnbracketedChords('[Am]   [G').count).toBe(0)
    expect(wrapUnbracketedChords('Am   [G').nextContent).toBe('[Am]   [G')
    // Orphan closing `]` rejects entire line safely
    expect(detectUnbracketedChords('Am]   G').count).toBe(0)
    expect(detectUnbracketedChords('[[Am]]').count).toBe(0)
  })

  it('EC-5: disambiguates bare single-letter chords (A-G) via immediate lyric lookahead or explicit repeat marker', () => {
    // Accepted: directly above plain lyric or hybrid ChordPro lyric
    expect(wrapUnbracketedChords('A\nCuando te vuelvo a ver').nextContent).toBe(
      '[A]\nCuando te vuelvo a ver',
    )
    expect(
      wrapUnbracketedChords('A\n[G]Cuando te vuelvo a ver').nextContent,
    ).toBe('[A]\n[G]Cuando te vuelvo a ver')

    // Accepted: explicit repeat marker on same line
    expect(wrapUnbracketedChords('A (x2)').nextContent).toBe('[A] (x2)')
    expect(wrapUnbracketedChords('G x4').nextContent).toBe('[G] x4')
    expect(wrapUnbracketedChords('E ×2').nextContent).toBe('[E] ×2')
    expect(wrapUnbracketedChords('(A  2x)').nextContent).toBe('([A]  2x)')

    // Accepted: 2+ chords on line or compound chord standalone
    expect(wrapUnbracketedChords('A   E').nextContent).toBe('[A]   [E]')
    expect(wrapUnbracketedChords('[A]   E').nextContent).toBe('[A]   [E]')
    expect(wrapUnbracketedChords('Am').nextContent).toBe('[Am]')
    expect(wrapUnbracketedChords('F#').nextContent).toBe('[F#]')
    expect(wrapUnbracketedChords('G7').nextContent).toBe('[G7]')
    expect(wrapUnbracketedChords('D/F#').nextContent).toBe('[D/F#]')

    // Rejected: isolated or followed by blank, section, bracketed chords, separators, numbers, symbols
    for (const rejected of [
      'A',
      'A\n\nOtro verso',
      'A\n[Coro]',
      'A\n[E]   [D]',
      'A\n[Am]   [G]   (x2)',
      'A\n| [Am] | [G] |',
      'A\n---',
      'A\n(x2)',
      'A\n1.',
      'A\n???',
      '| A |',
    ]) {
      expect(detectUnbracketedChords(rejected).count).toBe(0)
    }

    // Two-pass vertical chain: E above lyric is accepted, A above E is rejected
    expect(
      wrapUnbracketedChords('A\nE\nCuando te vuelvo a ver').nextContent,
    ).toBe('A\n[E]\nCuando te vuelvo a ver')
  })

  it('EC-6: supports musical separators, atomic repeat barlines, outer parentheses, and N.C.', () => {
    expect(wrapUnbracketedChords('|: Am | G :|').nextContent).toBe(
      '|: [Am] | [G] :|',
    )
    expect(wrapUnbracketedChords('|:: Am | G ::|').nextContent).toBe(
      '|:: [Am] | [G] ::|',
    )
    expect(wrapUnbracketedChords('| Am | G | C | F | (x2)').nextContent).toBe(
      '| [Am] | [G] | [C] | [F] | (x2)',
    )
    expect(
      wrapUnbracketedChords('Am - G - D/F# - Bm7(b5) - C(add9)').nextContent,
    ).toBe('[Am] - [G] - [D/F#] - [Bm7(b5)] - [C(add9)]')
    expect(wrapUnbracketedChords('Am / G / C / F').nextContent).toBe(
      '[Am] / [G] / [C] / [F]',
    )
    expect(
      wrapUnbracketedChords(
        '(G)   ((Am))   ( C  F )   (( D ))   ([Em]  A7)   (Am  N.C.)   Em7*   (N.C.)',
      ).nextContent,
    ).toBe(
      '([G])   (([Am]))   ( [C]  [F] )   (( [D] ))   ([Em]  [A7])   ([Am]  N.C.)   [Em7]*   (N.C.)',
    )
    expect(wrapUnbracketedChords('(Bm7(b5))   (Am-G)').nextContent).toBe(
      '([Bm7(b5)])   ([Am]-[G])',
    )
    // Hyphenated chord alterations (Bm7-5, Bm7(-5), C7-9) are preserved intact while hyphen separators split cleanly
    expect(wrapUnbracketedChords('(Bm7-5)').nextContent).toBe('([Bm7-5])')
    expect(wrapUnbracketedChords('|Bm7-5|').nextContent).toBe('|[Bm7-5]|')
    expect(wrapUnbracketedChords('Bm7-5,').nextContent).toBe('[Bm7-5],')
    expect(wrapUnbracketedChords('Bm7-5*').nextContent).toBe('[Bm7-5]*')
    expect(wrapUnbracketedChords('(Bm7(-5))   (C7-9)').nextContent).toBe(
      '([Bm7(-5)])   ([C7-9])',
    )
    expect(wrapUnbracketedChords('Am-Bm7-5').nextContent).toBe(
      '[Am]-[Bm7-5]',
    )
    expect(wrapUnbracketedChords('C+, B°, Bø, G5, Dsus4; Aadd9').nextContent).toBe(
      '[C+], [B°], [Bø], [G5], [Dsus4]; [Aadd9]',
    )
  })

  it('EC-7 & EC-9: rejects bare :, unspaced non-bass /, prose punctuation, Am(x2), A-5, empty parens, unbalanced parens, lowercase, and Latin', () => {
    for (const rejected of [
      'A-5',
      'B-9',
      'A:',
      'G: D',
      'C/Am   F',
      'A/B/C',
      'A.',
      'E!',
      'G?',
      'Am(x2)',
      'Am () G',
      'Am (   ) G',
      'Am (\u200B) G',
      '(Am',
      'Am   G)',
      'Am ) G (',
      'Am (x2',
      'Am x2)',
      'Bm7(b5',
      'am   g   c   f',
      'Do   Re   Mi   Fa   Sol   La   Si',
    ]) {
      expect(detectUnbracketedChords(rejected).count).toBe(0)
    }
  })

  it('EC-10: preserves CRLF, legacy CR, Unicode accidentals (deduplicating F♯m/F#m), NBSP, and zero-width spaces', () => {
    const crlfInput = 'G   Bb   F♯m   F#m   E♭maj7\r\nLetra de prueba'
    const detection = detectUnbracketedChords(crlfInput)
    expect(detection.count).toBe(5)
    expect(detection.uniqueSymbols).toEqual(['G', 'Bb', 'F♯m', 'E♭maj7'])
    expect(detection.symbolCounts).toEqual({
      G: 1,
      Bb: 1,
      'F#m': 2,
      Ebmaj7: 1,
    })

    const wrappedCrlf = wrapUnbracketedChords(crlfInput)
    expect(wrappedCrlf.nextContent).toBe(
      '[G]   [Bb]   [F♯m]   [F#m]   [E♭maj7]\r\nLetra de prueba',
    )

    // Standalone legacy Mac CR
    const crInput = 'Am   G\rPrimera línea\rC   F\rSegunda línea'
    expect(wrapUnbracketedChords(crInput).nextContent).toBe(
      '[Am]   [G]\rPrimera línea\r[C]   [F]\rSegunda línea',
    )

    // NBSP and zero-width spaces act strictly as separators outside brackets
    const unicodeSpaces = '\u200BAm\u00A0\u00A0G\u200B'
    expect(wrapUnbracketedChords(unicodeSpaces).nextContent).toBe(
      '\u200B[Am]\u00A0\u00A0[G]\u200B',
    )
  })

  it('EC-11: enforces exact 50,000-char boundary (50,000 allowed, 50,001 rejected without truncation)', () => {
    const exactFit = `${'x'.repeat(CHORD_SHEET_LIMITS.contentMax - 5)}\nAm` // 49,995 + 1 + 2 = 49,998 -> +2 brackets = 50,000
    const fitResult = wrapUnbracketedChords(exactFit)
    expect(fitResult.exceedsLimit).toBe(false)
    expect(fitResult.wrappedCount).toBe(1)
    expect(fitResult.nextContent.length).toBe(CHORD_SHEET_LIMITS.contentMax)

    const overByOne = `${'x'.repeat(CHORD_SHEET_LIMITS.contentMax - 4)}\nAm` // 49,999 -> +2 brackets = 50,001
    const overResult = wrapUnbracketedChords(overByOne)
    expect(overResult.exceedsLimit).toBe(true)
    expect(overResult.wrappedCount).toBe(0)
    expect(overResult.nextContent).toBe(overByOne)
  })

  it('formatUnbracketedChordsPreview formats up to 4 unique symbols with ellipsis on overflow', () => {
    expect(formatUnbracketedChordsPreview(['Am', 'G'])).toBe('Am, G')
    expect(formatUnbracketedChordsPreview(['Am', 'G', 'C', 'F'])).toBe(
      'Am, G, C, F',
    )
    expect(formatUnbracketedChordsPreview(['Am', 'G', 'C', 'F', 'Dm'])).toBe(
      'Am, G, C, F…',
    )
  })

  it('isUnbracketedDetectionDismissed suppresses subsets and re-arms on any new occurrence', () => {
    const initial = detectUnbracketedChords('Am   G\nLetra')
    expect(isUnbracketedDetectionDismissed(initial, null)).toBe(false)
    expect(isUnbracketedDetectionDismissed(initial, initial.symbolCounts)).toBe(
      true,
    )

    // Unrelated lyric edit or partial manual fix stays dismissed
    const partialFixed = detectUnbracketedChords('[Am]   G\nNueva letra')
    expect(
      isUnbracketedDetectionDismissed(partialFixed, initial.symbolCounts),
    ).toBe(true)

    // Adding a new chord symbol or extra occurrence re-enables banner
    const addedNewSymbol = detectUnbracketedChords('Am   G   C\nLetra')
    expect(
      isUnbracketedDetectionDismissed(addedNewSymbol, initial.symbolCounts),
    ).toBe(false)

    const addedExtraAm = detectUnbracketedChords('Am   G   Am\nLetra')
    expect(
      isUnbracketedDetectionDismissed(addedExtraAm, initial.symbolCounts),
    ).toBe(false)

    // Empty detection never reports dismissed
    expect(
      isUnbracketedDetectionDismissed(
        detectUnbracketedChords('Solo letra'),
        initial.symbolCounts,
      ),
    ).toBe(false)
  })

  it('handles 50,000-character chord sheets linearly within performance budget', () => {
    const block = 'Am   G   C   F\nMe quieren agitar y me incitan a gritar\n'
    const repeats = Math.floor(48_000 / block.length)
    const largeSheet = block.repeat(repeats)

    const startedAt = performance.now()
    const detection = detectUnbracketedChords(largeSheet)
    const elapsedMs = performance.now() - startedAt

    expect(detection.count).toBe(repeats * 4)
    expect(elapsedMs).toBeLessThan(100)
  })
})
