import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { signInWithGoogleMock } = vi.hoisted(() => ({
  signInWithGoogleMock: vi.fn(),
}))

vi.mock('@/features/auth/apis/services/auth.service', () => ({
  signInWithGoogle: signInWithGoogleMock,
  signOutUser: vi.fn(),
  subscribeAuth: vi.fn(),
}))

import { LoginPage } from '@/features/auth/pages/LoginPage'
import { useAuthStore } from '@/features/auth/stores/auth.store'
import { useSessionStore } from '@/shared/stores/session.store'

function renderLogin() {
  const router = createMemoryRouter(
    [
      { path: '/login', element: <LoginPage /> },
      { path: '/', element: <p>Private home</p> },
    ],
    { initialEntries: ['/login'] },
  )
  const result = render(<RouterProvider router={router} />)
  return { ...result, router }
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    document.documentElement.classList.remove('dark')
    useAuthStore.setState({ user: null, loading: false, error: null })
    useSessionStore.setState({
      isAuthenticated: false,
      loading: false,
      profile: null,
      signingOut: false,
      logoutRequestId: 0,
    })
  })

  it('FR-4: displays the brand heading and tagline', () => {
    renderLogin()

    expect(
      screen.getByRole('heading', { level: 1, name: 'Melodium' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Tu espacio de composición musical, siempre contigo.'),
    ).toBeInTheDocument()
  })

  it('FR-5: renders the Google sign-in button with aria-busy and disables it while session is still resolving (EC-8)', () => {
    useSessionStore.setState({ loading: true })
    const { rerender } = renderLogin()

    const busyButton = screen.getByRole('button', {
      name: 'Continuar con Google',
    })
    expect(busyButton).toBeDisabled()
    expect(busyButton).toHaveAttribute('aria-busy', 'true')

    useSessionStore.setState({ loading: false })
    rerender(
      <RouterProvider
        router={createMemoryRouter(
          [{ path: '/login', element: <LoginPage /> }],
          { initialEntries: ['/login'] },
        )}
      />,
    )
    const readyButton = screen.getByRole('button', {
      name: 'Continuar con Google',
    })
    expect(readyButton).toBeEnabled()
    expect(readyButton).toHaveAttribute('aria-busy', 'false')
  })

  it('passes jest-axe in default light, dark, light loading+error, and dark loading+error states', async () => {
    const { unmount } = renderLogin()
    expect(
      await axe(document.body, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()

    document.documentElement.classList.add('dark')
    expect(
      await axe(document.body, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
    document.documentElement.classList.remove('dark')
    unmount()

    useAuthStore.setState({
      loading: true,
      error: 'No se pudo iniciar sesión con Google.',
    })
    renderLogin()
    expect(
      await axe(document.body, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()

    document.documentElement.classList.add('dark')
    expect(
      await axe(document.body, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
    document.documentElement.classList.remove('dark')
  })

  it('FR-5: triggers Google sign-in on click', async () => {
    signInWithGoogleMock.mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderLogin()

    await user.click(
      screen.getByRole('button', { name: 'Continuar con Google' }),
    )

    await waitFor(() => expect(signInWithGoogleMock).toHaveBeenCalledTimes(1))
  })

  it('shows loading state without duplicate spinner name and disables button during sign-in', async () => {
    signInWithGoogleMock.mockReturnValue(new Promise<void>(() => undefined))
    const user = userEvent.setup()
    renderLogin()

    await user.click(
      screen.getByRole('button', { name: 'Continuar con Google' }),
    )

    const button = screen.getByRole('button', { name: 'Iniciando sesión…' })
    expect(button).toBeDisabled()
  })

  it('FR-7: renders the Spanish error banner with AlertTitle and description', () => {
    useAuthStore.setState({ error: 'No se pudo iniciar sesión con Google.' })
    renderLogin()

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('No se pudo iniciar sesión')
    expect(alert).toHaveTextContent('No se pudo iniciar sesión con Google.')
  })

  it('EC-4: popup cancellation does not display an error banner', async () => {
    signInWithGoogleMock.mockRejectedValue({
      code: 'auth/popup-closed-by-user',
    })
    const user = userEvent.setup()
    renderLogin()

    await user.click(
      screen.getByRole('button', { name: 'Continuar con Google' }),
    )

    await waitFor(() => expect(signInWithGoogleMock).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it.each([
    ['success', 'resolve' as const],
    ['cancellation', 'cancel' as const],
    ['network error', 'error' as const],
  ])(
    'EC-5: returns focus to the trigger button after popup closes (%s)',
    async (_label, outcome) => {
      let settle: () => void = () => undefined
      signInWithGoogleMock.mockReturnValue(
        new Promise<void>((resolve, reject) => {
          settle = () => {
            if (outcome === 'resolve') resolve()
            else if (outcome === 'cancel')
              reject({ code: 'auth/popup-closed-by-user' })
            else reject({ code: 'auth/network-request-failed' })
          }
        }),
      )
      const user = userEvent.setup()
      renderLogin()

      const button = screen.getByRole('button', {
        name: 'Continuar con Google',
      })
      await user.click(button)

      // Simulate browser popup stealing focus while open.
      button.blur()
      expect(button).not.toHaveFocus()

      settle()

      await waitFor(() => expect(button).toHaveFocus())
      if (outcome === 'error') {
        expect(screen.getByRole('alert')).toHaveTextContent(
          'Sin conexión a internet. Revisa tu red e inténtalo de nuevo.',
        )
      }
    },
  )

  it('FR-3: redirects to / when session is already active', async () => {
    useSessionStore.setState({ isAuthenticated: true })
    renderLogin()

    await waitFor(() =>
      expect(screen.getByText('Private home')).toBeInTheDocument(),
    )
  })
})
