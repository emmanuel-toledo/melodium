import { describe, expect, it } from 'vitest'
import { mapFirestoreError } from '@/shared/apis/firebase/firestoreErrors'
import { isApiError } from '@/shared/interfaces/apiError.interface'

describe('firestoreErrors & isApiError', () => {
  it('recognizes valid ApiError objects and rejects non-matching or non-finite status values', () => {
    expect(isApiError({ status: 404, message: 'No encontrado' })).toBe(true)
    expect(isApiError(null)).toBe(false)
    expect(isApiError('error')).toBe(false)
    expect(isApiError({ status: '404', message: 'bad' })).toBe(false)
    expect(isApiError({ status: Number.NaN, message: 'bad' })).toBe(false)
    expect(isApiError({ status: Number.POSITIVE_INFINITY, message: 'bad' })).toBe(
      false,
    )
  })

  it('returns an existing ApiError unchanged', () => {
    const existing = { status: 403, message: 'Prohibido', code: 'permission-denied' }
    expect(mapFirestoreError(existing)).toBe(existing)
  })

  it('maps known Firestore error codes (with or without prefix) to HTTP-like statuses and Spanish messages', () => {
    expect(mapFirestoreError({ code: 'permission-denied' })).toEqual({
      status: 403,
      code: 'permission-denied',
      message: 'No tienes permiso para realizar esta acción.',
    })
    expect(mapFirestoreError({ code: 'firestore/not-found' })).toEqual({
      status: 404,
      code: 'not-found',
      message: 'No encontramos el recurso solicitado.',
    })
    expect(mapFirestoreError({ code: 'unauthenticated' })).toEqual({
      status: 401,
      code: 'unauthenticated',
      message: 'Tu sesión expiró. Inicia sesión nuevamente.',
    })
    expect(mapFirestoreError({ code: 'invalid-argument' })).toEqual({
      status: 400,
      code: 'invalid-argument',
      message: 'Algunos datos no son válidos. Revisa la información.',
    })
    expect(mapFirestoreError({ code: 'failed-precondition' })).toEqual({
      status: 400,
      code: 'failed-precondition',
      message: 'No se pudo completar la operación por una condición previa.',
    })
    expect(mapFirestoreError({ code: 'resource-exhausted' })).toEqual({
      status: 429,
      code: 'resource-exhausted',
      message: 'Demasiadas solicitudes. Intenta de nuevo en unos momentos.',
    })
    expect(mapFirestoreError({ code: 'unavailable' })).toEqual({
      status: 503,
      code: 'unavailable',
      message: 'No pudimos conectar con el servidor. Intenta de nuevo.',
    })
    expect(mapFirestoreError({ code: 'deadline-exceeded' })).toEqual({
      status: 503,
      code: 'deadline-exceeded',
      message: 'La conexión tardó demasiado. Intenta de nuevo.',
    })
  })

  it('falls back to status 0 for unknown SDK codes, Object.prototype keys, and non-object errors', () => {
    expect(mapFirestoreError({ code: 'internal' })).toEqual({
      status: 0,
      code: 'internal',
      message: 'Ocurrió un error inesperado. Intenta de nuevo.',
    })
    expect(mapFirestoreError({ code: 'constructor' })).toEqual({
      status: 0,
      code: 'constructor',
      message: 'Ocurrió un error inesperado. Intenta de nuevo.',
    })
    expect(mapFirestoreError({ code: 'toString' })).toEqual({
      status: 0,
      code: 'toString',
      message: 'Ocurrió un error inesperado. Intenta de nuevo.',
    })
    expect(mapFirestoreError({ code: '__proto__' })).toEqual({
      status: 0,
      code: '__proto__',
      message: 'Ocurrió un error inesperado. Intenta de nuevo.',
    })
    expect(mapFirestoreError(new Error('network down'))).toEqual({
      status: 0,
      message: 'Ocurrió un error inesperado. Intenta de nuevo.',
    })
    expect(mapFirestoreError(null)).toEqual({
      status: 0,
      message: 'Ocurrió un error inesperado. Intenta de nuevo.',
    })
  })
})
