import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
import { useChordSheetDetailStore } from '@/features/chord-sheets/stores/chordSheetDetail.store'
import { CHORD_SHEET_COPY } from '@/features/chord-sheets/utils/chordSheetConstants'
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

const SHEET_WITH_CHORDS: ChordSheet = {
  ...SHEET,
  capo: 2,
  content: '[Intro]\n[G]   [D]   [G/B]   [C13b9]\n[G]Me quieren agi[D]tar',
}

type ViewportSize = 'xl' | 'lg' | 'mobile'

function mockViewport(size: ViewportSize) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches:
        (query === '(min-width: 1024px)' && (size === 'xl' || size === 'lg')) ||
        (query === '(min-width: 1280px)' && size === 'xl'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

function renderDetailPage(
  state?: { fromSearch?: string },
  initialPath = '/chord-sheets/cs-1',
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const router = createMemoryRouter(
    [
      { path: '/chord-sheets', element: <div>Listado</div> },
      {
        path: '/chord-sheets/:chordSheetId',
        element: <ChordSheetDetailPage />,
      },
      { path: '/chord-sheets/:chordSheetId/edit', element: <div>Editar</div> },
    ],
    { initialEntries: [{ pathname: initialPath, state }] },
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

describe('ChordSheetDetailPage (Spec 006 Live Reading Studio)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    useChordSheetDetailStore.getState().resetDetailPreferences()
    mockViewport('xl')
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

  it('FR-1/FR-2/FR-4/FR-8/EC-1: renders Live Reading Studio header, Info popover with timestamps, alignment-preserving read-only reader, omits 0-chord controls, and passes jest-axe', async () => {
    const user = userEvent.setup()
    getMock.mockResolvedValueOnce(SHEET)

    const { container } = renderDetailPage({ fromSearch: '?q=lamento&key=Em' })

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Lamento Boliviano',
      }),
    ).toBeInTheDocument()

    // Compact scannable musical strip always visible in studio header
    const strip = container.querySelector(
      '[data-slot="detail-metadata-strip"]',
    ) as HTMLElement
    expect(within(strip).getByText('Tonalidad: Em')).toBeInTheDocument()
    expect(within(strip).getByText('Guitarra')).toBeInTheDocument()
    expect(within(strip).getByText('120 BPM')).toBeInTheDocument()
    expect(within(strip).getByText('Capotraste: Sin capo')).toBeInTheDocument()

    // Filter-preserving back link
    const backLink = screen.getByRole('link', {
      name: /Volver a hojas de acordes/,
    })
    expect(backLink).toHaveAttribute('href', '/chord-sheets?q=lamento&key=Em')

    // Strictly read-only ChordSheetReader preserves exact leading spaces & omits edit switches
    const reader = screen.getByRole('region', {
      name: CHORD_SHEET_COPY.readerAriaLabel,
    })
    const lyricLines = reader.querySelectorAll('[data-slot="reader-lyric-line"]')
    expect(lyricLines).toHaveLength(2)
    expect(lyricLines[0].textContent).toBe('      Em        Bm')
    expect(lyricLines[1].textContent).toBe('Me quieren agitar')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Escritura' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Aplicar/ }),
    ).not.toBeInTheDocument()

    // 0-chord sheet omits chords panel/toggle & disables transposition cleanly (EC-1)
    expect(
      screen.queryByRole('complementary', { name: 'Acordes en esta hoja' }),
    ).not.toBeInTheDocument()
    expect(
      container.querySelector('[data-slot="toggle-detail-chords-panel"]'),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeDownLabel }),
    ).toBeDisabled()
    expect(
      screen.getByText(CHORD_SHEET_COPY.transposeNoChordsHint),
    ).toBeInTheDocument()

    // On-demand Info popover displays full read-only metadata + creation & same-day edited time
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.detailInfoButtonLabel }),
    )
    const popover = document.querySelector(
      '[data-slot="detail-info-popover"]',
    ) as HTMLElement
    expect(popover).toBeInTheDocument()
    expect(
      within(popover).getByText(CHORD_SHEET_COPY.detailInfoTitle),
    ).toBeInTheDocument()
    expect(within(popover).getByText(/Creada el /)).toBeInTheDocument()
    expect(within(popover).getByText(/Editada el .*15:30/)).toBeInTheDocument()
    expect(
      within(popover).getByText(CHORD_SHEET_COPY.detailInfoNoChords),
    ).toBeInTheDocument()

    await user.keyboard('{Escape}')
    await waitFor(() => {
      expect(
        document.querySelector('[data-slot="detail-info-popover"]'),
      ).not.toBeInTheDocument()
    })

    expect(await axe(container)).toHaveNoViolations()
  })

  it('FR-3/FR-5/FR-6/FR-7/FR-8: runs full Live Reading Studio workflow (collapsible left panel, hovercard, synced modal voicing, temporary transposition, A-/A+ font scaling) and passes jest-axe', async () => {
    const user = userEvent.setup()
    getMock.mockResolvedValueOnce(SHEET_WITH_CHORDS)

    const { container } = renderDetailPage()

    // Desktop xl+: left collapsible read-only chords panel opens by default (zero Library, zero Insertar)
    const aside = await screen.findByRole('complementary', {
      name: 'Acordes en esta hoja',
    })
    expect(aside).toBeInTheDocument()
    expect(
      container.querySelector('[data-slot="detail-left-pane"]'),
    ).toHaveAttribute('data-state', 'open')
    expect(within(aside).getByRole('heading', { name: 'G' })).toBeInTheDocument()
    expect(within(aside).getByText('Suena como A')).toBeInTheDocument()
    expect(within(aside).getByText('Digitación base')).toBeInTheDocument()
    expect(within(aside).getByText('Diagrama no disponible')).toBeInTheDocument()
    expect(
      within(aside).queryByRole('button', { name: /Insertar/ }),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('Biblioteca de acordes')).not.toBeInTheDocument()

    // Desktop hover on chord "G" opens ChordPreviewHoverCard, dismissed on Escape
    const gButton = screen
      .getAllByRole('button', { name: CHORD_SHEET_COPY.readerChordAriaLabel('G') })
      .at(0)!
    fireEvent.pointerEnter(gButton, { pointerType: 'mouse' })
    const hoverCard = document.querySelector(
      '[data-slot="chord-preview-hover-card"]',
    ) as HTMLElement
    expect(hoverCard).toBeInTheDocument()
    expect(within(hoverCard).getByText('Suena como A')).toBeInTheDocument()

    fireEvent.keyDown(
      container.querySelector('[data-slot="detail-studio"]') as HTMLElement,
      { key: 'Escape' },
    )
    expect(
      document.querySelector('[data-slot="chord-preview-hover-card"]'),
    ).not.toBeInTheDocument()

    // Click chord "G" opens ChordDiagramModal; cycling voicing 1/3 -> 2/3 syncs with left aside
    await user.click(gButton)
    const modal = document.querySelector(
      '[data-slot="chord-diagram-modal"]',
    ) as HTMLElement
    expect(modal).toBeInTheDocument()
    await user.click(
      within(modal).getByRole('button', { name: 'Siguiente posición de G' }),
    )
    expect(within(modal).getByText('2/3')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => {
      expect(
        document.querySelector('[data-slot="chord-diagram-modal"]'),
      ).not.toBeInTheDocument()
    })

    const asideGCard = within(aside)
      .getByRole('heading', { name: 'G' })
      .closest('[data-slot="chord-diagram-card"]') as HTMLElement
    expect(within(asideGCard).getByText('2/3')).toBeInTheDocument()

    // Temporary in-memory transposition +2 st syncs reader, header key badge, toolbar preview, left aside, hovercard, and modal
    const transposeUp = screen.getByRole('button', {
      name: CHORD_SHEET_COPY.transposeUpLabel,
    })
    await user.click(transposeUp)
    await user.click(transposeUp)

    expect(
      container.querySelector('[data-slot="detail-transpose-offset"]'),
    ).toHaveTextContent('+2 st')
    expect(
      container.querySelector('[data-slot="detail-key-badge"]'),
    ).toHaveTextContent('Tonalidad: EmF#m')
    expect(
      container.querySelector('[data-slot="detail-transpose-key-preview"]'),
    ).toHaveTextContent('EmF#m')
    expect(
      within(aside).getByText('Vista transpuesta (+2 st)'),
    ).toBeInTheDocument()
    expect(within(aside).getByRole('heading', { name: 'A' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Transpuesto a +2 semitonos',
    )
    expect(
      screen.queryByRole('button', { name: /Aplicar/ }),
    ).not.toBeInTheDocument()

    // Hover & click transposed chord "A" shows "Original: G"
    const transposedAButton = screen
      .getAllByRole('button', { name: CHORD_SHEET_COPY.readerChordAriaLabel('A') })
      .at(0)!
    fireEvent.pointerEnter(transposedAButton, { pointerType: 'mouse' })
    expect(
      within(
        document.querySelector(
          '[data-slot="chord-preview-hover-card"]',
        ) as HTMLElement,
      ).getByText('Original: G'),
    ).toBeInTheDocument()
    fireEvent.pointerLeave(transposedAButton, { pointerType: 'mouse' })

    // Info popover also reflects transposed key
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.detailInfoButtonLabel }),
    )
    expect(
      within(
        document.querySelector('[data-slot="detail-info-popover"]') as HTMLElement,
      ).getByText('Em → F#m'),
    ).toBeInTheDocument()
    await user.keyboard('{Escape}')

    // Restablecer returns cleanly to 0 st
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeResetLabel }),
    )
    expect(
      container.querySelector('[data-slot="detail-transpose-offset"]'),
    ).toHaveTextContent('0 st')

    // Persisted reading font scale A+ / A- / percentage reset
    const increaseBtn = screen.getByRole('button', {
      name: CHORD_SHEET_COPY.detailFontScaleIncrease,
    })
    const decreaseBtn = screen.getByRole('button', {
      name: CHORD_SHEET_COPY.detailFontScaleDecrease,
    })
    const resetScaleBtn = screen.getByRole('button', {
      name: CHORD_SHEET_COPY.detailFontScaleReset,
    })
    const reader = screen.getByRole('region', {
      name: CHORD_SHEET_COPY.readerAriaLabel,
    })

    expect(resetScaleBtn).toHaveTextContent('100%')
    expect(resetScaleBtn).toBeDisabled()
    expect(reader).toHaveAttribute('data-font-scale', 'md')

    await user.click(increaseBtn)
    expect(resetScaleBtn).toHaveTextContent('119%')
    expect(resetScaleBtn).toBeEnabled()
    expect(reader).toHaveAttribute('data-font-scale', 'lg')

    await user.click(increaseBtn)
    expect(resetScaleBtn).toHaveTextContent('138%')
    expect(increaseBtn).toBeDisabled()
    expect(reader).toHaveAttribute('data-font-scale', 'xl')

    await user.click(decreaseBtn)
    expect(resetScaleBtn).toHaveTextContent('119%')

    await user.click(resetScaleBtn)
    expect(resetScaleBtn).toHaveTextContent('100%')
    expect(resetScaleBtn).toBeDisabled()

    await user.click(decreaseBtn)
    expect(resetScaleBtn).toHaveTextContent('88%')
    expect(decreaseBtn).toBeDisabled()
    expect(useChordSheetDetailStore.getState().readerFontScale).toBe('sm')

    // Desktop toggle hides & restores left chords panel and persists in store
    await user.click(screen.getByRole('button', { name: 'Ocultar acordes' }))
    expect(
      container.querySelector('[data-slot="detail-left-pane"]'),
    ).toHaveAttribute('data-state', 'closed')
    expect(
      screen.queryByRole('complementary', { name: 'Acordes en esta hoja' }),
    ).not.toBeInTheDocument()
    expect(useChordSheetDetailStore.getState().chordsPanelOpen).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Mostrar acordes (4)' }))
    expect(
      screen.getByRole('complementary', { name: 'Acordes en esta hoja' }),
    ).toBeInTheDocument()
    expect(useChordSheetDetailStore.getState().chordsPanelOpen).toBe(true)

    expect(await axe(container)).toHaveNoViolations()
  })

  it('FR-3 (lg & mobile): starts collapsed on lg without custom layout, and opens left slide-over Sheet drawer on mobile (< lg) with shared voicing state and zero axe violations', async () => {
    const user = userEvent.setup()

    // 1) lg (1024px) starts collapsed until toggled
    mockViewport('lg')
    getMock.mockResolvedValueOnce(SHEET_WITH_CHORDS)
    const lgView = renderDetailPage()

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Lamento Boliviano',
      }),
    ).toBeInTheDocument()
    expect(
      lgView.container.querySelector('[data-slot="detail-left-pane"]'),
    ).toHaveAttribute('data-state', 'closed')
    await user.click(screen.getByRole('button', { name: 'Mostrar acordes (4)' }))
    expect(
      lgView.container.querySelector('[data-slot="detail-left-pane"]'),
    ).toHaveAttribute('data-state', 'open')
    lgView.unmount()

    // 2) Mobile (< lg): left Sheet drawer opens from Acordes toggle & shares voicing state with modal
    useChordSheetDetailStore.getState().resetDetailPreferences()
    mockViewport('mobile')
    getMock.mockResolvedValueOnce(SHEET_WITH_CHORDS)
    const { container } = renderDetailPage()

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Lamento Boliviano',
      }),
    ).toBeInTheDocument()

    // Tap chord G -> cycle voicing 1/3 -> 2/3 inside modal
    await user.click(
      screen
        .getAllByRole('button', {
          name: CHORD_SHEET_COPY.readerChordAriaLabel('G'),
        })
        .at(0)!,
    )
    const modal = document.querySelector(
      '[data-slot="chord-diagram-modal"]',
    ) as HTMLElement
    await user.click(
      within(modal).getByRole('button', { name: 'Siguiente posición de G' }),
    )
    await user.keyboard('{Escape}')

    // Open mobile left Sheet drawer -> shares 2/3 voicing and zero Insertar
    await user.click(
      screen.getByRole('button', { name: 'Mostrar acordes (4)' }),
    )
    const drawer = document.querySelector(
      '[data-slot="detail-chords-drawer"]',
    ) as HTMLElement
    expect(drawer).toBeInTheDocument()
    const drawerGCard = within(drawer)
      .getByRole('heading', { name: 'G' })
      .closest('[data-slot="chord-diagram-card"]') as HTMLElement
    expect(within(drawerGCard).getByText('2/3')).toBeInTheDocument()
    expect(
      within(drawer).queryByRole('button', { name: /Insertar/ }),
    ).not.toBeInTheDocument()

    expect(await axe(container)).toHaveNoViolations()

    await user.keyboard('{Escape}')
    await waitFor(() => {
      expect(
        document.querySelector('[data-slot="detail-chords-drawer"]'),
      ).not.toBeInTheDocument()
    })
  })

  it('EC-2: omits Tonalidad and Tempo badges when null, displays fallbacks in Info popover, and still transposes chords cleanly', async () => {
    const user = userEvent.setup()
    getMock.mockResolvedValueOnce({
      ...SHEET_WITH_CHORDS,
      key: null,
      tempo: null,
      capo: 3,
      updatedAt: SHEET.createdAt,
    })

    const { container } = renderDetailPage()

    expect(await screen.findByText('Capotraste: Traste 3')).toBeInTheDocument()
    expect(screen.queryByText(/Tonalidad:/)).not.toBeInTheDocument()
    expect(screen.queryByText(/BPM/)).not.toBeInTheDocument()

    // Transposition works safely even with key === null
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    expect(
      container.querySelector('[data-slot="detail-transpose-offset"]'),
    ).toHaveTextContent('+1 st')
    expect(
      container.querySelector('[data-slot="detail-transpose-key-preview"]'),
    ).not.toBeInTheDocument()

    // Info popover shows Sin tonalidad / Sin tempo and hides edited line
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.detailInfoButtonLabel }),
    )
    const popover = document.querySelector(
      '[data-slot="detail-info-popover"]',
    ) as HTMLElement
    expect(within(popover).getByText('Sin tonalidad')).toBeInTheDocument()
    expect(within(popover).getByText('Sin tempo')).toBeInTheDocument()
    expect(within(popover).queryByText(/Editada el/)).not.toBeInTheDocument()
  })

  it('renders studio loading skeleton, neutral not-found view for 403/404, and retryable alert for 503', async () => {
    const user = userEvent.setup()
    getMock.mockReturnValueOnce(new Promise(() => {}))
    const loadingView = renderDetailPage()
    expect(
      screen.getByRole('status', { name: 'Cargando hoja de acordes…' }),
    ).toHaveAttribute('aria-busy', 'true')
    loadingView.unmount()

    getMock.mockRejectedValueOnce({ status: 403, message: 'Forbidden' })
    const forbiddenView = renderDetailPage()
    expect(
      await screen.findByText(
        'No encontramos esta hoja de acordes o no tienes permiso para verla.',
      ),
    ).toBeInTheDocument()
    forbiddenView.unmount()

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

  it('FR-9: discrete Eliminar icon button confirms deletion, redirects preserving filters, and reports error toast on failure', async () => {
    const user = userEvent.setup()
    getMock.mockResolvedValue(SHEET)
    deleteMock
      .mockRejectedValueOnce(new Error('Network'))
      .mockResolvedValueOnce(undefined)

    const { router } = renderDetailPage({ fromSearch: '?key=Em' })

    // First attempt fails -> error toast shown, dialog stays open
    await user.click(await screen.findByRole('button', { name: 'Eliminar' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(
      within(dialog).getByText('¿Eliminar «Lamento Boliviano»?'),
    ).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() =>
      expect(toastErrorMock).toHaveBeenCalledWith(
        CHORD_SHEET_COPY.toastDeleteError,
        { id: 'chord-sheet-delete-error' },
      ),
    )
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()

    // Second attempt succeeds -> success toast and filter-preserving redirect
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(deleteMock).toHaveBeenCalledTimes(2))
    await waitFor(() =>
      expect(toastSuccessMock).toHaveBeenCalledWith(
        'Hoja de acordes eliminada.',
        { id: 'chord-sheet-deleted' },
      ),
    )
    expect(router.state.location.pathname).toBe('/chord-sheets')
    expect(router.state.location.search).toBe('?key=Em')
  })

  it('EC-4: resets temporary transposition to 0 st when navigating between songs while preserving persisted font scale', async () => {
    const user = userEvent.setup()
    const SECOND_SHEET: ChordSheet = {
      ...SHEET_WITH_CHORDS,
      id: 'cs-2',
      name: 'De Música Ligera',
      key: 'Bm',
      content: '[Bm]   [G]   [D]   [A]',
    }

    getMock
      .mockResolvedValueOnce(SHEET_WITH_CHORDS)
      .mockResolvedValueOnce(SECOND_SHEET)

    const { container, router } = renderDetailPage()
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Lamento Boliviano',
      }),
    ).toBeInTheDocument()

    // Apply +2 transposition and A+ font scale on song 1
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.detailFontScaleIncrease,
      }),
    )
    expect(
      container.querySelector('[data-slot="detail-transpose-offset"]'),
    ).toHaveTextContent('+2 st')
    expect(
      container.querySelector('[data-slot="detail-font-scale-value"]'),
    ).toHaveTextContent('119%')

    // Navigate to song 2 -> transposition resets to 0 st while 119% persists
    await act(async () => {
      await router.navigate('/chord-sheets/cs-2')
    })
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'De Música Ligera',
      }),
    ).toBeInTheDocument()
    expect(
      container.querySelector('[data-slot="detail-transpose-offset"]'),
    ).toHaveTextContent('0 st')
    expect(
      container.querySelector('[data-slot="detail-font-scale-value"]'),
    ).toHaveTextContent('119%')
    expect(
      screen.getByRole('region', { name: CHORD_SHEET_COPY.readerAriaLabel }),
    ).toHaveAttribute('data-font-scale', 'lg')
  })
})
