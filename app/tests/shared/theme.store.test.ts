import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  applyTheme,
  initTheme,
  resolveTheme,
  useThemeStore,
  type ThemePreference,
} from '@/shared/stores/theme.store'

describe('theme.store', () => {
  beforeEach(() => {
    useThemeStore.setState({ theme: 'system', resolvedTheme: 'light' })
    document.documentElement.classList.remove('dark')
    document.documentElement.style.colorScheme = ''
  })

  it('starts in `system` with resolvedTheme defaulting to `light`', () => {
    expect(useThemeStore.getState().theme).toBe('system')
    expect(useThemeStore.getState().resolvedTheme).toBe('light')
  })

  it('setTheme updates state and persists only `theme` in localStorage', () => {
    useThemeStore.getState().setTheme('dark')
    expect(useThemeStore.getState().theme).toBe('dark')

    const stored = JSON.parse(localStorage.getItem('theme') ?? '{}')
    expect(stored.state).toEqual({ theme: 'dark' })
  })

  it('resolveTheme derives light/dark from preference and OS scheme', () => {
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
  })

  it('applyTheme toggles `dark` class and color-scheme on <html>', () => {
    applyTheme('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.style.colorScheme).toBe('dark')

    applyTheme('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.style.colorScheme).toBe('light')
  })

  it('FR-8/D4: initTheme syncs resolvedTheme on init, setTheme, and OS media change', () => {
    let prefersDark = false
    const listeners: Array<() => void> = []

    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          get matches() {
            return prefersDark
          },
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: (_event: string, cb: () => void) => {
            listeners.push(cb)
          },
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }) as unknown as MediaQueryList,
    )

    const dispose = initTheme()
    initTheme() // idempotent

    expect(useThemeStore.getState().resolvedTheme).toBe('light')

    useThemeStore.getState().setTheme('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(useThemeStore.getState().resolvedTheme).toBe('dark')

    useThemeStore.getState().setTheme('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(useThemeStore.getState().resolvedTheme).toBe('light')

    useThemeStore.getState().setTheme('system')
    prefersDark = true
    listeners.forEach((cb) => cb())
    expect(useThemeStore.getState().resolvedTheme).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)

    dispose()
  })

  it('EC-3: corrupt localStorage value falls back to `system`', async () => {
    localStorage.setItem('theme', 'no-es-json')
    vi.resetModules()
    const fresh = await import('@/shared/stores/theme.store')
    expect(fresh.useThemeStore.getState().theme).toBe('system')
  })

  it('EC-3: invalid stored theme falls back to `system`', async () => {
    localStorage.setItem(
      'theme',
      JSON.stringify({ state: { theme: 'purple' }, version: 0 }),
    )
    vi.resetModules()
    const fresh = await import('@/shared/stores/theme.store')
    const stored: ThemePreference = fresh.useThemeStore.getState().theme
    expect(stored).toBe('system')
  })
})
