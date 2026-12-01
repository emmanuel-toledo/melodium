import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Link, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { useUnsavedChanges } from '@/features/chord-sheets/hooks/useUnsavedChanges'
import { useSessionStore } from '@/shared/stores/session.store'

function TestGuardScreen({
  isDirty,
  isSubmitting = false,
}: {
  isDirty: boolean
  isSubmitting?: boolean
}) {
  const guard = useUnsavedChanges({ isDirty, isSubmitting })
  return (
    <div>
      <Link to="/other">Ir a otra ruta</Link>
      <button type="button" onClick={guard.bypassNextNavigation}>
        Bypass
      </button>
      <button type="button" onClick={guard.resetBypass}>
        ResetBypass
      </button>
      {guard.isBlocked && (
        <div role="dialog">
          <button type="button" onClick={guard.stay}>
            Quedarse
          </button>
          <button type="button" onClick={guard.proceed}>
            Salir
          </button>
        </div>
      )}
    </div>
  )
}

function renderWithRouter(isDirty: boolean, isSubmitting = false) {
  const router = createMemoryRouter(
    [
      {
        path: '/form',
        element: (
          <TestGuardScreen isDirty={isDirty} isSubmitting={isSubmitting} />
        ),
      },
      { path: '/other', element: <div>Destino</div> },
    ],
    { initialEntries: ['/form'] },
  )
  return { ...render(<RouterProvider router={router} />), router }
}

describe('useUnsavedChanges (FR-13 / D14 / EC-19 / EC-21)', () => {
  beforeEach(() => {
    useSessionStore.setState({
      isAuthenticated: true,
      loading: false,
      profile: {
        id: 'u1',
        displayName: 'User',
        email: 'u@example.com',
        photoURL: null,
      },
      signingOut: false,
      logoutRequestId: 0,
    })
  })

  it('blocks navigation when dirty, supports stay/proceed, and guards beforeunload', async () => {
    const user = userEvent.setup()
    renderWithRouter(true)

    const beforeUnloadEvent = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(beforeUnloadEvent)
    expect(beforeUnloadEvent.defaultPrevented).toBe(true)

    await user.click(screen.getByRole('link', { name: 'Ir a otra ruta' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Quedarse' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Ir a otra ruta' }))
    await user.click(screen.getByRole('button', { name: 'Salir' }))
    expect(await screen.findByText('Destino')).toBeInTheDocument()
  })

  it('bypasses navigation synchronously after save and releases when unauthenticated or submitting', async () => {
    const user = userEvent.setup()
    renderWithRouter(true)

    await user.click(screen.getByRole('button', { name: 'Bypass' }))
    await user.click(screen.getByRole('link', { name: 'Ir a otra ruta' }))
    expect(await screen.findByText('Destino')).toBeInTheDocument()

    // While submitting: never blocks
    const { unmount } = renderWithRouter(true, true)
    const submitEvent = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(submitEvent)
    expect(submitEvent.defaultPrevented).toBe(false)
    unmount()

    // When session expires externally: never blocks
    renderWithRouter(true, false)
    act(() => {
      useSessionStore.setState({ isAuthenticated: false, profile: null })
    })
    const expiredEvent = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(expiredEvent)
    expect(expiredEvent.defaultPrevented).toBe(false)
  })
})
