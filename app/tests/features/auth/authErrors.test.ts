import { describe, expect, it } from 'vitest'
import {
  DEFAULT_AUTH_ERROR,
  getAuthErrorCode,
  getAuthErrorMessage,
} from '@/features/auth/utils/authErrors'

describe('authErrors', () => {
  it('FR-7: returns exact Spanish messages for all known Firebase Auth codes', () => {
    expect(getAuthErrorMessage('auth/popup-blocked')).toBe(
      'Tu navegador bloqueó la ventana de Google. Permite las ventanas emergentes e inténtalo de nuevo.',
    )
    expect(getAuthErrorMessage('auth/network-request-failed')).toBe(
      'Sin conexión a internet. Revisa tu red e inténtalo de nuevo.',
    )
    expect(getAuthErrorMessage('auth/too-many-requests')).toBe(
      'Demasiados intentos. Espera un momento y vuelve a intentarlo.',
    )
    expect(getAuthErrorMessage('auth/unauthorized-domain')).toBe(
      'Este dominio no está autorizado para iniciar sesión.',
    )
    expect(getAuthErrorMessage('auth/operation-not-allowed')).toBe(
      'El inicio de sesión con Google no está disponible. Contacta al administrador.',
    )
    expect(getAuthErrorMessage('auth/user-disabled')).toBe(
      'Esta cuenta está deshabilitada.',
    )
    expect(getAuthErrorMessage('auth/web-storage-unsupported')).toBe(
      'Tu navegador bloqueó el almacenamiento necesario para iniciar sesión. Habilita las cookies o intenta en una ventana normal.',
    )
  })

  it('FR-7: falls back to generic Spanish message for unknown or missing codes', () => {
    expect(getAuthErrorMessage('auth/unknown-future-code')).toBe(
      DEFAULT_AUTH_ERROR,
    )
    expect(getAuthErrorMessage(undefined)).toBe(DEFAULT_AUTH_ERROR)
    expect(getAuthErrorMessage('')).toBe(DEFAULT_AUTH_ERROR)
  })

  it('EC-4: ignores popup cancellation silently', () => {
    expect(getAuthErrorMessage('auth/popup-closed-by-user')).toBeNull()
    expect(getAuthErrorMessage('auth/cancelled-popup-request')).toBeNull()
  })

  it('getAuthErrorCode extracts string error codes from Firebase errors', () => {
    expect(getAuthErrorCode({ code: 'auth/popup-blocked' })).toBe(
      'auth/popup-blocked',
    )
    expect(getAuthErrorCode(new Error('x'))).toBeUndefined()
    expect(getAuthErrorCode(null)).toBeUndefined()
    expect(getAuthErrorCode('text')).toBeUndefined()
    expect(getAuthErrorCode({ code: 42 })).toBeUndefined()
  })
})
