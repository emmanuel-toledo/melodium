import { beforeEach, describe, expect, it, vi } from 'vitest'

const {
  initThemeMock,
  initAuthSessionMock,
  disposeAuthMock,
  toastDismissMock,
} = vi.hoisted(() => ({
  initThemeMock: vi.fn(() => vi.fn()),
  initAuthSessionMock: vi.fn(),
  disposeAuthMock: vi.fn(),
  toastDismissMock: vi.fn(),
}))

vi.mock('@/shared/stores/theme.store', () => ({
  initTheme: initThemeMock,
}))

vi.mock('@/features/auth', () => ({
  initAuthSession: initAuthSessionMock,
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
    initAuthSessionMock.mockReturnValue(disposeAuthMock)
  })

  it('initializes theme and auth once (idempotent)', async () => {
    const { bootstrapApp } = await loadBootstrap()

    bootstrapApp()
    bootstrapApp()

    expect(initThemeMock).toHaveBeenCalledTimes(1)
    expect(initAuthSessionMock).toHaveBeenCalledTimes(1)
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
