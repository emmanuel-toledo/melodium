import { beforeEach, describe, expect, it, vi } from 'vitest'

const {
  initPreferencesDomMock,
  initAuthSessionMock,
  initPreferencesSyncMock,
  disposeDomMock,
  disposeAuthMock,
  disposeSyncMock,
  toastDismissMock,
} = vi.hoisted(() => ({
  initPreferencesDomMock: vi.fn(),
  initAuthSessionMock: vi.fn(),
  initPreferencesSyncMock: vi.fn(),
  disposeDomMock: vi.fn(),
  disposeAuthMock: vi.fn(),
  disposeSyncMock: vi.fn(),
  toastDismissMock: vi.fn(),
}))

vi.mock('@/shared/stores/preferences.store', () => ({
  initPreferencesDom: initPreferencesDomMock,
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
  const [{ bootstrapApp }, { queryClient }] = await Promise.all([
    import('@/app/bootstrap'),
    import('@/app/queryClient'),
  ])
  return { bootstrapApp, queryClient }
}

describe('bootstrapApp', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    initPreferencesDomMock.mockReturnValue(disposeDomMock)
    initAuthSessionMock.mockReturnValue(disposeAuthMock)
    initPreferencesSyncMock.mockReturnValue(disposeSyncMock)
  })

  it('initializes preferences DOM, auth, and preferences sync once (idempotent)', async () => {
    const { bootstrapApp } = await loadBootstrap()

    bootstrapApp()
    bootstrapApp()

    expect(initPreferencesDomMock).toHaveBeenCalledTimes(1)
    expect(initAuthSessionMock).toHaveBeenCalledTimes(1)
    expect(initPreferencesSyncMock).toHaveBeenCalledTimes(1)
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
})
