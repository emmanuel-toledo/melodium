import { describe, expect, it } from 'vitest'
import {
  extractPreviewLines,
  formatCapo,
  formatCapoBadge,
  formatCharacterCounter,
  formatEditedLabel,
  formatInstrument,
  formatShortSpanishDate,
  formatTempo,
} from '@/features/chord-sheets/utils/formatChordSheet'

describe('formatChordSheet (FR-5 / FR-10 / EC-5 / EC-26 / EC-27)', () => {
  it('formats instrument, capo, capo badge, and tempo labels', () => {
    expect(formatInstrument('guitar')).toBe('Guitarra')
    expect(formatInstrument('piano')).toBe('Piano')
    expect(formatCapo(0)).toBe('Sin capo')
    expect(formatCapo(3)).toBe('Traste 3')
    expect(formatCapoBadge(0)).toBeNull()
    expect(formatCapoBadge(2)).toBe('Capo traste 2')
    expect(formatTempo(null)).toBeNull()
    expect(formatTempo(120)).toBe('120 BPM')
  })

  it('formats short Spanish dates without trailing periods and distinguishes same-day vs later edits', () => {
    const created = new Date(2026, 10, 30, 9, 15)
    const formatted = formatShortSpanishDate(created)
    expect(formatted).not.toContain('.')
    expect(formatted).toContain('30')
    expect(formatted).toContain('2026')

    // Equal timestamps → null
    expect(formatEditedLabel(created, new Date(created.getTime()))).toBeNull()

    // Same calendar day edit → includes HH:mm
    const sameDayEdit = new Date(2026, 10, 30, 14, 5)
    expect(formatEditedLabel(created, sameDayEdit)).toBe(
      `Editada el ${formatted}, 14:05`,
    )

    // Different calendar day edit → date only
    const laterDayEdit = new Date(2026, 11, 2, 10, 0)
    expect(formatEditedLabel(created, laterDayEdit)).toBe(
      `Editada el ${formatShortSpanishDate(laterDayEdit)}`,
    )
  })

  it('extracts the first 3 non-empty lines while preserving indentation', () => {
    const raw =
      '\n   \n    Am      G\r\nHoy vuelvo a cantar\r\n\n    C       F\nCuarta línea'
    expect(extractPreviewLines(raw)).toBe(
      '    Am      G\nHoy vuelvo a cantar\n    C       F',
    )
  })

  it('formats live character counter in Spanish', () => {
    const label = formatCharacterCounter(42500, 50000)
    expect(label).toContain('42')
    expect(label).toContain('50')
    expect(label).toContain('caracteres')
  })
})
