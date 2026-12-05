import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { createMock, toastSuccessMock, toastErrorMock } = vi.hoisted(() => ({
  createMock: vi.fn(),
  toastSuccessMock: vi.fn(),
  toastErrorMock: vi.fn(),
}))

vi.mock('@/features/chord-sheets/apis/services/chordSheet.service', () => ({
  createChordSheet: createMock,
}))

vi.mock('sonner', () => ({
  toast: {
    success: toastSuccessMock,
    error: toastErrorMock,
  },
}))

import { ChordSheetCreatePage } from '@/features/chord-sheets/pages/ChordSheetCreatePage'
import { useChordSheetEditorStore } from '@/features/chord-sheets/stores/chordSheetEditor.store'
import { useSessionStore } from '@/shared/stores/session.store'

function mockDesktopXlViewport() {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches:
          query === '(min-width: 1024px)' || query === '(min-width: 1280px)',
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }) as unknown as MediaQueryList,
  )
}

function renderCreatePage() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  })
  const router = createMemoryRouter(
    [
      { path: '/chord-sheets', element: <div>Listado</div> },
      { path: '/chord-sheets/new', element: <ChordSheetCreatePage /> },
      { path: '/chord-sheets/:chordSheetId', element: <div>Detalle creado</div> },
    ],
    { initialEntries: ['/chord-sheets/new'] },
  )
  return {
    ...render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
    router,
  }
}

describe('ChordSheetCreatePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    useChordSheetEditorStore.getState().resetPanelPreferences()
    mockDesktopXlViewport()
    useSessionStore.setState({
      isAuthenticated: true,
      loading: false,
      profile: {
        id: 'u1',
        displayName: 'Emmanuel',
        email: 'emmanuel@example.com',
        photoURL: null,
      },
      signingOut: false,
      logoutRequestId: 0,
    })
  })

  it('creates a chord sheet, bypasses unsaved-changes blocker cleanly, redirects to detail, shows toast, and passes jest-axe', async () => {
    const user = userEvent.setup()
    createMock.mockResolvedValueOnce({ id: 'new-42' })

    const { container, router } = renderCreatePage()
    expect(await axe(container)).toHaveNoViolations()

    await user.type(screen.getByLabelText(/Nombre/), 'Canción Nueva')
    await user.type(
      screen.getByRole('textbox', { name: /Contenido/ }),
      'Solo letra sin acordes',
    )
    await user.click(
      screen.getByRole('button', { name: 'Guardar hoja de acordes' }),
    )

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1))
    expect(toastSuccessMock).toHaveBeenCalledWith('Hoja de acordes creada.', {
      id: 'chord-sheet-created',
    })
    expect(await screen.findByText('Detalle creado')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/chord-sheets/new-42')
    expect(screen.queryByText('Tienes cambios sin guardar')).not.toBeInTheDocument()
  })

  it('shows Spanish error toast and keeps unsaved-changes guard active if creation fails', async () => {
    const user = userEvent.setup()
    createMock.mockRejectedValueOnce({ status: 503, message: 'Offline' })

    renderCreatePage()

    await user.type(screen.getByLabelText(/Nombre/), 'Con fallo')
    await user.type(
      screen.getByRole('textbox', { name: /Contenido/ }),
      'Texto guardado en form',
    )
    await user.click(
      screen.getByRole('button', { name: 'Guardar hoja de acordes' }),
    )

    await waitFor(() =>
      expect(toastErrorMock).toHaveBeenCalledWith(
        'No se pudo guardar la hoja de acordes. Intenta de nuevo.',
        { id: 'chord-sheet-save-error' },
      ),
    )

    // Input stays intact and navigation is still guarded
    expect(screen.getByLabelText(/Nombre/)).toHaveValue('Con fallo')
    await user.click(screen.getByRole('link', { name: 'Cancelar' }))
    expect(await screen.findByText('Tienes cambios sin guardar')).toBeInTheDocument()
  })
})
