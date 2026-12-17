import { axe } from 'jest-axe'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RouteErrorBoundary } from '@/shared/components/feedback/RouteErrorBoundary'
import { NotFound } from '@/shared/pages/NotFound'
import { useSessionStore } from '@/shared/stores/session.store'

function resetSessionStore() {
  useSessionStore.setState({
    isAuthenticated: false,
    loading: false,
    profile: null,
    signingOut: false,
    logoutRequestId: 0,
  })
}

describe('NotFound', () => {
  beforeEach(resetSessionStore)

  it('renders Spanish 404 linking to /login when unauthenticated and / when authenticated', () => {
    const router = createMemoryRouter([{ path: '*', element: <NotFound /> }])
    const { rerender } = render(<RouterProvider router={router} />)

    expect(
      screen.getByRole('heading', { name: 'Página no encontrada' }),
    ).toBeInTheDocument()
    const unauthLink = screen.getByRole('link', { name: 'Volver al inicio' })
    expect(unauthLink).toHaveAttribute('href', '/login')
    expect(unauthLink).toHaveClass('focus-visible:outline-ring')

    act(() => {
      useSessionStore.setState({ isAuthenticated: true })
    })
    const authRouter = createMemoryRouter([
      { path: '*', element: <NotFound /> },
    ])
    rerender(<RouterProvider router={authRouter} />)
    expect(
      screen.getByRole('link', { name: 'Volver al inicio' }),
    ).toHaveAttribute('href', '/')
  })

  it('has zero accessibility violations', async () => {
    const router = createMemoryRouter([{ path: '*', element: <NotFound /> }])
    const { container } = render(<RouterProvider router={router} />)
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('RouteErrorBoundary', () => {
  beforeEach(resetSessionStore)

  function renderThrownError(
    thrown: unknown,
    options?: { onReload?: () => void; initialPath?: string },
  ) {
    const ThrowingRoute = () => {
      throw thrown
    }
    const router = createMemoryRouter(
      [
        {
          path: '*',
          element: <ThrowingRoute />,
          errorElement: <RouteErrorBoundary onReload={options?.onReload} />,
        },
      ],
      { initialEntries: [options?.initialPath ?? '/settings'] },
    )
    return render(<RouterProvider router={router} />)
  }

  it('hides internal Error messages, renders generic Spanish copy, and links by session state', async () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    try {
      const { container, unmount } = renderThrownError(
        new Error('TypeError: Cannot read properties of undefined'),
        { initialPath: '/settings' },
      )

      expect(screen.getByRole('alert')).toBeInTheDocument()
      expect(
        screen.getByRole('heading', { name: 'Algo salió mal' }),
      ).toBeInTheDocument()
      expect(
        screen.getByText(
          'Ocurrió un error inesperado al cargar esta vista. Intenta de nuevo o vuelve al inicio.',
        ),
      ).toBeInTheDocument()
      expect(
        screen.queryByText(/Cannot read properties/i),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Recargar página' }),
      ).not.toBeInTheDocument()
      expect(
        screen.getByRole('link', { name: 'Volver al inicio' }),
      ).toHaveAttribute('href', '/login')
      expect(await axe(container)).toHaveNoViolations()

      unmount()

      act(() => {
        useSessionStore.setState({ isAuthenticated: true })
      })
      renderThrownError('unexpected primitive failure', {
        initialPath: '/chord-sheets',
      })
      expect(
        screen.getByText(
          'Ocurrió un error inesperado al cargar esta vista. Intenta de nuevo o vuelve al inicio.',
        ),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('link', { name: 'Volver al inicio' }),
      ).toHaveAttribute('href', '/')
    } finally {
      consoleErrorSpy.mockRestore()
    }
  })

  it('shows "Recargar página" and hides the no-op "Volver al inicio" link when an error occurs directly on the fallback home or login route', async () => {
    const user = userEvent.setup()
    const onReload = vi.fn()
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    try {
      act(() => {
        useSessionStore.setState({ isAuthenticated: true })
      })

      const { unmount } = renderThrownError(new Error('Home boom'), {
        initialPath: '/',
        onReload,
      })
      expect(
        screen.queryByRole('link', { name: 'Volver al inicio' }),
      ).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Recargar página' }))
      expect(onReload).toHaveBeenCalledTimes(1)
      unmount()

      act(() => {
        useSessionStore.setState({ isAuthenticated: false })
      })
      renderThrownError(new Error('Login boom'), {
        initialPath: '/login',
        onReload,
      })
      expect(
        screen.queryByRole('link', { name: 'Volver al inicio' }),
      ).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Recargar página' }))
      expect(onReload).toHaveBeenCalledTimes(2)
    } finally {
      consoleErrorSpy.mockRestore()
    }
  })

  it('detects lazy chunk load errors (Chrome, Safari, and Vite CSS preload), offers page reload, and passes jest-axe', async () => {
    const user = userEvent.setup()
    const onReload = vi.fn()
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    try {
      act(() => {
        useSessionStore.setState({ isAuthenticated: true })
      })

      const chunkErrors = [
        new TypeError(
          'Failed to fetch dynamically imported module: https://app.test/assets/SettingsPage.js',
        ),
        new TypeError('Load failed'),
        new Error('Unable to preload CSS for /assets/SettingsPage.css'),
      ]

      for (const err of chunkErrors) {
        const { container, unmount } = renderThrownError(err, { onReload })

        expect(
          screen.getByText(
            'No pudimos cargar esta sección. Revisa tu conexión o recarga la página.',
          ),
        ).toBeInTheDocument()
        expect(
          screen.queryByText(/dynamically imported module|Load failed|preload CSS/i),
        ).not.toBeInTheDocument()

        const reloadBtn = screen.getByRole('button', {
          name: 'Recargar página',
        })
        await user.click(reloadBtn)

        expect(
          screen.getByRole('link', { name: 'Volver al inicio' }),
        ).toHaveAttribute('href', '/')
        expect(await axe(container)).toHaveNoViolations()
        unmount()
      }

      expect(onReload).toHaveBeenCalledTimes(chunkErrors.length)
    } finally {
      consoleErrorSpy.mockRestore()
    }
  })
})
