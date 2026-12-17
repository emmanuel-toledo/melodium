/**
 * Normalized transport error contract (react-data, Spec 003 FR-15 / D4).
 * Feature code and UI consume `ApiError`, never raw SDK errors.
 */
export interface ApiError {
  status: number
  message: string
  code?: string
  details?: unknown
}

/** Type guard verifying whether an unknown error matches `ApiError`. */
export function isApiError(error: unknown): error is ApiError {
  if (typeof error !== 'object' || error === null) return false
  const candidate = error as Record<string, unknown>
  return (
    typeof candidate.status === 'number' &&
    Number.isFinite(candidate.status) &&
    typeof candidate.message === 'string'
  )
}
