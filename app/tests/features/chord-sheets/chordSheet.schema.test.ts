import { describe, expect, it } from 'vitest'
import type { ChordSheet } from '@/features/chord-sheets/interfaces/chordSheet.interface'
import {
  chordSheetFormSchema,
  DEFAULT_CHORD_SHEET_FORM_VALUES,
  normalizeChordSheetContent,
  toChordSheetFormValues,
  toChordSheetInput,
} from '@/features/chord-sheets/utils/chordSheet.schema'
import { CHORD_SHEET_COPY } from '@/features/chord-sheets/utils/chordSheetConstants'

describe('chordSheet.schema', () => {
  it('validates a complete chord sheet and preserves leading spaces on line 1 while normalizing CRLF', () => {
    const raw = {
      name: '  Lamento Boliviano  ',
      instrument: 'guitar' as const,
      key: 'Em' as const,
      tempo: '120',
      capo: '2',
      content: '      Em        Bm\r\nMe quieren agitar\r\n      Am        Em',
    }

    const result = chordSheetFormSchema.safeParse(raw)
    expect(result.success).toBe(true)

    const input = toChordSheetInput(result.data!)
    expect(input).toEqual({
      name: 'Lamento Boliviano',
      instrument: 'guitar',
      key: 'Em',
      tempo: 120,
      capo: 2,
      content: '      Em        Bm\nMe quieren agitar\n      Am        Em',
    })
  })

  it('accepts optional key ("none" → null) and empty tempo ("" → null) with default capo 0', () => {
    const values = {
      ...DEFAULT_CHORD_SHEET_FORM_VALUES,
      name: 'Improvisación',
      content: 'Am G C F',
    }
    const parsed = chordSheetFormSchema.parse(values)
    expect(toChordSheetInput(parsed)).toEqual({
      name: 'Improvisación',
      instrument: 'guitar',
      key: null,
      tempo: null,
      capo: 0,
      content: 'Am G C F',
    })
  })

  it('rejects blank or >120 trimmed name with exact Spanish validation copy', () => {
    const blank = chordSheetFormSchema.safeParse({
      ...DEFAULT_CHORD_SHEET_FORM_VALUES,
      name: '   ',
      content: 'Am G',
    })
    expect(blank.success).toBe(false)
    expect(blank.error?.issues[0]?.message).toBe(
      CHORD_SHEET_COPY.validation.nameRequired,
    )

    // 120 chars padded with outer spaces should pass after trim
    const paddedValid = chordSheetFormSchema.safeParse({
      ...DEFAULT_CHORD_SHEET_FORM_VALUES,
      name: `  ${'a'.repeat(120)}  `,
      content: 'Am G',
    })
    expect(paddedValid.success).toBe(true)

    const tooLong = chordSheetFormSchema.safeParse({
      ...DEFAULT_CHORD_SHEET_FORM_VALUES,
      name: 'a'.repeat(121),
      content: 'Am G',
    })
    expect(tooLong.success).toBe(false)
    expect(tooLong.error?.issues[0]?.message).toBe(
      CHORD_SHEET_COPY.validation.nameMax,
    )

    // Control characters (\n, \r, \t) inside name are rejected with single-line validation copy
    for (const badName of [
      'Linea 1\nLinea 2',
      'Linea 1\rLinea 2',
      'Titulo\tcon tab',
    ]) {
      const controlCharRes = chordSheetFormSchema.safeParse({
        ...DEFAULT_CHORD_SHEET_FORM_VALUES,
        name: badName,
        content: 'Am G',
      })
      expect(controlCharRes.success, `name=${JSON.stringify(badName)}`).toBe(
        false,
      )
      expect(controlCharRes.error?.issues[0]?.message).toBe(
        CHORD_SHEET_COPY.validation.nameSingleLine,
      )
    }
  })

  it('validates tempo boundaries (20..300) and rejects decimals, letters, and "12e"', () => {
    for (const validTempo of ['', '  ', '20', '120', '300']) {
      const res = chordSheetFormSchema.safeParse({
        ...DEFAULT_CHORD_SHEET_FORM_VALUES,
        name: 'Canción',
        tempo: validTempo,
        content: 'C G',
      })
      expect(res.success).toBe(true)
    }

    for (const badTempo of ['19', '301', '120.5', '-10', '12e', 'abc']) {
      const res = chordSheetFormSchema.safeParse({
        ...DEFAULT_CHORD_SHEET_FORM_VALUES,
        name: 'Canción',
        tempo: badTempo,
        content: 'C G',
      })
      expect(res.success).toBe(false)
      expect(res.error?.issues[0]?.message).toBe(
        CHORD_SHEET_COPY.validation.tempoInvalid,
      )
    }
  })

  it('validates capo bounds (0..12) and content non-blank + 50,000 limit after CRLF normalization', () => {
    const badCapo = chordSheetFormSchema.safeParse({
      ...DEFAULT_CHORD_SHEET_FORM_VALUES,
      name: 'Canción',
      capo: '13',
      content: 'C G',
    })
    expect(badCapo.success).toBe(false)

    const blankContent = chordSheetFormSchema.safeParse({
      ...DEFAULT_CHORD_SHEET_FORM_VALUES,
      name: 'Canción',
      content: '   \n\t  ',
    })
    expect(blankContent.success).toBe(false)
    expect(blankContent.error?.issues[0]?.message).toBe(
      CHORD_SHEET_COPY.validation.contentRequired,
    )

    const exactLimit = chordSheetFormSchema.safeParse({
      ...DEFAULT_CHORD_SHEET_FORM_VALUES,
      name: 'Canción',
      content: 'a'.repeat(50_000),
    })
    expect(exactLimit.success).toBe(true)

    const overLimit = chordSheetFormSchema.safeParse({
      ...DEFAULT_CHORD_SHEET_FORM_VALUES,
      name: 'Canción',
      content: 'a'.repeat(50_001),
    })
    expect(overLimit.success).toBe(false)
    expect(overLimit.error?.issues[0]?.message).toBe(
      CHORD_SHEET_COPY.validation.contentMax,
    )
  })

  it('normalizes legacy \\r and \\r\\n line endings and round-trips toChordSheetFormValues', () => {
    expect(normalizeChordSheetContent('  Am\r\nG\rF')).toBe('  Am\nG\nF')

    const sheet: ChordSheet = {
      id: 'cs-1',
      type: 'chord-sheet',
      authorId: 'user-1',
      name: 'Demo',
      instrument: 'guitar',
      key: null,
      tempo: null,
      capo: 4,
      content: '  Am  G',
      createdAt: new Date(2026, 10, 1),
      updatedAt: new Date(2026, 10, 1),
    }

    expect(toChordSheetFormValues(sheet)).toEqual({
      name: 'Demo',
      instrument: 'guitar',
      key: 'none',
      tempo: '',
      capo: '4',
      content: '  Am  G',
    })

    // Out-of-range stored capo safely falls back to '0'
    expect(toChordSheetFormValues({ ...sheet, capo: 99, key: 'Am', tempo: 95 })).toEqual({
      name: 'Demo',
      instrument: 'guitar',
      key: 'Am',
      tempo: '95',
      capo: '0',
      content: '  Am  G',
    })
  })

  it('accepts piano with capo "0", rejects piano with capo > 0, and coerces/sanitizes instrument & piano capo safely', () => {
    const validPiano = chordSheetFormSchema.safeParse({
      ...DEFAULT_CHORD_SHEET_FORM_VALUES,
      name: 'Balada Piano',
      instrument: 'piano',
      capo: '0',
      content: '[C] [G/B] [Am]',
    })
    expect(validPiano.success).toBe(true)
    expect(toChordSheetInput(validPiano.data!)).toMatchObject({
      instrument: 'piano',
      capo: 0,
    })

    const invalidPianoCapo = chordSheetFormSchema.safeParse({
      ...DEFAULT_CHORD_SHEET_FORM_VALUES,
      name: 'Balada Piano',
      instrument: 'piano',
      capo: '2',
      content: '[C] [G]',
    })
    expect(invalidPianoCapo.success).toBe(false)
    expect(invalidPianoCapo.error?.issues[0]?.path).toEqual(['capo'])

    // Defensive coercion in toChordSheetInput & toChordSheetFormValues
    expect(
      toChordSheetInput({
        ...DEFAULT_CHORD_SHEET_FORM_VALUES,
        name: 'Coerced Piano',
        instrument: 'piano',
        capo: '5',
        content: '[C]',
      }),
    ).toMatchObject({
      instrument: 'piano',
      capo: 0,
    })

    const legacySheet = {
      id: 'cs-legacy',
      type: 'chord-sheet',
      authorId: 'u1',
      name: 'Corrupt',
      instrument: 'ukulele',
      key: null,
      tempo: null,
      capo: 3,
      content: '[C]',
      createdAt: new Date(2026, 10, 1),
      updatedAt: new Date(2026, 10, 1),
    } as unknown as ChordSheet
    expect(toChordSheetFormValues(legacySheet)).toMatchObject({
      instrument: 'guitar',
      capo: '3',
    })

    expect(
      toChordSheetFormValues({
        ...legacySheet,
        instrument: 'piano',
        capo: 4,
      }),
    ).toMatchObject({
      instrument: 'piano',
      capo: '0',
    })
  })
})
