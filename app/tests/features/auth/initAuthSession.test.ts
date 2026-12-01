import { beforeEach, describe, expect, it, vi } from 'vitest'

const { subscribeAuthMock, signOutUserMock, unsubscribeMock, toastErrorMock } =
  vi.hoisted(() => ({
    subscribeAuthMock: vi.fn(),
    signOutUserMock: vi.fn(),
    unsubscribeMock: vi.fn(),
    toastErrorMock: vi.fn(),
  }))

vi.mock('@/features/auth/apis/services/auth.service', () => ({
  subscribeAuth: subscribeAuthMock,
  signOutUser: signOutUserMock,
}))

vi.mock('sonner', () => ({
  toast: {
    error: toastErrorMock,
  },
}))

import { initAuthSession } from '@/features/auth/utils/initAuthSession'
import { useAuthStore } from '@/features/auth/stores/auth.store'
import { useSessionStore } from '@/shared/stores/session.store'

let lastDispose: (() => void) | null = null

/** Starts auth wiring and stores cleanup handle for test teardown. */
function start(options?: Parameters<typeof initAuthSession>[0]) {
  const dispose = initAuthSession(options)
  lastDispose = dispose
  return dispose
}

const authListener = (): ((user: unknown) => void) =>
  subscribeAuthMock.mock.calls[0][0] as (user: unknown) => void

describe('initAuthSession', () => {
  beforeEach(() => {
    lastDispose?.()
    lastDispose = null
    vi.clearAllMocks()
    subscribeAuthMock.mockReturnValue(unsubscribeMock)
    signOutUserMock.mockResolvedValue(undefined)
    useAuthStore.setState({ user: null, loading: false, error: null })
    useSessionStore.setState({
      isAuthenticated: false,
      loading: true,
      profile: null,
      signingOut: false,
      logoutRequestId: 0,
    })
  })

  it('subscribes to auth state and is idempotent', () => {
    const dispose = start()
    const disposeAgain = initAuthSession()

    expect(subscribeAuthMock).toHaveBeenCalledTimes(1)
    expect(disposeAgain).toBe(dispose)
  })

  it('FR-11/D2: atomically syncs auth user and shared SessionProfile on sign-in', () => {
    start()

    authListener()({
      uid: 'u1',
      displayName: 'Ana García',
      email: 'ana@example.com',
      photoURL: 'https://example.com/ana.jpg',
    })

    expect(useAuthStore.getState().user?.uid).toBe('u1')
    expect(useSessionStore.getState().isAuthenticated).toBe(true)
    expect(useSessionStore.getState().profile).toEqual({
      id: 'u1',
      displayName: 'Ana García',
      email: 'ana@example.com',
      photoURL: 'https://example.com/ana.jpg',
    })
    expect(useSessionStore.getState().loading).toBe(false)
  })

  it('FR-10/EC-12: clears profile, resets signingOut, and invokes onSignOut when session ends', () => {
    const onSignOut = vi.fn()
    start({ onSignOut })

    authListener()({
      uid: 'u1',
      displayName: 'Ana',
      email: 'ana@example.com',
      photoURL: null,
    })
    useSessionStore.getState().setSigningOut(true)

    authListener()(null)

    expect(useAuthStore.getState().user).toBeNull()
    expect(useSessionStore.getState().isAuthenticated).toBe(false)
    expect(useSessionStore.getState().profile).toBeNull()
    expect(useSessionStore.getState().signingOut).toBe(false)
    expect(onSignOut).toHaveBeenCalledTimes(1)
  })

  it('does not invoke onSignOut if there was never an active session', () => {
    const onSignOut = vi.fn()
    start({ onSignOut })

    authListener()(null)

    expect(onSignOut).not.toHaveBeenCalled()
    expect(useSessionStore.getState().loading).toBe(false)
    expect(useSessionStore.getState().profile).toBeNull()
  })

  it('FR-10/EC-9: requestLogout sets signingOut and guards against duplicate in-flight calls', async () => {
    let resolveSignOut!: () => void
    signOutUserMock.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveSignOut = resolve
        }),
    )
    start()

    useSessionStore.getState().requestLogout()
    useSessionStore.getState().requestLogout()

    expect(useSessionStore.getState().signingOut).toBe(true)
    expect(signOutUserMock).toHaveBeenCalledTimes(1)

    resolveSignOut()
    await Promise.resolve()
  })

  it('FR-10/EC-10: signOut failure resets signingOut and shows Spanish error toast', async () => {
    signOutUserMock.mockRejectedValue(new Error('offline'))
    start()

    useSessionStore.getState().requestLogout()

    await vi.waitFor(() => {
      expect(signOutUserMock).toHaveBeenCalledTimes(1)
      expect(useSessionStore.getState().signingOut).toBe(false)
      expect(toastErrorMock).toHaveBeenCalledWith(
        'No se pudo cerrar sesión. Intenta de nuevo.',
        { id: 'auth-logout-error' },
      )
    })
  })

  it('dispose unsubscribes auth and store listeners', () => {
    const dispose = start()
    dispose()

    expect(unsubscribeMock).toHaveBeenCalledTimes(1)
  })
})
