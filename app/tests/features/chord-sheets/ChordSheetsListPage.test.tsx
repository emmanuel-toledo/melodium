import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { listMock, deleteMock, toastSuccessMock, toastErrorMock } = vi.hoisted(
  () => ({
    listMock: vi.fn(),
    deleteMock: vi.fn(),
    toastSuccessMock: vi.fn(),
    toastErrorMock: vi.fn(),
  }),
)

vi.mock('@/features/chord-sheets/apis/services/chordSheet.service', () => ({
  listChordSheetsByAuthor: listMock,
  deleteChordSheet: deleteMock,
}))

vi.mock('sonner', () => ({
  toast: {
    success: toastSuccessMock,
    error: toastErrorMock,
  },
}))

import type { ChordSheet } from '@/features/chord-sheets/interfaces/chordSheet.interface'
import { ChordSheetsListPage } from '@/features/chord-sheets/pages/ChordSheetsListPage'
import { useSessionStore } from '@/shared/stores/session.store'

const SAMPLE_SHEETS: ChordSheet[] = [
  {
    id: 'cs-1',
    type: 'chord-sheet',
    authorId: 'u1',
    name: 'Canción de Otoño',
    instrument: 'guitar',
    key: 'Am',
    tempo: 112,
    capo: 2,
    content: '\n\n   Am   G\nLetra en la menor\n   C    F\nCuarta línea',
    createdAt: new Date(2026, 10, 10),
    updatedAt: new Date(2026, 10, 10),
  },
  {
    id: 'cs-2',
    type: 'chord-sheet',
    authorId: 'u1',
    name: 'Acústica sin tono',
    instrument: 'guitar',
    key: null,
    tempo: null,
    capo: 0,
    content: 'Solo letra simple',
    createdAt: new Date(2026, 10, 20),
    updatedAt: new Date(2026, 10, 20),
  },
]

function renderListPage(initialUrl = '/chord-sheets') {
  const url = new URL(initialUrl, 'http://localhost')
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const router = createMemoryRouter(
    [
      {
        path: '/chord-sheets',
        element: (
          <NuqsTestingAdapter searchParams={url.search} hasMemory>
            <ChordSheetsListPage />
          </NuqsTestingAdapter>
        ),
      },
      { path: '/chord-sheets/new', element: <div>Crear</div> },
      { path: '/chord-sheets/:chordSheetId', element: <div>Detalle</div> },
      { path: '/chord-sheets/:chordSheetId/edit', element: <div>Editar</div> },
      { path: '/', element: <div>Home</div> },
    ],
    { initialEntries: [initialUrl] },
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

describe('ChordSheetsListPage', () => {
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

  it('renders loading skeletons then empty library CTA when user has 0 sheets', async () => {
    let resolveList!: (data: ChordSheet[]) => void
    listMock.mockImplementationOnce(
      () =>
        new Promise<ChordSheet[]>((resolve) => {
          resolveList = resolve
        }),
    )

    renderListPage()
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true')

    resolveList([])
    expect(
      await screen.findByText('Aún no tienes hojas de acordes'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Crear mi primera hoja de acordes/ }),
    ).toHaveAttribute('href', '/chord-sheets/new')
  })

  it('renders error alert and retries fetch on "Reintentar"', async () => {
    const user = userEvent.setup()
    listMock
      .mockRejectedValueOnce({ status: 503, message: 'Offline' })
      .mockResolvedValueOnce(SAMPLE_SHEETS)

    renderListPage()

    expect(
      await screen.findByText('No pudimos cargar tus hojas de acordes.'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('Canción de Otoño')).toBeInTheDocument()
  })

  it('renders cards with title links (no redundant Ver button), filters accent-insensitively, preserves sort on clearFilters, and passes jest-axe', async () => {
    const user = userEvent.setup()
    listMock.mockResolvedValue(SAMPLE_SHEETS)

    const { container } = renderListPage('/chord-sheets?sort=name-asc&key=none')

    // key=none filters to Acústica sin tono; redundant "Volver al inicio" link removed (Spec 004 FR-9)
    expect(await screen.findByText('Acústica sin tono')).toBeInTheDocument()
    expect(screen.queryByText('Canción de Otoño')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Volver al inicio' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^Ver$/i })).not.toBeInTheDocument()

    // Clear filters resets key & q while keeping sort=name-asc
    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
    expect(await screen.findByText('Canción de Otoño')).toBeInTheDocument()

    // Accent-insensitive search + empty filtered state
    const searchInput = screen.getByLabelText('Buscar por nombre')
    await user.type(searchInput, 'cancion')
    expect(screen.getByText('Canción de Otoño')).toBeInTheDocument()
    expect(screen.queryByText('Acústica sin tono')).not.toBeInTheDocument()

    await user.clear(searchInput)
    await user.type(searchInput, 'no-existe-esta-cancion')
    expect(
      await screen.findByText('No encontramos hojas de acordes con esos filtros'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Limpiar búsqueda' }))
    expect(await screen.findByText('Acústica sin tono')).toBeInTheDocument()

    expect(await axe(container)).toHaveNoViolations()
  })

  it('deletes a chord sheet via confirmation dialog and transitions to empty-library when last sheet is removed while filtered', async () => {
    const user = userEvent.setup()
    listMock
      .mockResolvedValueOnce([SAMPLE_SHEETS[0]])
      .mockResolvedValueOnce([])
    deleteMock.mockResolvedValueOnce(undefined)

    renderListPage('/chord-sheets?q=cancion')

    expect(await screen.findByText('Canción de Otoño')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Eliminar Canción de Otoño' }),
    )

    expect(
      await screen.findByText('¿Eliminar «Canción de Otoño»?'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Eliminar' }))

    await waitFor(() =>
      expect(deleteMock).toHaveBeenCalledWith('cs-1'),
    )
    expect(toastSuccessMock).toHaveBeenCalledWith(
      'Hoja de acordes eliminada.',
      { id: 'chord-sheet-deleted' },
    )
    // EC-23: transitions to empty-library state, not empty-filtered state
    expect(
      await screen.findByText('Aún no tienes hojas de acordes'),
    ).toBeInTheDocument()
  })

  it('shows Spanish error toast and keeps dialog open when delete fails', async () => {
    const user = userEvent.setup()
    listMock.mockResolvedValue([SAMPLE_SHEETS[0]])
    deleteMock.mockRejectedValueOnce({ status: 503, message: 'Offline' })

    renderListPage()

    await user.click(
      await screen.findByRole('button', { name: 'Eliminar Canción de Otoño' }),
    )
    await user.click(screen.getByRole('button', { name: 'Eliminar' }))

    await waitFor(() =>
      expect(toastErrorMock).toHaveBeenCalledWith(
        'No se pudo eliminar la hoja de acordes. Intenta de nuevo.',
        { id: 'chord-sheet-delete-error' },
      ),
    )
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })
})
