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
import { ChordSheetsLayout } from '@/features/chord-sheets/layouts/ChordSheetsLayout'
import { ChordSheetDetailPage } from '@/features/chord-sheets/pages/ChordSheetDetailPage'
import {
  DEFAULT_PREFERENCES,
  usePreferencesStore,
} from '@/shared/stores/preferences.store'
import { CHORD_SHEET_COPY } from '@/features/chord-sheets/utils/chordSheetConstants'
import {
  clearPlaybackDetailReturnState,
  peekPlaybackDetailReturnState,
  setPlaybackDetailReturnState,
} from '@/features/chord-sheets/utils/playbackDetailHandoff'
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
      {
        path: '/chord-sheets/:chordSheetId/play',
        element: <div data-testid="play-route">Reproductor</div>,
      },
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

describe('ChordSheetDetailPage (Live Reading Studio)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    clearPlaybackDetailReturnState()
    usePreferencesStore.setState({ ...DEFAULT_PREFERENCES })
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
    expect(
      within(strip).getByText('Instrumento original: Guitarra'),
    ).toBeInTheDocument()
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
    const viewInstrumentGroup = screen.getByRole('group', {
      name: CHORD_SHEET_COPY.viewInstrumentGroupLabel,
    })
    for (const btn of within(viewInstrumentGroup).getAllByRole('button')) {
      expect(btn).toBeDisabled()
    }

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

    // Audit full document.body while portal Info popover is open
    expect(
      await axe(document.body, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()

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
    // Audit full document.body while portal ChordDiagramModal is open
    expect(
      await axe(document.body, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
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
    ).toHaveTextContent('Tonalidad: Em a F#m')
    expect(
      container.querySelector('[data-slot="detail-transpose-key-preview"]'),
    ).toHaveTextContent('Em a F#m')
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
    // EC-8: viewInstrument also resets to song 2's original instrument via key={sheet.id}
    const switcherSong2 = screen.getByRole('group', {
      name: CHORD_SHEET_COPY.viewInstrumentGroupLabel,
    })
    expect(
      within(switcherSong2).getByRole('button', { name: /Guitarra/ }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(
      within(switcherSong2).getByRole('button', { name: /Piano/ }),
    ).toHaveAttribute('aria-pressed', 'false')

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
    expect(usePreferencesStore.getState().readerFontScale).toBe('sm')

    // Desktop toggle hides & restores left chords panel and persists in store
    await user.click(screen.getByRole('button', { name: 'Ocultar acordes' }))
    expect(
      container.querySelector('[data-slot="detail-left-pane"]'),
    ).toHaveAttribute('data-state', 'closed')
    expect(
      screen.queryByRole('complementary', { name: 'Acordes en esta hoja' }),
    ).not.toBeInTheDocument()
    expect(usePreferencesStore.getState().detailChordsPanelMode).toBe('closed')

    await user.click(screen.getByRole('button', { name: 'Mostrar acordes (4)' }))
    expect(
      screen.getByRole('complementary', { name: 'Acordes en esta hoja' }),
    ).toBeInTheDocument()
    expect(usePreferencesStore.getState().detailChordsPanelMode).toBe('open')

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
    usePreferencesStore.setState({ ...DEFAULT_PREFERENCES })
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

    // Audit full document.body while portal mobile Sheet drawer is open
    expect(
      await axe(document.body, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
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

    // Apply +2 transposition, switch viewing instrument to Piano, and bump A+ font scale on song 1
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    const switcherSong1 = screen.getByRole('group', {
      name: CHORD_SHEET_COPY.viewInstrumentGroupLabel,
    })
    await user.click(within(switcherSong1).getByRole('button', { name: /Piano/ }))
    expect(
      within(switcherSong1).getByRole('button', { name: /Piano/ }),
    ).toHaveAttribute('aria-pressed', 'true')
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
    // EC-8: viewInstrument also resets to song 2's original instrument via key={sheet.id}
    const switcherSong2 = screen.getByRole('group', {
      name: CHORD_SHEET_COPY.viewInstrumentGroupLabel,
    })
    expect(
      within(switcherSong2).getByRole('button', { name: /Guitarra/ }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(
      within(switcherSong2).getByRole('button', { name: /Piano/ }),
    ).toHaveAttribute('aria-pressed', 'false')
    expect(
      container.querySelector('[data-slot="detail-font-scale-value"]'),
    ).toHaveTextContent('119%')
    expect(
      screen.getByRole('region', { name: CHORD_SHEET_COPY.readerAriaLabel }),
    ).toHaveAttribute('data-font-scale', 'lg')
  })

  it('Spec 008 FR-6/FR-7/EC-5/EC-6: adapts Guitar capo 7 sheet to Piano sounding pitch, combines with manual transposition (including mod-12 zero shift), shows Piano diagrams & Info popover, and passes jest-axe', async () => {
    const user = userEvent.setup()
    const GUITAR_CAPO7_SHEET: ChordSheet = {
      ...SHEET,
      id: 'cs-capo7',
      name: 'Tema con Capo 7',
      instrument: 'guitar',
      key: 'Am',
      capo: 7,
      content: '[Verso]\n[Am]   [G]   [G/B]',
    }
    getMock.mockResolvedValueOnce(GUITAR_CAPO7_SHEET)

    const { container } = renderDetailPage(undefined, '/chord-sheets/cs-capo7')
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Tema con Capo 7',
      }),
    ).toBeInTheDocument()

    const switcher = screen.getByRole('group', {
      name: CHORD_SHEET_COPY.viewInstrumentGroupLabel,
    })
    const guitarBtn = within(switcher).getByRole('button', {
      name: /Guitarra/,
    })
    const pianoBtn = within(switcher).getByRole('button', { name: /Piano/ })
    expect(guitarBtn).toHaveAttribute('aria-pressed', 'true')
    expect(within(guitarBtn).getByText('Original')).toBeInTheDocument()
    expect(pianoBtn).toHaveAttribute('aria-pressed', 'false')

    // Switch viewing instrument from Guitarra (capo 7) to Piano
    await user.click(pianoBtn)
    expect(pianoBtn).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('status')).toHaveTextContent(
      CHORD_SHEET_COPY.viewInstrumentStatus('Piano'),
    )

    // Chords and key adapt +7 semitones: [Am] -> [Em], [G] -> [D], [G/B] -> [D/F#]
    expect(
      container.querySelector('[data-slot="detail-key-badge"]'),
    ).toHaveTextContent('Tonalidad: Am a Em')
    expect(
      container.querySelector('[data-slot="detail-transpose-key-preview"]'),
    ).toHaveTextContent('Am a Em')
    expect(
      container.querySelector('[data-slot="detail-capo-adapted-badge"]'),
    ).toHaveTextContent('Adaptado al tono real (capo 7)')

    // Left aside uses 1-column piano grid with PianoChordDiagram SVGs & real two-hand slash chord D/F#
    const aside = screen.getByRole('complementary', {
      name: 'Acordes en esta hoja',
    })
    expect(
      within(aside).getByText('Adaptado al tono real (capo 7)'),
    ).toBeInTheDocument()
    expect(within(aside).getByRole('heading', { name: 'Em' })).toBeInTheDocument()
    expect(
      within(aside).getByRole('heading', { name: 'D/F#' }),
    ).toBeInTheDocument()
    expect(within(aside).getByText('MI 5 · MD')).toBeInTheDocument()
    expect(
      aside.querySelector('[data-slot="used-chords-panel"]'),
    ).toHaveAttribute('data-instrument', 'piano')
    expect(
      aside.querySelector('[data-slot="used-chords-grid"]')?.className,
    ).toContain('grid-cols-1')
    expect(
      aside.querySelectorAll('[data-slot="piano-chord-diagram"]').length,
    ).toBeGreaterThanOrEqual(3)
    expect(within(aside).queryByText(/Capo 7/)).not.toBeInTheDocument()

    // Hover adapted chord Em shows Original: Am & Adaptado (capo 7)
    const emBtn = screen.getByRole('button', {
      name: CHORD_SHEET_COPY.readerChordAriaLabel('Em'),
    })
    fireEvent.pointerEnter(emBtn, { pointerType: 'mouse' })
    const hoverCard = document.querySelector(
      '[data-slot="chord-preview-hover-card"]',
    ) as HTMLElement
    expect(hoverCard).toHaveAttribute('data-instrument', 'piano')
    expect(within(hoverCard).getByText('Original: Am')).toBeInTheDocument()
    expect(within(hoverCard).getByText('Adaptado (capo 7)')).toBeInTheDocument()
    fireEvent.pointerLeave(emBtn, { pointerType: 'mouse' })

    // Click adapted chord Em opens piano ChordDiagramModal
    await user.click(emBtn)
    const modal = document.querySelector(
      '[data-slot="chord-diagram-modal"]',
    ) as HTMLElement
    expect(
      within(modal).getByText('Diagrama de teclado para el acorde Em.'),
    ).toBeInTheDocument()
    expect(within(modal).getByText('Original: Am')).toBeInTheDocument()
    expect(
      within(modal).getByText('Adaptado al tono real (capo 7)'),
    ).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => {
      expect(
        document.querySelector('[data-slot="chord-diagram-modal"]'),
      ).not.toBeInTheDocument()
    })

    // Info popover shows Instrumento original (Guitarra), Viendo en (Piano), and Am → Em
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.detailInfoButtonLabel }),
    )
    const popover = document.querySelector(
      '[data-slot="detail-info-popover"]',
    ) as HTMLElement
    expect(within(popover).getByText('Viendo en')).toBeInTheDocument()
    expect(within(popover).getByText('Piano')).toBeInTheDocument()
    expect(within(popover).getByText('Am → Em')).toBeInTheDocument()
    await user.keyboard('{Escape}')

    // Combine with manual +2 st -> total +9 st ([Am] -> [F#m]) and combined notice
    const transposeUp = screen.getByRole('button', {
      name: CHORD_SHEET_COPY.transposeUpLabel,
    })
    await user.click(transposeUp)
    await user.click(transposeUp)
    expect(
      container.querySelector('[data-slot="detail-capo-adapted-badge"]'),
    ).toHaveTextContent('Adaptado al tono real (capo 7) · +2 st')
    expect(
      within(aside).getByText('Adaptado al tono real (capo 7) · +2 st'),
    ).toBeInTheDocument()
    expect(
      within(aside).getByRole('heading', { name: 'F#m' }),
    ).toBeInTheDocument()

    // Reset and step -7 st -> net 0 mod 12 suppresses redundant Am → Am preview while keeping combined notice
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeResetLabel }),
    )
    const transposeDown = screen.getByRole('button', {
      name: CHORD_SHEET_COPY.transposeDownLabel,
    })
    for (let i = 0; i < 7; i += 1) {
      await user.click(transposeDown)
    }
    expect(
      container.querySelector('[data-slot="detail-capo-adapted-badge"]'),
    ).toHaveTextContent('Adaptado al tono real (capo 7) · -7 st')
    expect(
      container.querySelector('[data-slot="detail-transpose-key-preview"]'),
    ).not.toBeInTheDocument()
    expect(
      container.querySelector('[data-slot="detail-key-badge"]'),
    ).toHaveTextContent('Tonalidad: Am')

    expect(await axe(container)).toHaveNoViolations()
  })

  it('Spec 008 FR-6/FR-7: opens a Piano original sheet omitting Capo in strip and Info popover, switches to Guitar diagrams cleanly, and passes jest-axe', async () => {
    const user = userEvent.setup()
    const PIANO_SHEET: ChordSheet = {
      ...SHEET,
      id: 'cs-piano-1',
      name: 'Balada en Piano',
      instrument: 'piano',
      key: 'C',
      capo: 0,
      content: '[Intro]\n[C]   [G/B]   [Am]',
    }
    getMock.mockResolvedValueOnce(PIANO_SHEET)

    const { container } = renderDetailPage(undefined, '/chord-sheets/cs-piano-1')
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Balada en Piano',
      }),
    ).toBeInTheDocument()

    const strip = container.querySelector(
      '[data-slot="detail-metadata-strip"]',
    ) as HTMLElement
    expect(
      within(strip).getByText('Instrumento original: Piano'),
    ).toBeInTheDocument()
    expect(within(strip).queryByText(/Capotraste/)).not.toBeInTheDocument()

    // Aside opens with Piano diagrams & real slash chord G/B
    const aside = screen.getByRole('complementary', {
      name: 'Acordes en esta hoja',
    })
    expect(
      aside.querySelectorAll('[data-slot="piano-chord-diagram"]').length,
    ).toBe(3)
    expect(within(aside).getByText('MI 5 · MD')).toBeInTheDocument()

    // Info popover omits Capotraste for Piano original sheets
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.detailInfoButtonLabel }),
    )
    const popover = document.querySelector(
      '[data-slot="detail-info-popover"]',
    ) as HTMLElement
    expect(within(popover).queryByText('Capotraste')).not.toBeInTheDocument()
    expect(within(popover).queryByText('Viendo en')).not.toBeInTheDocument()
    await user.keyboard('{Escape}')

    // Switch to Guitar -> diagrams switch to GuitarChordDiagram with Digitación base on G/B
    const switcher = screen.getByRole('group', {
      name: CHORD_SHEET_COPY.viewInstrumentGroupLabel,
    })
    await user.click(within(switcher).getByRole('button', { name: /Guitarra/ }))
    expect(
      aside.querySelectorAll('[data-slot="guitar-chord-diagram"]').length,
    ).toBe(3)
    expect(within(aside).getByText('Digitación base')).toBeInTheDocument()

    expect(await axe(container)).toHaveNoViolations()
  })

  it('Spec 010 FR-1: forwards active transposition, viewing instrument, and fromSearch via "Reproducir" and restores them once from ephemeral playbackDetailHandoff', async () => {
    const user = userEvent.setup()
    getMock.mockResolvedValue(SHEET_WITH_CHORDS)

    const { router } = renderDetailPage({ fromSearch: '?q=lamento' })

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Lamento Boliviano',
      }),
    ).toBeInTheDocument()

    // Shift +2 semitones and switch viewing instrument to Piano before clicking Reproducir
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    const switcher = screen.getByRole('group', {
      name: CHORD_SHEET_COPY.viewInstrumentGroupLabel,
    })
    await user.click(within(switcher).getByRole('button', { name: /Piano/ }))

    const playLink = screen.getByRole('link', {
      name: CHORD_SHEET_COPY.playAction,
    })
    expect(playLink).toHaveAttribute('href', '/chord-sheets/cs-1/play')
    await user.click(playLink)

    expect(await screen.findByTestId('play-route')).toBeInTheDocument()
    expect(router.state.location.state).toEqual({
      fromSearch: '?q=lamento',
      returnTo: '/chord-sheets/cs-1',
      returnOrigin: 'detail',
      transposeSemitones: 2,
      viewInstrument: 'piano',
    })

    // Simulate ephemeral handoff set on /play teardown -> Detail restores once and clears immediately
    setPlaybackDetailReturnState({
      sheetId: 'cs-1',
      transposeSemitones: 2,
      viewInstrument: 'piano',
    })
    await act(async () => {
      await router.navigate('/chord-sheets/cs-1', {
        state: { fromSearch: '?q=lamento' },
      })
    })

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Lamento Boliviano',
      }),
    ).toBeInTheDocument()
    expect(peekPlaybackDetailReturnState('cs-1')).toBeNull()
    expect(
      screen.getByRole('button', { name: /Piano/ }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(
      document.querySelector('[data-slot="detail-transpose-offset"]'),
    ).toHaveTextContent('+2 st')
  })

  it('Spec 010 v1.4.2 EC-10 / EC-20: keeps Detail diagrams in sync on near-50,000-char sheets and prunes orphaned handoff via ChordSheetsLayout when visiting List before Detail', async () => {
    const user = userEvent.setup()
    mockViewport('xl')

    // Near-50,000-char Guitar Capo 1 sheet where natural [F] -> [F#] grows beyond 50,000 chars
    const repeatedChords = '[F] '.repeat(12_495)
    const longSheet: ChordSheet = {
      ...SHEET_WITH_CHORDS,
      id: 'cs-long',
      name: 'Hoja Larga 50k',
      instrument: 'guitar',
      key: 'F',
      capo: 1,
      content: repeatedChords.trimEnd(),
    }
    expect(longSheet.content.length).toBeLessThanOrEqual(50_000)

    // First verify ChordSheetsLayout prunes an orphaned handoff when landing on /chord-sheets (List)
    setPlaybackDetailReturnState({
      sheetId: 'cs-long',
      transposeSemitones: 3,
      viewInstrument: 'piano',
    })
    getMock.mockResolvedValue(longSheet)

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const router = createMemoryRouter(
      [
        {
          path: '/chord-sheets',
          element: <ChordSheetsLayout />,
          children: [
            { index: true, element: <div data-testid="list-route">Lista</div> },
            { path: ':chordSheetId', element: <ChordSheetDetailPage /> },
          ],
        },
      ],
      { initialEntries: ['/chord-sheets'] },
    )

    render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )

    expect(await screen.findByTestId('list-route')).toBeInTheDocument()
    expect(peekPlaybackDetailReturnState('cs-long')).toBeNull()

    // Navigate to Detail directly from List -> opens clean at Guitarra & 0 st
    await act(async () => {
      await router.navigate('/chord-sheets/cs-long')
    })
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Hoja Larga 50k' }),
    ).toBeInTheDocument()
    expect(
      document.querySelector('[data-slot="detail-transpose-offset"]'),
    ).toHaveTextContent('0 st')

    // Switch to Piano -> unbounded in-memory transposition shifts [F] -> [F#] in BOTH reader & diagrams
    const switcher = screen.getByRole('group', {
      name: CHORD_SHEET_COPY.viewInstrumentGroupLabel,
    })
    await user.click(within(switcher).getByRole('button', { name: /Piano/ }))

    const aside = screen.getByRole('complementary', {
      name: 'Acordes en esta hoja',
    })
    expect(
      within(aside).getByRole('heading', { level: 3, name: 'F#' }),
    ).toBeInTheDocument()
    expect(
      within(aside).queryByRole('heading', { level: 3, name: 'F' }),
    ).not.toBeInTheDocument()
  })

  it('transitions immediately to neutral ChordSheetNotFound on remote 404 refetch, dismisses hovercard on window Escape, and passes document.body axe', async () => {
    mockViewport('xl')
    getMock
      .mockResolvedValueOnce(SHEET_WITH_CHORDS)
      .mockRejectedValueOnce({ status: 404, message: 'Deleted remotely' })

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const router = createMemoryRouter(
      [
        { path: '/chord-sheets/:chordSheetId', element: <ChordSheetDetailPage /> },
      ],
      {
        initialEntries: [
          {
            pathname: '/chord-sheets/cs-1',
            state: { fromSearch: '?q=lamento' },
          },
        ],
      },
    )

    render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lamento Boliviano' }),
    ).toBeInTheDocument()

    // Open hovercard via mouse pointerEnter, blur focus away to body, and dismiss via window Escape
    const gBtn = screen
      .getAllByRole('button', { name: CHORD_SHEET_COPY.readerChordAriaLabel('G') })
      .at(0)!
    fireEvent.pointerEnter(gBtn, { pointerType: 'mouse' })
    expect(
      document.querySelector('[data-slot="chord-preview-hover-card"]'),
    ).toBeInTheDocument()

    gBtn.blur()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(
      document.querySelector('[data-slot="chord-preview-hover-card"]'),
    ).not.toBeInTheDocument()

    expect(
      await axe(document.body, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()

    // Simulate remote deletion refetch -> isNotFoundOrDenied takes precedence over stale cached sheet
    await act(async () => {
      await client.invalidateQueries({ queryKey: ['chord-sheets'] })
    })
    expect(
      await screen.findByText(
        'No encontramos esta hoja de acordes o no tienes permiso para verla.',
      ),
    ).toBeInTheDocument()
  })
})
