import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { MemoryRouter } from 'react-router-dom'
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

function renderHomePage() {
  return render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  )
}

describe('HomePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useSessionStore.setState({
      isAuthenticated: true,
      loading: false,
      profile: {
        id: 'user-1',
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

    renderHomePage()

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

  it('renders Hojas de acordes and Biblioteca de acordes as active Links with "Disponible" badges, reduced-motion guards, plus 4 upcoming buttons', () => {
    renderHomePage()

    expect(
      screen.getByRole('heading', { level: 2, name: 'Módulos y cuenta' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 3, name: 'Mi cuenta' }),
    ).toBeInTheDocument()

    const heroLink = screen.getByRole('link', { name: /Hojas de acordes/ })
    expect(heroLink).toHaveAttribute('href', '/chord-sheets')
    expect(heroLink).toHaveClass(
      'motion-reduce:translate-none',
      'motion-reduce:transform-none',
    )
    expect(heroLink.querySelector('h1, h2, h3, h4, h5, h6')).toBeNull()
    const arrowWrapper = Array.from(heroLink.querySelectorAll('span')).find(
      (el) =>
        el.classList.contains('motion-reduce:translate-none') &&
        el.classList.contains('motion-reduce:transform-none'),
    )
    expect(arrowWrapper).toBeInTheDocument()

    const chordLibraryLink = screen.getByRole('link', {
      name: /Biblioteca de acordes/,
    })
    expect(chordLibraryLink).toHaveAttribute('href', '/chord-library')
    expect(chordLibraryLink).toHaveClass(
      'motion-reduce:translate-none',
      'motion-reduce:transform-none',
    )
    expect(chordLibraryLink.querySelector('h1, h2, h3, h4, h5, h6')).toBeNull()

    const upcomingButtons = [
      screen.getByRole('button', { name: /Mis composiciones/ }),
      screen.getByRole('button', { name: /Repertorios/ }),
      screen.getByRole('button', { name: /Tablaturas/ }),
      screen.getByRole('button', { name: /Partituras/ }),
    ]

    expect(upcomingButtons).toHaveLength(4)
    for (const button of upcomingButtons) {
      expect(button.tagName).toBe('BUTTON')
      expect(button).toHaveAttribute('type', 'button')
      expect(button.querySelector('h1, h2, h3, h4, h5, h6')).toBeNull()
    }

    expect(screen.getAllByText('Disponible')).toHaveLength(2)
    expect(screen.getAllByText('Próximamente')).toHaveLength(4)

    const chordPreview = screen.getByText('Am · G · C · F')
    expect(chordPreview).toHaveAttribute('aria-hidden', 'true')
    const instrumentsPreview = screen.getByText('Guitarra · Piano')
    expect(instrumentsPreview).not.toHaveAttribute('aria-hidden', 'true')
  })

  it('fires per-module Spanish toasts for upcoming cards without navigation and keeps focus', async () => {
    const user = userEvent.setup()
    const initialPath = window.location.pathname
    renderHomePage()

    const expected: Array<[RegExp, string, string]> = [
      [
        /Mis composiciones/,
        'Mis composiciones estarán disponibles próximamente.',
        'home-module-compositions',
      ],
      [
        /Repertorios/,
        'Repertorios estarán disponibles próximamente.',
        'upcoming-module-setlists',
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

    const tabsButton = screen.getByRole('button', { name: /Tablaturas/ })
    tabsButton.focus()
    await user.keyboard('{Enter}')
    expect(tabsButton).toHaveFocus()
    expect(window.location.pathname).toBe(initialPath)
  })

  it('FR-10/EC-9: requests logout and disables Hero link, upcoming cards, and logout while signingOut', async () => {
    const user = userEvent.setup()
    const { rerender } = renderHomePage()

    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    expect(useSessionStore.getState().logoutRequestId).toBe(1)

    act(() => {
      useSessionStore.setState({ signingOut: true })
    })
    rerender(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('button', { name: /Cerrando sesión…/ }),
    ).toBeDisabled()

    const heroLink = screen.getByRole('link', { name: /Hojas de acordes/ })
    expect(heroLink).toHaveAttribute('aria-disabled', 'true')
    expect(heroLink).toHaveAttribute('tabindex', '-1')
    const clickEvent = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
    })
    fireEvent(heroLink, clickEvent)
    expect(clickEvent.defaultPrevented).toBe(true)

    const chordLibraryLink = screen.getByRole('link', {
      name: /Biblioteca de acordes/,
    })
    expect(chordLibraryLink).toHaveAttribute('aria-disabled', 'true')
    expect(chordLibraryLink).toHaveAttribute('tabindex', '-1')
    const libraryClickEvent = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
    })
    fireEvent(chordLibraryLink, libraryClickEvent)
    expect(libraryClickEvent.defaultPrevented).toBe(true)

    expect(
      screen.getByRole('button', { name: /Mis composiciones/ }),
    ).toBeDisabled()
    expect(screen.getByRole('button', { name: /Repertorios/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Tablaturas/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Partituras/ })).toBeDisabled()
  })

  it('EC-1 & EC-4: renders cleanly for null profile, non-alphabetic first tokens, and unbreakable long names/emails with a single <h1>', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 28, 9, 0))
    useSessionStore.setState({ profile: null })

    const { unmount } = renderHomePage()

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Buenos días' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Músico')).toBeInTheDocument()
    unmount()

    useSessionStore.setState({
      profile: {
        id: 'u-emoji',
        displayName: '🎸 123',
        email: 'superlongunbreakablemusicianaddress@subdomain.melodium.example.com',
        photoURL: null,
      },
    })
    renderHomePage()
    // Non-alphabetic display name falls back gracefully in greeting without awkward punctuation
    expect(
      screen.getByRole('heading', { level: 1, name: 'Buenos días' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })

  it('AC-9: has zero axe accessibility violations across document.body', async () => {
    renderHomePage()
    expect(
      await axe(document.body, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
