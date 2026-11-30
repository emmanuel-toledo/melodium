import { describe, expect, it } from 'vitest'
import {
  getAccountInitials,
  normalizePhotoUrl,
  resolveAccountName,
} from '@/features/home/utils/formatAccount'

describe('formatAccount', () => {
  describe('resolveAccountName (FR-9, EC-1, EC-7, EC-8)', () => {
    it('returns normalized trimmed full displayName when available', () => {
      expect(resolveAccountName('  Emmanuel   Toledo  ', 'e@example.com')).toBe(
        'Emmanuel Toledo',
      )
    })

    it('falls back to email local-part when displayName is null or blank', () => {
      expect(resolveAccountName(null, 'melodium.user@example.com')).toBe(
        'melodium.user',
      )
      expect(resolveAccountName('   ', '  guitarist@example.com ')).toBe(
        'guitarist',
      )
    })

    it('falls back to "Músico" when both displayName and valid email local-part are unavailable', () => {
      expect(resolveAccountName(null, null)).toBe('Músico')
      expect(resolveAccountName('', '')).toBe('Músico')
      expect(resolveAccountName('  ', '@example.com')).toBe('Músico')
    })
  })

  describe('getAccountInitials (FR-9, EC-2, EC-7)', () => {
    it('returns 1 uppercase letter for single-word names', () => {
      expect(getAccountInitials('Emmanuel')).toBe('E')
      expect(getAccountInitials('  álvaro  ')).toBe('Á')
    })

    it('returns first letter of first and last word for 2+ word names', () => {
      expect(getAccountInitials('Emmanuel Toledo')).toBe('ET')
      expect(getAccountInitials('Juan de la Cruz')).toBe('JC')
      expect(getAccountInitials('  Ángel   Ñúñez  ')).toBe('ÁÑ')
    })

    it('returns null when displayName is null, blank, or has no alphabetic characters', () => {
      expect(getAccountInitials(null)).toBeNull()
      expect(getAccountInitials('')).toBeNull()
      expect(getAccountInitials('   ')).toBeNull()
      expect(getAccountInitials('🎸 1234 !@#')).toBeNull()
    })

    it('skips non-letter leading characters when deriving initials', () => {
      expect(getAccountInitials('🎸 Ana 42')).toBe('A')
      expect(getAccountInitials('(Ana) -Sofía-')).toBe('AS')
    })
  })

  describe('normalizePhotoUrl (EC-2)', () => {
    it('returns trimmed URL for valid non-empty strings and null otherwise', () => {
      expect(normalizePhotoUrl(' https://example.com/a.png ')).toBe(
        'https://example.com/a.png',
      )
      expect(normalizePhotoUrl(null)).toBeNull()
      expect(normalizePhotoUrl('')).toBeNull()
      expect(normalizePhotoUrl('   ')).toBeNull()
    })
  })
})
