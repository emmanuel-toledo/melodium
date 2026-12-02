import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getMock, updateMock, toastSuccessMock, toastErrorMock } = vi.hoisted(
  () => ({
    getMock: vi.fn(),
    updateMock: vi.fn(),
    toastSuccessMock: vi.fn(),
    toastErrorMock: vi.fn(),
  }),
)

vi.mock('@/features/chord-sheets/apis/services/chordSheet.service', () => ({
  getChordSheetById: getMock,
  updateChordSheet: updateMock,
}))

vi.mock('sonner', () => ({
  toast: {
    success: toastSuccessMock,
    error: toastErrorMock,
  },
}))

import type { ChordSheet } from '@/features/chord-sheets/interfaces/chordSheet.interface'
import { ChordSheetEditPage } from '@/features/chord-sheets/pages/ChordSheetEditPage'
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

const SHEET: ChordSheet = {
  id: 'cs-1',
  type: 'chord-sheet',
  authorId: 'u1',
  name: 'Original',
  instrument: 'guitar',
  key: 'G',
  tempo: 95,
  capo: 1,
  content: 'G  D  Em  C',
  createdAt: new Date(2026, 10, 1),
  updatedAt: new Date(2026, 10, 1),
}

function renderEditPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const router = createMemoryRouter(
    [
      { path: '/chord-sheets', element: <div>Listado</div> },
      { path: '/chord-sheets/:chordSheetId', element: <div>Detalle actualizado</div> },
      { path: '/chord-sheets/:chordSheetId/edit', element: <ChordSheetEditPage /> },
    ],
    { initialEntries: ['/chord-sheets/cs-1/edit'] },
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

describe('ChordSheetEditPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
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

  it('hydrates existing values without useEffect, saves edits, stays on edit page with clean state, shows toast, and passes jest-axe', async () => {
    const user = userEvent.setup()
    getMock
      .mockResolvedValueOnce(SHEET)
      .mockResolvedValueOnce({ ...SHEET, name: 'Original Editada' })
    updateMock.mockResolvedValueOnce(undefined)

    const { container, router } = renderEditPage()

    const nameInput = await screen.findByLabelText(/Nombre/)
    expect(nameInput).toHaveValue('Original')
    expect(
      screen.getByRole('heading', { level: 1, name: 'Original' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Volver a hojas de acordes/ }),
    ).toHaveAttribute('href', '/chord-sheets')
    expect(screen.getByRole('link', { name: 'Cancelar' })).toHaveAttribute(
      'href',
      '/chord-sheets/cs-1',
    )

    expect(await axe(container)).toHaveNoViolations()

    await user.clear(nameInput)
    await user.type(nameInput, 'Original Editada')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() =>
      expect(updateMock).toHaveBeenCalledWith('cs-1', {
        name: 'Original Editada',
        instrument: 'guitar',
        key: 'G',
        tempo: 95,
        capo: 1,
        content: 'G  D  Em  C',
      }),
    )
    expect(toastSuccessMock).toHaveBeenCalledWith('Cambios guardados.', {
      id: 'chord-sheet-updated',
    })
    expect(router.state.location.pathname).toBe('/chord-sheets/cs-1/edit')
    expect(
      screen.getByRole('button', { name: 'Guardar cambios' }),
    ).toBeDisabled()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Original Editada' }),
    ).toBeInTheDocument()
  })

  it('renders neutral not-found on 404, retryable alert on 503, and specific toast on concurrent delete (404 on save)', async () => {
    const user = userEvent.setup()
    getMock.mockRejectedValueOnce({ status: 404, message: 'Not found' })
    const { unmount } = renderEditPage()

    expect(
      await screen.findByText(
        'No encontramos esta hoja de acordes o no tienes permiso para verla.',
      ),
    ).toBeInTheDocument()
    unmount()

    getMock
      .mockRejectedValueOnce({ status: 503, message: 'Offline' })
      .mockResolvedValueOnce(SHEET)
    updateMock.mockRejectedValueOnce({ status: 404, message: 'Deleted' })

    renderEditPage()
    expect(
      await screen.findByText('No pudimos cargar esta hoja de acordes.'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    const nameInput = await screen.findByLabelText(/Nombre/)
    await user.type(nameInput, ' 2')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() =>
      expect(toastErrorMock).toHaveBeenCalledWith(
        'Esta hoja de acordes ya no existe.',
        { id: 'chord-sheet-save-error' },
      ),
    )
  })
})
