import { beforeEach, describe, expect, it, vi } from 'vitest'

const {
  subscribeAuthMock,
  signOutUserMock,
  hasCurrentAuthUserMock,
  unsubscribeMock,
  toastErrorMock,
} = vi.hoisted(() => ({
  subscribeAuthMock: vi.fn(),
  signOutUserMock: vi.fn(),
  hasCurrentAuthUserMock: vi.fn(),
  unsubscribeMock: vi.fn(),
  toastErrorMock: vi.fn(),
}))

vi.mock('@/features/auth/apis/services/auth.service', () => ({
  subscribeAuth: subscribeAuthMock,
  signOutUser: signOutUserMock,
  hasCurrentAuthUser: hasCurrentAuthUserMock,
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
    hasCurrentAuthUserMock.mockReturnValue(true)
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

  it('FR-10/EC-12: invokes onSignOut BEFORE setSession(false, null), clears profile, and resets signingOut when session ends', () => {
    const events: string[] = []
    const onSignOut = vi.fn(() => {
      events.push(
        `onSignOut(auth=${String(useSessionStore.getState().isAuthenticated)})`,
      )
    })
    start({ onSignOut })

    authListener()({
      uid: 'u1',
      displayName: 'Ana',
      email: 'ana@example.com',
      photoURL: null,
    })
    useSessionStore.getState().setSigningOut(true)

    const unsubSession = useSessionStore.subscribe((state, prev) => {
      if (prev.isAuthenticated && !state.isAuthenticated) {
        events.push('sessionCleared')
      }
    })

    authListener()(null)
    unsubSession()

    expect(useAuthStore.getState().user).toBeNull()
    expect(useSessionStore.getState().isAuthenticated).toBe(false)
    expect(useSessionStore.getState().profile).toBeNull()
    expect(useSessionStore.getState().signingOut).toBe(false)
    expect(onSignOut).toHaveBeenCalledTimes(1)
    expect(events).toEqual(['onSignOut(auth=true)', 'sessionCleared'])
  })

  it('does not invoke onSignOut if there was never an active session', () => {
    const onSignOut = vi.fn()
    start({ onSignOut })

    authListener()(null)

    expect(onSignOut).not.toHaveBeenCalled()
    expect(useSessionStore.getState().loading).toBe(false)
    expect(useSessionStore.getState().profile).toBeNull()
  })

  it('FR-10/EC-9: ignores unauthenticated requestLogout, sets signingOut when authenticated, and guards duplicate in-flight calls', async () => {
    let resolveSignOut!: () => void
    signOutUserMock.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveSignOut = resolve
        }),
    )
    start()

    // Unauthenticated requestLogout is a strict no-op
    useSessionStore.getState().requestLogout()
    expect(useSessionStore.getState().signingOut).toBe(false)
    expect(signOutUserMock).not.toHaveBeenCalled()

    // Sign in first, then verify duplicate in-flight calls collapse to one
    authListener()({
      uid: 'u1',
      displayName: 'Ana',
      email: 'ana@example.com',
      photoURL: null,
    })

    useSessionStore.getState().requestLogout()
    useSessionStore.getState().requestLogout()

    expect(useSessionStore.getState().signingOut).toBe(true)
    expect(signOutUserMock).toHaveBeenCalledTimes(1)

    resolveSignOut()
    await Promise.resolve()
  })

  it('FR-10/EC-10: signOut failure resets signingOut and shows Spanish error toast only while still authenticated', async () => {
    signOutUserMock.mockRejectedValueOnce(new Error('offline'))
    start()

    authListener()({
      uid: 'u1',
      displayName: 'Ana',
      email: 'ana@example.com',
      photoURL: null,
    })

    useSessionStore.getState().requestLogout()

    await vi.waitFor(() => {
      expect(signOutUserMock).toHaveBeenCalledTimes(1)
      expect(useSessionStore.getState().signingOut).toBe(false)
      expect(toastErrorMock).toHaveBeenCalledWith(
        'No se pudo cerrar sesión. Intenta de nuevo.',
        { id: 'auth-logout-error' },
      )
    })

    // If session already ended in another tab before signOut rejects, skip error toast
    toastErrorMock.mockClear()
    let rejectLate!: (err: Error) => void
    signOutUserMock.mockImplementationOnce(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectLate = reject
        }),
    )
    useSessionStore.getState().requestLogout()
    expect(useSessionStore.getState().signingOut).toBe(true)

    authListener()(null)
    rejectLate(new Error('late network error'))
    await Promise.resolve()
    await Promise.resolve()

    expect(toastErrorMock).not.toHaveBeenCalled()
    expect(useSessionStore.getState().signingOut).toBe(false)
  })

  it('dispose unsubscribes auth and store listeners', () => {
    const dispose = start()
    dispose()

    expect(unsubscribeMock).toHaveBeenCalledTimes(1)
  })

  it('EC-6: direct uid-A -> uid-B transition invokes onSignOut BEFORE setSession and resets stale auth errors/loading/signingOut', () => {
    const events: string[] = []
    const onSignOut = vi.fn(() => {
      events.push(`onSignOut(profile=${useSessionStore.getState().profile?.id ?? 'null'})`)
    })
    start({ onSignOut })

    useAuthStore.setState({ error: 'Stale error', loading: true })
    authListener()({
      uid: 'u1',
      displayName: 'User A',
      email: 'a@example.com',
      photoURL: null,
    })
    expect(useAuthStore.getState().error).toBeNull()
    expect(useAuthStore.getState().loading).toBe(false)
    expect(onSignOut).not.toHaveBeenCalled()

    // Direct account switch without intermediate null clears prior user cache and resets signingOut
    useSessionStore.getState().setSigningOut(true)
    authListener()({
      uid: 'u2',
      displayName: 'User B',
      email: 'b@example.com',
      photoURL: null,
    })
    expect(onSignOut).toHaveBeenCalledTimes(1)
    expect(events).toEqual(['onSignOut(profile=u1)'])
    expect(useSessionStore.getState().profile?.id).toBe('u2')
    expect(useSessionStore.getState().signingOut).toBe(false)
  })

  it('clears auth errors & invokes onSignOut on listener error (even from an active session) and releases signingOut on cross-tab sign-out race', async () => {
    const onSignOut = vi.fn()
    start({ onSignOut })

    authListener()({
      uid: 'u1',
      displayName: 'Ana',
      email: 'ana@example.com',
      photoURL: null,
    })
    useAuthStore.setState({ error: 'Stale auth error', loading: true })

    const errorCb = subscribeAuthMock.mock.calls[0][1] as
      | ((err: Error) => void)
      | undefined
    expect(typeof errorCb).toBe('function')
    errorCb?.(new Error('Auth init failed'))

    expect(onSignOut).toHaveBeenCalledTimes(1)
    expect(useAuthStore.getState().error).toBeNull()
    expect(useAuthStore.getState().loading).toBe(false)
    expect(useSessionStore.getState().loading).toBe(false)
    expect(useSessionStore.getState().isAuthenticated).toBe(false)

    // Multi-tab sign-out race: store still believes user is authenticated while Firebase auth.currentUser is already null
    authListener()({
      uid: 'u2',
      displayName: 'Luis',
      email: 'luis@example.com',
      photoURL: null,
    })
    hasCurrentAuthUserMock.mockReturnValueOnce(false)
    signOutUserMock.mockResolvedValueOnce(undefined)
    useSessionStore.getState().requestLogout()
    expect(useSessionStore.getState().signingOut).toBe(true)

    await vi.waitFor(() => {
      expect(useSessionStore.getState().signingOut).toBe(false)
    })
  })
})
