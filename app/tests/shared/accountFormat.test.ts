import { describe, expect, it } from 'vitest'
import {
  DEFAULT_ACCOUNT_FALLBACK_NAME,
  getAccountInitials,
  normalizePhotoUrl,
  resolveAccountName,
} from '@/shared/utils/accountFormat'

describe('shared accountFormat (Spec 004 Promotion Gate)', () => {
  it('resolves displayName, email local-part, default fallback, or custom fallback', () => {
    expect(
      resolveAccountName('  Emmanuel   Toledo  ', 'emmanuel@example.com'),
    ).toBe('Emmanuel Toledo')
    expect(resolveAccountName(null, 'musico.rock@example.com')).toBe(
      'musico.rock',
    )
    expect(resolveAccountName('   ', '   ')).toBe(DEFAULT_ACCOUNT_FALLBACK_NAME)
    expect(resolveAccountName(null, null, 'Invitado')).toBe('Invitado')
  })

  it('derives up to 2 uppercase Unicode initials or returns null', () => {
    expect(getAccountInitials('Emmanuel Toledo')).toBe('ET')
    expect(getAccountInitials('Ángel de la Cruz')).toBe('ÁC')
    expect(getAccountInitials('Sofía')).toBe('S')
    expect(getAccountInitials('1234 !@#')).toBeNull()
    expect(getAccountInitials(null)).toBeNull()
  })

  it('normalizes photoURL strings safely', () => {
    expect(normalizePhotoUrl('  https://example.com/a.jpg  ')).toBe(
      'https://example.com/a.jpg',
    )
    expect(normalizePhotoUrl('   ')).toBeNull()
    expect(normalizePhotoUrl(null)).toBeNull()
  })
})
