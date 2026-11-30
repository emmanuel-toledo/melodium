import { describe, expect, it } from 'vitest'
import { formatHomeDate } from '@/features/home/utils/formatHomeDate'

describe('formatHomeDate', () => {
  it('FR-2/D13: formats a date in Spanish short form without comma and capitalized', () => {
    // 2026-11-28 is a Saturday in local time
    const saturday = new Date(2026, 10, 28, 14, 30)
    expect(formatHomeDate(saturday)).toBe('Sábado 28 de noviembre')
  })

  it('FR-2: formats single-digit days and accented months cleanly without commas', () => {
    // 2026-03-04 is a Wednesday in local time
    const wednesday = new Date(2026, 2, 4, 9, 0)
    const formatted = formatHomeDate(wednesday)

    expect(formatted).toBe('Miércoles 4 de marzo')
    expect(formatted).not.toContain(',')
  })
})
