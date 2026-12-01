import { describe, expect, it } from 'vitest'
import { shouldRetryQuery } from '@/app/queryClient'

describe('queryClient shouldRetryQuery (D22)', () => {
  it('never retries 4xx ApiError responses (except 429)', () => {
    expect(shouldRetryQuery(0, { status: 400, message: 'Bad request' })).toBe(
      false,
    )
    expect(shouldRetryQuery(0, { status: 401, message: 'Unauth' })).toBe(false)
    expect(shouldRetryQuery(0, { status: 403, message: 'Forbidden' })).toBe(
      false,
    )
    expect(shouldRetryQuery(0, { status: 404, message: 'Not found' })).toBe(
      false,
    )
  })

  it('retries 429, 5xx, status 0, and unknown errors up to once', () => {
    expect(shouldRetryQuery(0, { status: 429, message: 'Rate limit' })).toBe(
      true,
    )
    expect(shouldRetryQuery(1, { status: 429, message: 'Rate limit' })).toBe(
      false,
    )
    expect(shouldRetryQuery(0, { status: 503, message: 'Unavailable' })).toBe(
      true,
    )
    expect(shouldRetryQuery(1, { status: 503, message: 'Unavailable' })).toBe(
      false,
    )
    expect(shouldRetryQuery(0, { status: 0, message: 'Offline' })).toBe(true)
    expect(shouldRetryQuery(0, new Error('generic'))).toBe(true)
    expect(shouldRetryQuery(1, new Error('generic'))).toBe(false)
  })
})
