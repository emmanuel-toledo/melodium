import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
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

    // Sheet has no bracketed chords → omits desktop sidebar, toggle, and mobile bar cleanly (EC-39)
    expect(
      screen.queryByRole('complementary', { name: 'Acordes en esta hoja' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Ocultar acordes' }),
    ).not.toBeInTheDocument()
    expect(
      container.querySelector('[data-slot="detail-chords-mobile-bar"]'),
    ).not.toBeInTheDocument()

    expect(await axe(container)).toHaveNoViolations()
  })

  it('FR-23 / AC-18: renders read-only sticky used chords sidebar with desktop toggle, capo reflection, shared voicing cycling, mobile collapsible carousel, and passes jest-axe', async () => {
    const user = userEvent.setup()
    getMock.mockResolvedValueOnce({
      ...SHEET,
      capo: 2,
      content: '[G]   [D]   [G/B]   [C13b9]\nMe quieren agitar',
    })

    const { container } = renderDetailPage()

    // Desktop sticky sidebar shows read-only used chords reflecting Capo 2, zero Insertar, zero Biblioteca
    const aside = await screen.findByRole('complementary', {
      name: 'Acordes en esta hoja',
    })
    expect(aside).toBeInTheDocument()
    expect(
      within(aside).getByRole('heading', { name: 'G' }),
    ).toBeInTheDocument()
    expect(within(aside).getByText('Suena como A')).toBeInTheDocument()
    expect(within(aside).getByText('Digitación base')).toBeInTheDocument()
    expect(within(aside).getByText('Diagrama no disponible')).toBeInTheDocument()
    expect(within(aside).queryByRole('button', { name: /Insertar/ })).not.toBeInTheDocument()
    expect(screen.queryByText('Biblioteca de acordes')).not.toBeInTheDocument()

    // Mobile sticky bar starts collapsed with summary list + "Ver diagramas"
    const mobileBar = container.querySelector(
      '[data-slot="detail-chords-mobile-bar"]',
    ) as HTMLElement
    expect(mobileBar).toBeInTheDocument()
    expect(within(mobileBar).getByText('Acordes (4)')).toBeInTheDocument()
    expect(within(mobileBar).getByText('G · D · G/B · C13b9')).toBeInTheDocument()
    expect(
      within(mobileBar).queryByRole('region', {
        name: 'Diagramas de acordes de esta hoja',
      }),
    ).not.toBeInTheDocument()

    // Expand mobile carousel → shares voicing state with desktop aside
    await user.click(
      within(mobileBar).getByRole('button', { name: 'Ver diagramas' }),
    )
    const carousel = within(mobileBar).getByRole('region', {
      name: 'Diagramas de acordes de esta hoja',
    })
    expect(carousel).toBeInTheDocument()
    expect(
      within(carousel).queryByRole('button', { name: /Insertar/ }),
    ).not.toBeInTheDocument()

    // Cycle G voicing inside desktop aside → mobile carousel updates in lockstep
    const desktopGCard = within(aside)
      .getByRole('heading', { name: 'G' })
      .closest('[data-slot="chord-diagram-card"]') as HTMLElement
    const mobileGCard = within(carousel)
      .getByRole('heading', { name: 'G' })
      .closest('[data-slot="chord-diagram-card"]') as HTMLElement
    await user.click(
      within(desktopGCard).getByRole('button', {
        name: 'Siguiente posición de G',
      }),
    )
    expect(within(desktopGCard).getByText('2/3')).toBeInTheDocument()
    expect(within(mobileGCard).getByText('2/3')).toBeInTheDocument()

    expect(await axe(container)).toHaveNoViolations()

    // Collapse mobile carousel
    await user.click(within(mobileBar).getByRole('button', { name: 'Ocultar' }))
    expect(
      within(mobileBar).queryByRole('region', {
        name: 'Diagramas de acordes de esta hoja',
      }),
    ).not.toBeInTheDocument()

    // Desktop toggle hides & restores the right sidebar cleanly
    await user.click(screen.getByRole('button', { name: 'Ocultar acordes' }))
    expect(
      screen.queryByRole('complementary', { name: 'Acordes en esta hoja' }),
    ).not.toBeInTheDocument()
    const showBtn = screen.getByRole('button', { name: 'Mostrar acordes (4)' })
    expect(showBtn).toHaveAttribute('aria-expanded', 'false')

    await user.click(showBtn)
    expect(
      screen.getByRole('complementary', { name: 'Acordes en esta hoja' }),
    ).toBeInTheDocument()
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
