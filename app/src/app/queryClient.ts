import { QueryClient } from '@tanstack/react-query'
import { isApiError } from '@/shared/interfaces/apiError.interface'

/**
 * Retry predicate complying with `react-data` (Spec 003 FR-14 / D22):
 * never retry 4xx client errors (except 429); retry transient errors up to once.
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (
    isApiError(error) &&
    error.status >= 400 &&
    error.status < 500 &&
    error.status !== 429
  ) {
    return false
  }
  return failureCount < 1
}

/** React Query client (react-data: configured in the composition root). */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: shouldRetryQuery,
    },
    mutations: {
      retry: 0,
    },
  },
})
