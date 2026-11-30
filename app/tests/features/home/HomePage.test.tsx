import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { toastInfoMock } = vi.hoisted(() => ({
  toastInfoMock: vi.fn(),
}))

vi.mock('sonner', () => ({
  toast: {
    info: toastInfoMock,
  },
}))

import { HomePage } from '@/features/home/pages/HomePage'
import { useSessionStore } from '@/shared/stores/session.store'

describe('HomePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useSessionStore.setState({
      isAuthenticated: true,
      loading: false,
      profile: {
        displayName: 'Emmanuel Toledo',
        email: 'emmanuel@example.com',
        photoURL: null,
      },
      signingOut: false,
      logoutRequestId: 0,
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('FR-2/FR-3/FR-4: renders short Spanish date, adaptive greeting, and official description', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 28, 15, 30))

    render(<HomePage />)

    expect(screen.getByText('Sábado 28 de noviembre')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Buenas tardes, Emmanuel' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Tu espacio para centralizar, escribir y organizar tus composiciones musicales en un solo lugar.',
      ),
    ).toBeInTheDocument()
  })

  it('FR-5/FR-6/D7: renders all 6 Bento cards with valid HTML5 semantics and Hero differentiation', () => {
    render(<HomePage />)

    expect(
      screen.getByRole('heading', { level: 2, name: 'Módulos y cuenta' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 3, name: 'Mi cuenta' }),
    ).toBeInTheDocument()

    const moduleButtons = [
      screen.getByRole('button', { name: /Hojas de acordes/ }),
      screen.getByRole('button', { name: /Mis composiciones/ }),
      screen.getByRole('button', { name: /Repertorios/ }),
      screen.getByRole('button', { name: /Tablaturas/ }),
      screen.getByRole('button', { name: /Partituras/ }),
    ]

    expect(moduleButtons).toHaveLength(5)
    for (const button of moduleButtons) {
      expect(button.tagName).toBe('BUTTON')
      expect(button).toHaveAttribute('type', 'button')
      expect(button.querySelector('h1, h2, h3, h4, h5, h6')).toBeNull()
    }

    expect(screen.getByText('Próximo lanzamiento')).toBeInTheDocument()
    expect(screen.getAllByText('Próximamente')).toHaveLength(4)

    const chordPreview = screen.getByText('Am · G · C · F')
    expect(chordPreview).toHaveAttribute('aria-hidden', 'true')
  })

  it('FR-7/EC-5/EC-13: fires per-module Spanish toasts without navigation and keeps keyboard focus', async () => {
    const user = userEvent.setup()
    const initialPath = window.location.pathname
    render(<HomePage />)

    const expected: Array<[RegExp, string, string]> = [
      [
        /Hojas de acordes/,
        'Hojas de acordes será el primer módulo disponible en Melodium.',
        'home-module-chord-sheets',
      ],
      [
        /Mis composiciones/,
        'Mis composiciones estarán disponibles próximamente.',
        'home-module-compositions',
      ],
      [
        /Repertorios/,
        'Repertorios estarán disponibles próximamente.',
        'home-module-setlists',
      ],
      [
        /Tablaturas/,
        'Tablaturas estarán disponibles próximamente.',
        'home-module-tabs',
      ],
      [
        /Partituras/,
        'Partituras estarán disponibles próximamente.',
        'home-module-sheet-music',
      ],
    ]

    for (const [pattern, message, id] of expected) {
      const button = screen.getByRole('button', { name: pattern })
      await user.click(button)
      expect(toastInfoMock).toHaveBeenCalledWith(message, { id })
    }

    // Keyboard activation keeps focus on the activated card button
    const tabsButton = screen.getByRole('button', { name: /Tablaturas/ })
    tabsButton.focus()
    await user.keyboard('{Enter}')
    expect(tabsButton).toHaveFocus()
    expect(window.location.pathname).toBe(initialPath)
  })

  it('FR-10/EC-9: requests logout and disables all module cards + logout button while signingOut', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<HomePage />)

    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    expect(useSessionStore.getState().logoutRequestId).toBe(1)

    act(() => {
      useSessionStore.setState({ signingOut: true })
    })
    rerender(<HomePage />)

    expect(
      screen.getByRole('button', { name: /Cerrando sesión…/ }),
    ).toBeDisabled()
    expect(screen.getByRole('button', { name: /Hojas de acordes/ })).toBeDisabled()
    expect(
      screen.getByRole('button', { name: /Mis composiciones/ }),
    ).toBeDisabled()
    expect(screen.getByRole('button', { name: /Repertorios/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Tablaturas/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Partituras/ })).toBeDisabled()
  })

  it('EC-1: renders cleanly when session profile is null', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 28, 9, 0))
    useSessionStore.setState({ profile: null })

    render(<HomePage />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'Buenos días' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Músico')).toBeInTheDocument()
  })

  it('AC-9: has zero axe accessibility violations', async () => {
    const { container } = render(<HomePage />)
    expect(await axe(container)).toHaveNoViolations()
  })
})
