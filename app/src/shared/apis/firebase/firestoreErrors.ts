import { isApiError, type ApiError } from '@/shared/interfaces/apiError.interface'

const FIRESTORE_ERROR_MAP: Record<
  string,
  { status: number; message: string }
> = {
  'permission-denied': {
    status: 403,
    message: 'No tienes permiso para realizar esta acción.',
  },
  'not-found': {
    status: 404,
    message: 'No encontramos el recurso solicitado.',
  },
  unauthenticated: {
    status: 401,
    message: 'Tu sesión expiró. Inicia sesión nuevamente.',
  },
  'invalid-argument': {
    status: 400,
    message: 'Algunos datos no son válidos. Revisa la información.',
  },
  'failed-precondition': {
    status: 400,
    message: 'No se pudo completar la operación por una condición previa.',
  },
  'resource-exhausted': {
    status: 429,
    message: 'Demasiadas solicitudes. Intenta de nuevo en unos momentos.',
  },
  unavailable: {
    status: 503,
    message: 'No pudimos conectar con el servidor. Intenta de nuevo.',
  },
  'deadline-exceeded': {
    status: 503,
    message: 'La conexión tardó demasiado. Intenta de nuevo.',
  },
}

const DEFAULT_FIRESTORE_ERROR: ApiError = {
  status: 0,
  message: 'Ocurrió un error inesperado. Intenta de nuevo.',
}

/**
 * Normalizes Firestore SDK (or unknown) errors into domain-agnostic `ApiError`
 * so feature code and UI never depend on Firebase error internals (Spec 003 FR-15 / D4).
 */
export function mapFirestoreError(error: unknown): ApiError {
  if (isApiError(error)) return error

  if (typeof error === 'object' && error !== null && 'code' in error) {
    const rawCodeValue = (error as { code: unknown }).code
    if (typeof rawCodeValue === 'string' && rawCodeValue.trim().length > 0) {
      const normalizedCode = rawCodeValue.trim().replace(/^firestore\//, '')
      const mapped = Object.hasOwn(FIRESTORE_ERROR_MAP, normalizedCode)
        ? FIRESTORE_ERROR_MAP[normalizedCode]
        : undefined
      if (mapped) {
        return {
          status: mapped.status,
          message: mapped.message,
          code: normalizedCode,
        }
      }
      return {
        ...DEFAULT_FIRESTORE_ERROR,
        code: normalizedCode,
      }
    }
  }

  return DEFAULT_FIRESTORE_ERROR
}
