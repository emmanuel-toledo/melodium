import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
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
    content: '[Am]   [G]\nLetra en la menor\n[C]    [F]\nCuarta línea',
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

function mockDesktopMatchMedia(matchesDesktop: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: query === '(min-width: 768px)' ? matchesDesktop : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  })
}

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
      {
        path: '/chord-sheets/:chordSheetId/play',
        element: <div data-testid="list-play-route">Reproductor</div>,
      },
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

describe('ChordSheetsListPage (Spec 005)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockDesktopMatchMedia(true)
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

  it('renders loading skeleton then integrated empty library without duplicating the create banner CTA', async () => {
    let resolveList!: (data: ChordSheet[]) => void
    listMock.mockImplementationOnce(
      () =>
        new Promise<ChordSheet[]>((resolve) => {
          resolveList = resolve
        }),
    )

    renderListPage()
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true')
    // Create Banner-Card is always prominently visible below heading
    expect(
      screen.getByRole('link', { name: /Nueva hoja de acordes/ }),
    ).toHaveAttribute('href', '/chord-sheets/new')

    resolveList([])
    expect(
      await screen.findByText('Aún no tienes hojas de acordes'),
    ).toBeInTheDocument()
    // No duplicate big CTA button inside empty state (Spec 005 FR-9 / AC-7)
    expect(
      screen.queryByRole('link', { name: /Crear mi primera hoja de acordes/ }),
    ).not.toBeInTheDocument()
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

  it('renders sortable 6-column table without desktop sort dropdown, filters accent-insensitively, preserves column sort on clearFilters, and passes jest-axe', async () => {
    const user = userEvent.setup()
    listMock.mockResolvedValue(SAMPLE_SHEETS)

    const { container } = renderListPage('/chord-sheets?sort=name-asc&key=none')

    // key=none filters to Acústica sin tono; desktop "Ordenar por" dropdown is gone
    expect(await screen.findByText('Acústica sin tono')).toBeInTheDocument()
    expect(screen.queryByText('Canción de Otoño')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Volver al inicio' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('combobox', { name: 'Ordenar por' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Nombre' }),
    ).toHaveAttribute('aria-sort', 'ascending')

    // Clear filters resets key & q while keeping sort=name-asc
    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
    expect(await screen.findByText('Canción de Otoño')).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Nombre' }),
    ).toHaveAttribute('aria-sort', 'ascending')

    // Clicking Nombre toggles to name-desc (Canción de Otoño before Acústica sin tono)
    await user.click(screen.getByRole('button', { name: 'Nombre' }))
    expect(
      screen.getByRole('columnheader', { name: 'Nombre' }),
    ).toHaveAttribute('aria-sort', 'descending')
    const rows = within(screen.getByRole('table')).getAllByRole('row')
    expect(within(rows[1]).getByRole('rowheader')).toHaveTextContent(
      'Canción de Otoño',
    )

    // Clicking BPM sorts ascending with nulls last (112 BPM before —)
    await user.click(screen.getByRole('button', { name: 'BPM' }))
    expect(screen.getByRole('columnheader', { name: 'BPM' })).toHaveAttribute(
      'aria-sort',
      'ascending',
    )
    expect(
      screen.getByRole('columnheader', { name: 'Nombre' }),
    ).not.toHaveAttribute('aria-sort')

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

    // Select a specific musical key via the compact key filter Select
    await user.click(screen.getByRole('combobox', { name: 'Tonalidad' }))
    await user.click(screen.getByRole('option', { name: 'Am' }))
    expect(screen.getByText('Canción de Otoño')).toBeInTheDocument()
    expect(screen.queryByText('Acústica sin tono')).not.toBeInTheDocument()

    expect(await axe(container)).toHaveNoViolations()
  })

  it('falls back silently from legacy ?sort=created-desc to updated-desc (EC-4)', async () => {
    listMock.mockResolvedValue(SAMPLE_SHEETS)

    renderListPage('/chord-sheets?sort=created-desc')

    expect(await screen.findByText('Acústica sin tono')).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Modificación' }),
    ).toHaveAttribute('aria-sort', 'descending')
    const rows = within(screen.getByRole('table')).getAllByRole('row')
    expect(within(rows[1]).getByRole('rowheader')).toHaveTextContent(
      'Acústica sin tono',
    )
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

    // Cancelling closes the confirmation dialog cleanly
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    await waitFor(() =>
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
    )
  })

  it('closes delete dialog and shows already-deleted toast on 403/404 concurrent delete and omits whitespace-only q from links', async () => {
    const user = userEvent.setup()
    listMock.mockResolvedValue([SAMPLE_SHEETS[0]])
    deleteMock.mockRejectedValueOnce({ status: 404, message: 'Missing' })

    renderListPage('/chord-sheets?q=%20%20%20')

    expect(await screen.findByText('Canción de Otoño')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Editar Canción de Otoño' }),
    ).toHaveAttribute('href', '/chord-sheets/cs-1/edit')

    await user.click(
      screen.getByRole('button', { name: 'Eliminar Canción de Otoño' }),
    )
    await user.click(screen.getByRole('button', { name: 'Eliminar' }))

    await waitFor(() => {
      expect(toastErrorMock).toHaveBeenCalledWith(
        'Esta hoja de acordes ya no existe.',
        { id: 'chord-sheet-delete-error' },
      )
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    })
  })

  it('supports changing sort order via mobile sort controls below 768px', async () => {
    mockDesktopMatchMedia(false)
    const user = userEvent.setup()
    listMock.mockResolvedValue(SAMPLE_SHEETS)

    renderListPage()

    expect(await screen.findByText('Acústica sin tono')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', {
        name: 'Orden descendente. Cambiar a ascendente',
      }),
    )
    const items = within(
      screen.getByRole('list', { name: 'Lista de hojas de acordes' }),
    ).getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Canción de Otoño')
  })

  it('Spec 008 FR-9: displays multi-instrument subtitle, filters by ?instrument=piano via combobox, and resets instrument on Limpiar filtros while preserving sort', async () => {
    const user = userEvent.setup()
    const pianoSheet: ChordSheet = {
      id: 'cs-piano',
      type: 'chord-sheet',
      authorId: 'u1',
      name: 'Balada en Piano',
      instrument: 'piano',
      key: 'C',
      tempo: 90,
      capo: 0,
      content: '[C] [G/B] [Am]',
      createdAt: new Date(2026, 10, 22),
      updatedAt: new Date(2026, 10, 25),
    }
    listMock.mockResolvedValue([...SAMPLE_SHEETS, pianoSheet])

    const { container } = renderListPage('/chord-sheets?instrument=piano&sort=name-asc')

    expect(
      await screen.findByText('Balada en Piano'),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Crea, consulta y organiza tus hojas de acordes para guitarra y piano.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText('Canción de Otoño')).not.toBeInTheDocument()

    // Clear filters brings back Guitar sheets while preserving sort=name-asc
    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
    expect(await screen.findByText('Canción de Otoño')).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Nombre' }),
    ).toHaveAttribute('aria-sort', 'ascending')

    // Filter interactively via Instrumento original combobox -> Guitarra
    await user.click(
      screen.getByRole('combobox', { name: 'Instrumento original' }),
    )
    await user.click(screen.getByRole('option', { name: 'Guitarra' }))
    expect(screen.getByText('Canción de Otoño')).toBeInTheDocument()
    expect(screen.queryByText('Balada en Piano')).not.toBeInTheDocument()

    expect(await axe(container)).toHaveNoViolations()
  })

  it('Spec 008 FR-9 / EC-13: silently falls back from invalid ?instrument=ukulele URL parameter to "Todos los instrumentos"', async () => {
    const pianoSheet: ChordSheet = {
      id: 'cs-piano-ec13',
      type: 'chord-sheet',
      authorId: 'u1',
      name: 'Preludio en Piano',
      instrument: 'piano',
      key: 'C',
      tempo: 88,
      capo: 0,
      content: '[C] [Am]',
      createdAt: new Date(2026, 10, 22),
      updatedAt: new Date(2026, 10, 25),
    }
    listMock.mockResolvedValue([...SAMPLE_SHEETS, pianoSheet])

    renderListPage('/chord-sheets?instrument=ukulele')

    expect(await screen.findByText('Preludio en Piano')).toBeInTheDocument()
    expect(screen.getByText('Canción de Otoño')).toBeInTheDocument()
    expect(
      screen.getByRole('combobox', { name: 'Instrumento original' }),
    ).toHaveTextContent('Todos los instrumentos')
  })

  it('Spec 010 FR-1: renders "Reproducir" quick action in both desktop table and mobile rows forwarding fromSearch & returnOrigin without triggering row navigation', async () => {
    const user = userEvent.setup()
    listMock.mockResolvedValue(SAMPLE_SHEETS)

    // Desktop table row
    mockDesktopMatchMedia(true)
    const { router, unmount } = renderListPage('/chord-sheets?q=oto')

    const playLinkDesktop = await screen.findByRole('link', {
      name: 'Reproducir Canción de Otoño',
    })
    expect(playLinkDesktop).toHaveAttribute('href', '/chord-sheets/cs-1/play')
    await user.click(playLinkDesktop)

    expect(await screen.findByTestId('list-play-route')).toBeInTheDocument()
    expect(router.state.location.state).toEqual({
      fromSearch: '?q=oto',
      returnTo: '/chord-sheets?q=oto',
      returnOrigin: 'list',
    })
    unmount()

    // Mobile stacked row
    mockDesktopMatchMedia(false)
    const mobileRender = renderListPage('/chord-sheets')
    const playLinkMobile = await screen.findByRole('link', {
      name: 'Reproducir Canción de Otoño',
    })
    expect(playLinkMobile).toHaveAttribute('href', '/chord-sheets/cs-1/play')
    await user.click(playLinkMobile)

    expect(await screen.findByTestId('list-play-route')).toBeInTheDocument()
    expect(mobileRender.router.state.location.state).toEqual({
      returnTo: '/chord-sheets',
      returnOrigin: 'list',
    })
  })
})
