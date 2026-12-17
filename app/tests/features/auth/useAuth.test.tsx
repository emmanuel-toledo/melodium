import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const signInWithGoogleMock = vi.hoisted(() => vi.fn())

vi.mock('@/features/auth/apis/services/auth.service', () => ({
  signInWithGoogle: signInWithGoogleMock,
  signOutUser: vi.fn(),
  subscribeAuth: vi.fn(),
}))

import { DEFAULT_AUTH_ERROR } from '@/features/auth/utils/authErrors'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useAuthStore } from '@/features/auth/stores/auth.store'

describe('useAuth', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({ user: null, loading: false, error: null })
  })

  it('FR-6: clears error and finishes loading on success', async () => {
    signInWithGoogleMock.mockResolvedValue(undefined)
    const { result } = renderHook(() => useAuth())

    await act(async () => {
      await result.current.signInWithGoogle()
    })

    expect(signInWithGoogleMock).toHaveBeenCalledTimes(1)
    expect(result.current.error).toBeNull()
    expect(result.current.loading).toBe(false)
  })

  it('FR-7: error without Firebase code shows the generic Spanish message', async () => {
    signInWithGoogleMock.mockRejectedValue(new Error('unknown failure'))
    const { result } = renderHook(() => useAuth())

    await act(async () => {
      await result.current.signInWithGoogle()
    })

    expect(result.current.error).toBe(DEFAULT_AUTH_ERROR)
    expect(result.current.loading).toBe(false)
  })

  it('FR-7: network error shows mapped Spanish connection message', async () => {
    signInWithGoogleMock.mockRejectedValue({
      code: 'auth/network-request-failed',
    })
    const { result } = renderHook(() => useAuth())

    await act(async () => {
      await result.current.signInWithGoogle()
    })

    expect(result.current.error).toContain('conexión')
  })

  it('EC-4: cancelling the popup clears error silently', async () => {
    signInWithGoogleMock.mockRejectedValue({
      code: 'auth/popup-closed-by-user',
    })
    const { result } = renderHook(() => useAuth())

    await act(async () => {
      await result.current.signInWithGoogle()
    })

    expect(result.current.error).toBeNull()
  })

  it('clears previous error on a new sign-in attempt', async () => {
    useAuthStore.setState({ error: DEFAULT_AUTH_ERROR })
    signInWithGoogleMock.mockResolvedValue(undefined)
    const { result } = renderHook(() => useAuth())

    await act(async () => {
      await result.current.signInWithGoogle()
    })

    expect(result.current.error).toBeNull()
  })

  it('sets loading to true while sign-in is pending and ignores duplicate synchronous invocations', async () => {
    let resolve!: () => void
    signInWithGoogleMock.mockReturnValue(
      new Promise<void>((r) => {
        resolve = r
      }),
    )
    const { result } = renderHook(() => useAuth())

    act(() => {
      void result.current.signInWithGoogle()
      void result.current.signInWithGoogle()
    })

    await waitFor(() => expect(result.current.loading).toBe(true))
    expect(signInWithGoogleMock).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolve()
    })

    expect(result.current.loading).toBe(false)
  })
})
