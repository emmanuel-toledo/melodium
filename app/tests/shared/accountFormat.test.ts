import { describe, expect, it } from 'vitest'
import {
  DEFAULT_ACCOUNT_FALLBACK_NAME,
  getAccountInitials,
  normalizePhotoUrl,
  resolveAccountName,
} from '@/shared/utils/accountFormat'

describe('shared accountFormat', () => {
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

  it('derives up to 2 uppercase Unicode initials (including NFD combining accents) or returns null', () => {
    expect(getAccountInitials('Emmanuel Toledo')).toBe('ET')
    expect(getAccountInitials('Ángel de la Cruz')).toBe('ÁC')
    expect(getAccountInitials('A\u0301ngel de la Cruz')).toBe('ÁC')
    expect(getAccountInitials('Sofía')).toBe('S')
    expect(getAccountInitials('1234 !@#')).toBeNull()
    expect(getAccountInitials(null)).toBeNull()
  })

  it('normalizes photoURL strings safely and rejects relative or non-HTTP(S) schemes', () => {
    expect(normalizePhotoUrl('  https://example.com/a.jpg  ')).toBe(
      'https://example.com/a.jpg',
    )
    expect(normalizePhotoUrl('http://localhost:8080/avatar.png')).toBe(
      'http://localhost:8080/avatar.png',
    )
    expect(normalizePhotoUrl('javascript:alert(1)')).toBeNull()
    expect(normalizePhotoUrl('data:image/png;base64,abc')).toBeNull()
    expect(normalizePhotoUrl('ftp://example.com/a.jpg')).toBeNull()
    expect(normalizePhotoUrl('/relative/avatar.jpg')).toBeNull()
    expect(normalizePhotoUrl('   ')).toBeNull()
    expect(normalizePhotoUrl(null)).toBeNull()
  })
})
