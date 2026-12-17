import { act, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { toasterSpy } = vi.hoisted(() => ({
  toasterSpy: vi.fn(),
}))

vi.mock('sonner', () => ({
  Toaster: (props: Record<string, unknown>) => {
    toasterSpy(props)
    return (
      <div
        data-testid="sonner-toaster"
        data-theme={String(props.theme)}
        data-position={String(props.position)}
        data-close-button={String(props.closeButton)}
      />
    )
  },
}))

import { AppToaster } from '@/shared/components/feedback/AppToaster'
import {
  DEFAULT_PREFERENCES,
  usePreferencesStore,
} from '@/shared/stores/preferences.store'

function mockDesktopMedia(initialDesktop: boolean) {
  let matches = initialDesktop
  const listeners = new Set<() => void>()

  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        get matches() {
          return query === '(min-width: 640px)' ? matches : false
        },
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: (_event: string, cb: () => void) => {
          listeners.add(cb)
        },
        removeEventListener: (_event: string, cb: () => void) => {
          listeners.delete(cb)
        },
        dispatchEvent: vi.fn(),
      }) as unknown as MediaQueryList,
  )

  return {
    setDesktop(next: boolean) {
      matches = next
      listeners.forEach((cb) => cb())
    },
  }
}

describe('AppToaster', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    usePreferencesStore.setState({
      ...DEFAULT_PREFERENCES,
      systemTheme: 'light',
      resolvedTheme: 'light',
    })
  })

  it('FR-8/AC-8: renders with closeButton, resolved theme, and bottom-right on desktop', () => {
    mockDesktopMedia(true)
    render(<AppToaster />)

    const toaster = screen.getByTestId('sonner-toaster')
    expect(toaster).toHaveAttribute('data-close-button', 'true')
    expect(toaster).toHaveAttribute('data-theme', 'light')
    expect(toaster).toHaveAttribute('data-position', 'bottom-right')
    expect(toasterSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        containerAriaLabel: 'Notificaciones',
        toastOptions: expect.objectContaining({
          closeButtonAriaLabel: 'Cerrar notificación',
        }),
      }),
    )
  })

  it('FR-8/AC-8: uses top-center on mobile and reacts to viewport & theme changes', () => {
    const media = mockDesktopMedia(false)
    render(<AppToaster />)

    const toaster = screen.getByTestId('sonner-toaster')
    expect(toaster).toHaveAttribute('data-position', 'top-center')

    act(() => {
      media.setDesktop(true)
    })
    expect(toaster).toHaveAttribute('data-position', 'bottom-right')

    act(() => {
      usePreferencesStore.getState().setSystemAndResolvedTheme('dark', 'dark')
    })
    expect(toaster).toHaveAttribute('data-theme', 'dark')
  })
})
