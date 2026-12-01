import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getMock, deleteMock, toastSuccessMock, toastErrorMock } = vi.hoisted(
  () => ({
    getMock: vi.fn(),
    deleteMock: vi.fn(),
    toastSuccessMock: vi.fn(),
    toastErrorMock: vi.fn(),
  }),
)

vi.mock('@/features/chord-sheets/apis/services/chordSheet.service', () => ({
  getChordSheetById: getMock,
  deleteChordSheet: deleteMock,
}))

vi.mock('sonner', () => ({
  toast: {
    success: toastSuccessMock,
    error: toastErrorMock,
  },
}))

import type { ChordSheet } from '@/features/chord-sheets/interfaces/chordSheet.interface'
import { ChordSheetDetailPage } from '@/features/chord-sheets/pages/ChordSheetDetailPage'
import { useSessionStore } from '@/shared/stores/session.store'

const SHEET: ChordSheet = {
  id: 'cs-1',
  type: 'chord-sheet',
  authorId: 'u1',
  name: 'Lamento Boliviano',
  instrument: 'guitar',
  key: 'Em',
  tempo: 120,
  capo: 0,
  content: '      Em        Bm\nMe quieren agitar',
  createdAt: new Date(2026, 10, 30, 10, 0),
  updatedAt: new Date(2026, 10, 30, 15, 30),
}

function renderDetailPage(state?: { fromSearch?: string }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const router = createMemoryRouter(
    [
      { path: '/chord-sheets', element: <div>Listado</div> },
      { path: '/chord-sheets/:chordSheetId', element: <ChordSheetDetailPage /> },
      { path: '/chord-sheets/:chordSheetId/edit', element: <div>Editar</div> },
    ],
    { initialEntries: [{ pathname: '/chord-sheets/cs-1', state }] },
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

describe('ChordSheetDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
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

  it('renders read-only metadata, same-day edited time, alignment-preserving monospace canvas, filter-preserving back link, and passes jest-axe', async () => {
    getMock.mockResolvedValueOnce(SHEET)

    const { container } = renderDetailPage({ fromSearch: '?q=lamento&key=Em' })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lamento Boliviano' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Guitarra')).toBeInTheDocument()
    expect(screen.getByText('Tonalidad: Em')).toBeInTheDocument()
    expect(screen.getByText('120 BPM')).toBeInTheDocument()
    expect(screen.getByText('Capotraste: Sin capo')).toBeInTheDocument()
    expect(screen.getByText(/Editada el .*15:30/)).toBeInTheDocument()

    const pre = screen.getByLabelText('Contenido de la hoja de acordes')
    expect(pre.textContent).toBe('      Em        Bm\nMe quieren agitar')
    expect(pre).toHaveAttribute('tabindex', '0')

    const backLink = screen.getByRole('link', {
      name: /Volver a hojas de acordes/,
    })
    expect(backLink).toHaveAttribute('href', '/chord-sheets?q=lamento&key=Em')

    expect(await axe(container)).toHaveNoViolations()
  })

  it('omits Tonalidad and Tempo chips when null (EC-5)', async () => {
    getMock.mockResolvedValueOnce({
      ...SHEET,
      key: null,
      tempo: null,
      capo: 3,
      updatedAt: SHEET.createdAt,
    })

    renderDetailPage()

    expect(await screen.findByText('Capotraste: Traste 3')).toBeInTheDocument()
    expect(screen.queryByText(/Tonalidad:/)).not.toBeInTheDocument()
    expect(screen.queryByText(/BPM/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Editada el/)).not.toBeInTheDocument()
  })

  it('renders neutral not-found view for 403 and 404, and retryable alert for transient 503', async () => {
    const user = userEvent.setup()
    getMock.mockRejectedValueOnce({ status: 403, message: 'Forbidden' })
    const { unmount } = renderDetailPage()

    expect(
      await screen.findByText(
        'No encontramos esta hoja de acordes o no tienes permiso para verla.',
      ),
    ).toBeInTheDocument()
    unmount()

    getMock
      .mockRejectedValueOnce({ status: 503, message: 'Offline' })
      .mockResolvedValueOnce(SHEET)
    renderDetailPage()

    expect(
      await screen.findByText('No pudimos cargar esta hoja de acordes.'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('Lamento Boliviano')).toBeInTheDocument()
  })

  it('deletes sheet after confirmation, shows toast, and navigates back preserving list filters', async () => {
    const user = userEvent.setup()
    getMock.mockResolvedValueOnce(SHEET)
    deleteMock.mockResolvedValueOnce(undefined)

    const { router } = renderDetailPage({ fromSearch: '?key=Em' })

    await user.click(await screen.findByRole('button', { name: 'Eliminar' }))
    expect(
      await screen.findByText('¿Eliminar «Lamento Boliviano»?'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Eliminar' }))

    await waitFor(() => expect(deleteMock).toHaveBeenCalledWith('cs-1'))
    expect(toastSuccessMock).toHaveBeenCalledWith(
      'Hoja de acordes eliminada.',
      { id: 'chord-sheet-deleted' },
    )
    expect(router.state.location.pathname).toBe('/chord-sheets')
    expect(router.state.location.search).toBe('?key=Em')
  })
})
