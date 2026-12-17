import { beforeEach, describe, expect, it, vi } from 'vitest'

const {
  initPreferencesDomMock,
  syncPreferencesDomMock,
  initAuthSessionMock,
  initPreferencesSyncMock,
  routerSubscribeMock,
  disposeDomMock,
  disposeAuthMock,
  disposeSyncMock,
  disposeRouterMock,
  toastDismissMock,
} = vi.hoisted(() => ({
  initPreferencesDomMock: vi.fn(),
  syncPreferencesDomMock: vi.fn(),
  initAuthSessionMock: vi.fn(),
  initPreferencesSyncMock: vi.fn(),
  routerSubscribeMock: vi.fn(),
  disposeDomMock: vi.fn(),
  disposeAuthMock: vi.fn(),
  disposeSyncMock: vi.fn(),
  disposeRouterMock: vi.fn(),
  toastDismissMock: vi.fn(),
}))

vi.mock('@/routes/app.router', () => ({
  router: {
    subscribe: routerSubscribeMock,
  },
}))

vi.mock('@/shared/stores/preferences.store', () => ({
  initPreferencesDom: initPreferencesDomMock,
  syncPreferencesDom: syncPreferencesDomMock,
}))

vi.mock('@/features/auth', () => ({
  initAuthSession: initAuthSessionMock,
}))

vi.mock('@/features/settings', () => ({
  initPreferencesSync: initPreferencesSyncMock,
}))

vi.mock('sonner', () => ({
  toast: {
    dismiss: toastDismissMock,
  },
}))

/** Imports a fresh module instance (bootstrap is module-level idempotent). */
async function loadBootstrap() {
  vi.resetModules()
  const [{ bootstrapApp, disposeBootstrapApp }, { queryClient }] =
    await Promise.all([
      import('@/app/bootstrap'),
      import('@/app/queryClient'),
    ])
  return { bootstrapApp, disposeBootstrapApp, queryClient }
}

describe('bootstrapApp', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    initPreferencesDomMock.mockReturnValue(disposeDomMock)
    initAuthSessionMock.mockReturnValue(disposeAuthMock)
    initPreferencesSyncMock.mockReturnValue(disposeSyncMock)
    routerSubscribeMock.mockReturnValue(disposeRouterMock)
  })

  it('initializes preferences DOM, router accent sync, auth, and preferences sync once (idempotent)', async () => {
    const { bootstrapApp } = await loadBootstrap()

    bootstrapApp()
    bootstrapApp()

    expect(initPreferencesDomMock).toHaveBeenCalledTimes(1)
    expect(routerSubscribeMock).toHaveBeenCalledTimes(1)
    expect(initAuthSessionMock).toHaveBeenCalledTimes(1)
    expect(initPreferencesSyncMock).toHaveBeenCalledTimes(1)

    const routerListener = routerSubscribeMock.mock.calls[0][0] as (state: {
      location: { pathname: string }
    }) => void
    routerListener({ location: { pathname: '/login' } })
    routerListener({ location: { pathname: '/chord-sheets' } })

    expect(syncPreferencesDomMock).toHaveBeenNthCalledWith(1, '/login')
    expect(syncPreferencesDomMock).toHaveBeenNthCalledWith(2, '/chord-sheets')
  })

  it('FR-10/EC-11/EC-12: onSignOut clears React Query cache and dismisses active toasts', async () => {
    const { bootstrapApp, queryClient } = await loadBootstrap()
    const clearSpy = vi.spyOn(queryClient, 'clear')

    bootstrapApp()

    const { onSignOut } = initAuthSessionMock.mock.calls[0][0] as {
      onSignOut: () => void
    }
    expect(typeof onSignOut).toBe('function')

    onSignOut()

    expect(clearSpy).toHaveBeenCalledTimes(1)
    expect(toastDismissMock).toHaveBeenCalledTimes(1)
    clearSpy.mockRestore()
  })

  it('disposeBootstrapApp tears down all four listeners cleanly and allows re-initialization', async () => {
    const { bootstrapApp, disposeBootstrapApp } = await loadBootstrap()

    bootstrapApp()
    disposeBootstrapApp()

    expect(disposeSyncMock).toHaveBeenCalledTimes(1)
    expect(disposeAuthMock).toHaveBeenCalledTimes(1)
    expect(disposeRouterMock).toHaveBeenCalledTimes(1)
    expect(disposeDomMock).toHaveBeenCalledTimes(1)

    // Second dispose is a no-op; subsequent bootstrap re-attaches listeners cleanly
    disposeBootstrapApp()
    expect(disposeSyncMock).toHaveBeenCalledTimes(1)

    bootstrapApp()
    expect(initPreferencesDomMock).toHaveBeenCalledTimes(2)
    expect(routerSubscribeMock).toHaveBeenCalledTimes(2)
    expect(initAuthSessionMock).toHaveBeenCalledTimes(2)
    expect(initPreferencesSyncMock).toHaveBeenCalledTimes(2)
  })
})
