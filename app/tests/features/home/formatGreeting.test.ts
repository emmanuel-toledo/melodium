import { describe, expect, it } from 'vitest'
import {
  extractFirstName,
  formatGreeting,
  getTimeGreeting,
} from '@/features/home/utils/formatGreeting'

describe('formatGreeting', () => {
  describe('getTimeGreeting (FR-3, EC-6 exact boundaries)', () => {
    it.each([
      ['00:00', 0, 0, 'Buenas noches'],
      ['04:59', 4, 59, 'Buenas noches'],
      ['05:00', 5, 0, 'Buenos días'],
      ['11:59', 11, 59, 'Buenos días'],
      ['12:00', 12, 0, 'Buenas tardes'],
      ['18:59', 18, 59, 'Buenas tardes'],
      ['19:00', 19, 0, 'Buenas noches'],
      ['23:59', 23, 59, 'Buenas noches'],
    ])('returns %s → %s', (_label, hours, minutes, expected) => {
      const date = new Date(2026, 10, 28, hours, minutes)
      expect(getTimeGreeting(date)).toBe(expected)
    })
  })

  describe('extractFirstName (FR-3, EC-1, EC-7)', () => {
    it('extracts trimmed first alphabetic token, skips leading emoji/symbols, strips outer punctuation, and normalizes NFD accents', () => {
      expect(extractFirstName('Emmanuel Toledo')).toBe('Emmanuel')
      expect(extractFirstName('  Emmanuel   Toledo  ')).toBe('Emmanuel')
      expect(extractFirstName('María-José')).toBe('María-José')
      expect(extractFirstName('🎸 Ana')).toBe('Ana')
      expect(extractFirstName('(Ana),')).toBe('Ana')
      expect(extractFirstName('[123]  ¡María-José!')).toBe('María-José')
      expect(extractFirstName('A\u0301ngel Torres')).toBe('Ángel')
    })

    it('returns null when displayName is null, empty, whitespace-only, or purely non-alphabetic', () => {
      expect(extractFirstName(null)).toBeNull()
      expect(extractFirstName('')).toBeNull()
      expect(extractFirstName('   \t  ')).toBeNull()
      expect(extractFirstName('🎸 123 !@#')).toBeNull()
    })
  })

  describe('formatGreeting', () => {
    it('appends first name with comma when displayName is present', () => {
      const afternoon = new Date(2026, 10, 28, 15, 0)
      expect(formatGreeting(afternoon, 'Emmanuel Toledo')).toBe(
        'Buenas tardes, Emmanuel',
      )
    })

    it('EC-1: omits name and comma cleanly when displayName is missing or blank', () => {
      const morning = new Date(2026, 10, 28, 9, 0)
      expect(formatGreeting(morning, null)).toBe('Buenos días')
      expect(formatGreeting(morning, '   ')).toBe('Buenos días')
    })
  })
})
