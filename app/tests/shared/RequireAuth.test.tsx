import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { RequireAuth } from '@/shared/components/routes/RequireAuth'
import { useSessionStore } from '@/shared/stores/session.store'

function renderGuard(isAuthenticated: boolean, loading: boolean) {
  useSessionStore.setState({ isAuthenticated, loading, logoutRequestId: 0 })
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: <RequireAuth />,
        children: [{ index: true, element: <p>Private content</p> }],
      },
      { path: '/login', element: <p>Login screen</p> },
    ],
    { initialEntries: ['/'] },
  )
  render(<RouterProvider router={router} />)
  return router
}

describe('RequireAuth', () => {
  beforeEach(() => {
    useSessionStore.setState({
      isAuthenticated: false,
      loading: true,
      logoutRequestId: 0,
    })
  })

  it('shows loading status while auth session is resolving', () => {
    renderGuard(false, true)

    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.getByText('Cargando sesión…')).toBeInTheDocument()
    expect(screen.queryByText('Login screen')).not.toBeInTheDocument()
  })

  it('FR-2: redirects to /login when unauthenticated', () => {
    renderGuard(false, false)

    expect(screen.getByText('Login screen')).toBeInTheDocument()
    expect(screen.queryByText('Private content')).not.toBeInTheDocument()
  })

  it('renders protected child route when authenticated', () => {
    renderGuard(true, false)

    expect(screen.getByText('Private content')).toBeInTheDocument()
    expect(screen.queryByText('Login screen')).not.toBeInTheDocument()
  })
})
