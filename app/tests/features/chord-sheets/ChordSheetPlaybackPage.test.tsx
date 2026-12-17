import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { getMock } = vi.hoisted(() => ({
  getMock: vi.fn(),
}))

vi.mock('@/features/chord-sheets/apis/services/chordSheet.service', () => ({
  getChordSheetById: getMock,
}))

import type {
  ChordSheet,
  ChordSheetPlaybackNavState,
} from '@/features/chord-sheets/interfaces/chordSheet.interface'
import { ChordSheetPlaybackPage } from '@/features/chord-sheets/pages/ChordSheetPlaybackPage'
import { CHORD_SHEET_COPY } from '@/features/chord-sheets/utils/chordSheetConstants'
import {
  clearPlaybackDetailReturnState,
  peekPlaybackDetailReturnState,
} from '@/features/chord-sheets/utils/playbackDetailHandoff'
import {
  DEFAULT_PREFERENCES,
  usePreferencesStore,
} from '@/shared/stores/preferences.store'
import { useSessionStore } from '@/shared/stores/session.store'

const SAMPLE_SHEET: ChordSheet = {
  id: 'cs-1',
  type: 'chord-sheet',
  authorId: 'u1',
  name: 'Lamento Boliviano',
  instrument: 'guitar',
  key: 'Em',
  tempo: 120,
  capo: 2,
  content: [
    '[Verso]',
    '[Em]        [Bm]',
    'Me quieren agitar',
    '',
    '[Am]Me incitan a gri[Em]tar',
    '    Esta línea conserva espacios exactos y es lo suficientemente larga para desplazamiento horizontal',
  ].join('\n'),
  createdAt: new Date(2026, 10, 30, 10, 0),
  updatedAt: new Date(2026, 10, 30, 15, 30),
}

const INSTRUMENTAL_SHEET: ChordSheet = {
  ...SAMPLE_SHEET,
  id: 'cs-inst',
  name: 'Solo Instrumental',
  content: '[Intro]\n[Am]    [G]\n[C]     [F]',
}

const NO_CHORDS_SHEET: ChordSheet = {
  ...SAMPLE_SHEET,
  id: 'cs-lyrics',
  name: 'Solo Letra',
  content: '[Verso]\nPrimera línea sin acordes\nSegunda línea sin acordes',
}

const SECTIONS_ONLY_SHEET: ChordSheet = {
  ...SAMPLE_SHEET,
  id: 'cs-sections',
  name: 'Estructura vacía',
  content: '[Intro]\n\n[Verso]',
}

function renderPlaybackPage(
  state?: ChordSheetPlaybackNavState,
  initialPath = '/chord-sheets/cs-1/play',
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const router = createMemoryRouter(
    [
      { path: '/chord-sheets', element: <div data-testid="list-dest">Lista</div> },
      {
        path: '/chord-sheets/:chordSheetId',
        element: <div data-testid="detail-dest">Detalle</div>,
      },
      {
        path: '/chord-sheets/:chordSheetId/play',
        element: <ChordSheetPlaybackPage />,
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

function mockDesktopMediaQuery(isDesktop: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches: query === '(min-width: 1024px)' ? isDesktop : false,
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

function makeCanvasScrollable(canvas: HTMLElement) {
  Object.defineProperty(canvas, 'clientHeight', {
    configurable: true,
    value: 500,
  })
  Object.defineProperty(canvas, 'scrollHeight', {
    configurable: true,
    value: 1500,
  })
  const lines = canvas.querySelector('[data-slot="playback-lines"]')
  if (lines) {
    Object.defineProperty(lines, 'scrollHeight', {
      configurable: true,
      value: 1200,
    })
  }
}

describe('ChordSheetPlaybackPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    localStorage.clear()
    clearPlaybackDetailReturnState()
    usePreferencesStore.setState({ ...DEFAULT_PREFERENCES })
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

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('CA-01 / CA-06 / FR-2: renders non-interactive visual chords, strict zero-wrap classes, inherited transposition + piano capo adaptation, and passes jest-axe', async () => {
    getMock.mockResolvedValueOnce(SAMPLE_SHEET)

    const { container } = renderPlaybackPage({
      fromSearch: '?q=lamento',
      returnTo: '/chord-sheets/cs-1',
      returnOrigin: 'detail',
      transposeSemitones: 2,
      viewInstrument: 'piano',
    })

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Lamento Boliviano',
      }),
    ).toBeInTheDocument()

    // Transposed key badge (Em +2 transpose +2 capo adaptation = +4 -> G#m) & Piano adapted badge
    expect(
      document.querySelector('[data-slot="playback-key-badge"]'),
    ).toHaveTextContent('Em a G#m')
    expect(
      document.querySelector('[data-slot="playback-adapted-badge"]'),
    ).toHaveTextContent('Adaptado (capo 2)')

    // Chords render strictly as non-interactive <span> badges (zero buttons inside canvas)
    const canvas = screen.getByRole('region', {
      name: CHORD_SHEET_COPY.playbackCanvasAriaLabel,
    })
    expect(
      canvas.querySelectorAll('[data-slot="playback-chord-badge"]').length,
    ).toBeGreaterThan(0)
    expect(within(canvas).queryAllByRole('button')).toHaveLength(0)

    // Strict zero-wrap structure (`w-max min-w-full`, `whitespace-pre`, `flex-nowrap`)
    const contentWrap = canvas.querySelector('[data-slot="playback-content"]')
    expect(contentWrap).toHaveClass('w-max', 'min-w-full')
    const chordLyricRow = canvas.querySelector(
      '[data-slot="playback-chord-lyric-row"]',
    )
    expect(chordLyricRow).toHaveClass('flex-nowrap')
    expect(chordLyricRow).not.toHaveClass('flex-wrap')

    const lyricLines = canvas.querySelectorAll('[data-slot="playback-lyric-line"]')
    expect(lyricLines[0]).toHaveClass('whitespace-pre')
    expect(lyricLines[1]?.textContent).toBe(
      '    Esta línea conserva espacios exactos y es lo suficientemente larga para desplazamiento horizontal',
    )

    // Highlight active on first block when playbackHighlightEnabled === true
    expect(
      canvas.querySelector('[data-playback-active="true"]'),
    ).toHaveAttribute('aria-current', 'location')

    // No highlight toggle rendered inside the viewer (managed strictly in /settings)
    expect(
      screen.queryByRole('switch', { name: /resaltar/i }),
    ).not.toBeInTheDocument()

    expect(await axe(container)).toHaveNoViolations()
  })

  it('CA-02 / CA-03 / CA-07: applies cold-load hydration until user edits session controls, then keeps showChords, speed, and fontScale strictly session-only', async () => {
    const user = userEvent.setup()
    getMock.mockResolvedValueOnce(SAMPLE_SHEET)

    renderPlaybackPage()
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lamento Boliviano' }),
    ).toBeInTheDocument()

    // Cold-load remote hydration updates non-overridden controls automatically
    act(() => {
      usePreferencesStore.setState({
        playbackShowChords: true,
        playbackScrollSpeed: 4.5,
        readerFontScale: 'lg',
      })
    })
    expect(
      document.querySelector('[data-slot="playback-speed-readout"]'),
    ).toHaveTextContent('4.5')
    expect(
      document.querySelector('[data-slot="playback-font-scale-value"]'),
    ).toHaveTextContent('119%')

    // Toggle chords OFF in session -> hides chord pills, preserves blank lines, leaves store untouched
    const chordsBtn = screen.getByRole('button', {
      name: CHORD_SHEET_COPY.playbackChordsToggleAriaLabel,
    })
    expect(chordsBtn).toHaveAttribute('aria-pressed', 'true')
    await user.click(chordsBtn)

    expect(chordsBtn).toHaveAttribute('aria-pressed', 'false')
    expect(usePreferencesStore.getState().playbackShowChords).toBe(true)
    expect(
      document.querySelectorAll('[data-slot="playback-chord-badge"]'),
    ).toHaveLength(0)
    expect(
      document.querySelectorAll('[data-slot="playback-blank"]'),
    ).toHaveLength(1)
    expect(
      document.querySelector('[data-slot="playback-live-status"]'),
    ).toHaveTextContent('Acordes ocultos en esta sesión')

    // Adjust session speed via keyboard on Slider without mutating store or auto-starting playback
    const speedSlider = screen.getByRole('slider', {
      name: CHORD_SHEET_COPY.playbackSpeedLabel,
    })
    speedSlider.focus()
    await user.keyboard('{ArrowRight}')
    expect(
      document.querySelector('[data-slot="playback-speed-readout"]'),
    ).toHaveTextContent('5')
    expect(usePreferencesStore.getState().playbackScrollSpeed).toBe(4.5)
    expect(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.playbackPlayLabel }),
    ).toBeInTheDocument()

    // Scale font via reused ReaderFontScaleControls (A+ -> 138%, reset -> 100%, A- -> 88%) without mutating store
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.detailFontScaleIncrease }),
    )
    expect(
      document.querySelector('[data-slot="playback-font-scale-value"]'),
    ).toHaveTextContent('138%')
    expect(usePreferencesStore.getState().readerFontScale).toBe('lg')

    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.detailFontScaleReset }),
    )
    expect(
      document.querySelector('[data-slot="playback-font-scale-value"]'),
    ).toHaveTextContent('100%')

    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.detailFontScaleDecrease }),
    )
    expect(
      document.querySelector('[data-slot="playback-font-scale-value"]'),
    ).toHaveTextContent('88%')
    expect(usePreferencesStore.getState().readerFontScale).toBe('lg')

    // Subsequent store update does NOT overwrite locked session overrides
    act(() => {
      usePreferencesStore.setState({
        playbackShowChords: true,
        playbackScrollSpeed: 8,
        readerFontScale: 'xl',
      })
    })
    expect(chordsBtn).toHaveAttribute('aria-pressed', 'false')
    expect(
      document.querySelector('[data-slot="playback-speed-readout"]'),
    ).toHaveTextContent('5')
    expect(
      document.querySelector('[data-slot="playback-font-scale-value"]'),
    ).toHaveTextContent('88%')
  })

  it('CA-05: applies zero highlight/dimming/lead-out effects when playbackHighlightEnabled is false', async () => {
    usePreferencesStore.setState({
      ...DEFAULT_PREFERENCES,
      playbackHighlightEnabled: false,
    })
    getMock.mockResolvedValueOnce(SAMPLE_SHEET)

    renderPlaybackPage()
    const canvas = await screen.findByRole('region', {
      name: CHORD_SHEET_COPY.playbackCanvasAriaLabel,
    })

    expect(canvas).toHaveAttribute('data-highlight-enabled', 'false')
    expect(canvas.querySelector('[data-playback-active]')).toBeNull()
    expect(canvas.querySelector('[data-playback-dimmed]')).toBeNull()
    expect(canvas.querySelector('[aria-current]')).toBeNull()
    expect(canvas.querySelector('[data-slot="playback-lead-out"]')).toBeNull()
  })

  it('CA-04 / FR-6 / EC-13: hides/restores controls with scrollTop compensation & focus handoff, honors WCAG 2.1.4 Space/Escape-only shortcuts, and sets ephemeral Detail handoff on exit', async () => {
    const user = userEvent.setup()
    getMock.mockResolvedValueOnce(SAMPLE_SHEET)

    const { router } = renderPlaybackPage({
      fromSearch: '?q=lamento',
      returnTo: '/chord-sheets/cs-1',
      returnOrigin: 'detail',
      transposeSemitones: 3,
      viewInstrument: 'guitar',
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lamento Boliviano' }),
    ).toBeInTheDocument()

    const canvas = screen.getByRole('region', {
      name: CHORD_SHEET_COPY.playbackCanvasAriaLabel,
    })
    makeCanvasScrollable(canvas)
    canvas.scrollTop = 200

    const topBar = document.querySelector(
      '[data-slot="playback-top-bar"]',
    ) as HTMLElement
    topBar.getBoundingClientRect = () =>
      ({
        height: 52,
        width: 1024,
        top: 0,
        bottom: 52,
        left: 0,
        right: 1024,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect

    // Space on canvas toggles play/pause (ignoring repeat & modifier keys & zero single-letter shortcuts)
    canvas.focus()
    fireEvent.keyDown(canvas, { key: ' ', code: 'Space' })
    expect(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.playbackPauseLabel }),
    ).toBeInTheDocument()

    // Repeat Space & Ctrl+Space & single letters (c/f/h/r) do nothing
    fireEvent.keyDown(canvas, { key: ' ', code: 'Space', repeat: true })
    fireEvent.keyDown(canvas, { key: ' ', code: 'Space', ctrlKey: true })
    fireEvent.keyDown(canvas, { key: 'c' })
    fireEvent.keyDown(canvas, { key: 'h' })
    expect(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.playbackPauseLabel }),
    ).toBeInTheDocument()
    expect(
      document.querySelector('[data-slot="playback-top-bar"]'),
    ).toBeInTheDocument()

    // Hide controls -> compensates scrollTop (-52) while playback stays active and focuses "Mostrar controles"
    const beforeHideTop = canvas.scrollTop
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.playbackHideControlsLabel,
      }),
    )
    expect(Math.abs(canvas.scrollTop - (beforeHideTop - 52))).toBeLessThan(10)
    const showControlsBtn = screen.getByRole('button', {
      name: CHORD_SHEET_COPY.playbackShowControlsLabel,
    })
    expect(showControlsBtn).toHaveFocus()
    expect(
      document.querySelector('[data-slot="playback-floating-pill"]'),
    ).toBeInTheDocument()
    // Audit full document.body while playback-floating-pill is visible
    expect(
      await axe(document.body, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()

    // Escape restores controls (+52) and returns focus to "Ocultar controles"
    const beforeShowTop = canvas.scrollTop
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(Math.abs(canvas.scrollTop - (beforeShowTop + 52))).toBeLessThan(10)
    expect(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.playbackHideControlsLabel,
      }),
    ).toHaveFocus()

    // Volver al inicio resets scrollTop & scrollLeft and announces
    canvas.scrollLeft = 80
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.playbackScrollToTopLabel,
      }),
    )
    expect(canvas.scrollTop).toBe(0)
    expect(canvas.scrollLeft).toBe(0)
    expect(
      document.querySelector('[data-slot="playback-live-status"]'),
    ).toHaveTextContent('De vuelta al inicio de la hoja')

    // Click "Salir" -> navigates to Detail forwarding { fromSearch } and stores ephemeral handoff
    await user.click(
      screen.getByRole('link', {
        name: CHORD_SHEET_COPY.playbackExitAriaLabel,
      }),
    )
    expect(await screen.findByTestId('detail-dest')).toBeInTheDocument()
    expect(router.state.location.state).toEqual({ fromSearch: '?q=lamento' })
    expect(peekPlaybackDetailReturnState('cs-1')).toEqual({
      sheetId: 'cs-1',
      transposeSemitones: 3,
      viewInstrument: 'guitar',
    })
  })

  it('EC-6 / EC-7 / EC-15: handles instrumental chords-hidden mid-playback pause + CTA, 0-chord disabled toggle, and sections-only sheets', async () => {
    const user = userEvent.setup()

    // 1. Instrumental chords-only sheet: start playing then hide chords -> pauses & shows recovery CTA
    getMock.mockResolvedValueOnce(INSTRUMENTAL_SHEET)
    const first = renderPlaybackPage(undefined, '/chord-sheets/cs-inst/play')
    const canvas = await screen.findByRole('region', {
      name: CHORD_SHEET_COPY.playbackCanvasAriaLabel,
    })
    makeCanvasScrollable(canvas)

    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.playbackPlayLabel }),
    )
    expect(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.playbackPauseLabel }),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.playbackChordsToggleAriaLabel,
      }),
    )

    expect(
      screen.getByText(CHORD_SHEET_COPY.playbackHiddenChordsOnlyNotice),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.playbackPlayLabel }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.playbackScrollToTopLabel,
      }),
    ).toBeDisabled()

    // Recovery CTA restores chords in session without altering store
    await user.click(
      within(
        document.querySelector(
          '[data-slot="playback-chords-hidden-notice"]',
        ) as HTMLElement,
      ).getByRole('button', { name: CHORD_SHEET_COPY.playbackShowChordsCta }),
    )
    expect(
      screen.queryByText(CHORD_SHEET_COPY.playbackHiddenChordsOnlyNotice),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.playbackPlayLabel }),
    ).toBeEnabled()
    first.unmount()

    // 2. 0-chord sheet disables "Mostrar acordes", "Mostrar diagramas de acordes" & Transpose controls cleanly
    getMock.mockResolvedValueOnce(NO_CHORDS_SHEET)
    const second = renderPlaybackPage(undefined, '/chord-sheets/cs-lyrics/play')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Solo Letra' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.playbackChordsToggleAriaLabel,
      }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.playbackDiagramsToggleAriaLabel,
      }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.transposeDownLabel,
      }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.transposeUpLabel,
      }),
    ).toBeDisabled()
    expect(
      document.querySelector('[data-slot="playback-chords-pane"]'),
    ).toBeNull()
    // Disabled 0-chord transpose offset button is wrapped inside a non-disabled inline-flex tooltip trigger
    const zeroOffsetBtn = document.querySelector(
      '[data-slot="playback-transpose-offset"]',
    ) as HTMLButtonElement
    expect(zeroOffsetBtn).toBeDisabled()
    expect(zeroOffsetBtn.parentElement?.tagName).toBe('SPAN')
    expect(zeroOffsetBtn.parentElement).toHaveClass('inline-flex')
    second.unmount()

    // 3. Sections-only sheet (EC-15): renders sections intact, 0 highlighted lines, no hidden-chords notice
    getMock.mockResolvedValueOnce(SECTIONS_ONLY_SHEET)
    renderPlaybackPage(undefined, '/chord-sheets/cs-sections/play')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Estructura vacía' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Intro')).toBeInTheDocument()
    expect(screen.getByText('Verso')).toBeInTheDocument()
    expect(
      screen.queryByText(CHORD_SHEET_COPY.playbackHiddenChordsOnlyNotice),
    ).not.toBeInTheDocument()
  })

  it('FR-1: renders loading skeleton, neutral 404 not-found state, and retryable error alert', async () => {
    const user = userEvent.setup()

    // Loading state
    let resolveLoad!: (sheet: ChordSheet) => void
    getMock.mockImplementationOnce(
      () =>
        new Promise<ChordSheet>((resolve) => {
          resolveLoad = resolve
        }),
    )
    const loadingView = renderPlaybackPage()
    expect(
      screen.getByRole('status', {
        name: CHORD_SHEET_COPY.playbackLoadingAriaLabel,
      }),
    ).toHaveAttribute('aria-busy', 'true')
    resolveLoad(SAMPLE_SHEET)
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lamento Boliviano' }),
    ).toBeInTheDocument()
    loadingView.unmount()

    // 404 not found
    getMock.mockRejectedValueOnce({ status: 404, message: 'Not found' })
    const notFoundView = renderPlaybackPage()
    expect(
      await screen.findByText(CHORD_SHEET_COPY.notFoundTitle),
    ).toBeInTheDocument()
    notFoundView.unmount()

    // 503 transient error preserves fromSearch on exit link + supports retry
    getMock
      .mockRejectedValueOnce({ status: 503, message: 'Unavailable' })
      .mockResolvedValueOnce(SAMPLE_SHEET)
    const { router: errorRouter, unmount: unmountRetryView } = renderPlaybackPage({
      fromSearch: '?instrument=piano',
      returnTo: '/chord-sheets/cs-1',
      returnOrigin: 'detail',
    })
    expect(await screen.findByRole('alert')).toHaveTextContent(
      CHORD_SHEET_COPY.detailLoadError,
    )
    const exitOnErrorLink = screen.getByRole('link', {
      name: CHORD_SHEET_COPY.playbackExitLabel,
    })
    expect(exitOnErrorLink).toHaveAttribute('href', '/chord-sheets/cs-1')
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.retryAction }),
    )
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lamento Boliviano' }),
    ).toBeInTheDocument()
    expect(errorRouter.state.location.state).toMatchObject({
      fromSearch: '?instrument=piano',
    })
    unmountRetryView()

    // Clicking exit directly from 503 error view forwards { fromSearch } cleanly
    getMock.mockRejectedValueOnce({ status: 503, message: 'Unavailable' })
    const { router: exitErrorRouter } = renderPlaybackPage(
      {
        fromSearch: '?q=balada',
        returnTo: '/chord-sheets/cs-2',
        returnOrigin: 'detail',
      },
      '/chord-sheets/cs-2/play',
    )
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    await user.click(
      screen.getByRole('link', {
        name: CHORD_SHEET_COPY.playbackExitLabel,
      }),
    )
    expect(await screen.findByTestId('detail-dest')).toBeInTheDocument()
    expect(exitErrorRouter.state.location.state).toEqual({
      fromSearch: '?q=balada',
    })
  })

  it('covers Capo badge, Fullscreen toggle + announcement, end-of-sheet Reiniciar parity on bar & pill, Space ignored on interactive controls, and empty-content fallback', async () => {
    const user = userEvent.setup()

    let fsElement: Element | null = null
    Object.defineProperty(document, 'fullscreenEnabled', {
      configurable: true,
      get: () => true,
    })
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => fsElement,
    })
    Object.defineProperty(document, 'exitFullscreen', {
      configurable: true,
      value: vi.fn(async () => {
        fsElement = null
        document.dispatchEvent(new Event('fullscreenchange'))
      }),
    })
    Object.defineProperty(document.documentElement, 'requestFullscreen', {
      configurable: true,
      value: vi.fn(async () => {
        fsElement = document.documentElement
        document.dispatchEvent(new Event('fullscreenchange'))
      }),
    })

    getMock.mockResolvedValueOnce(SAMPLE_SHEET)
    const first = renderPlaybackPage({
      returnTo: '/chord-sheets/cs-1',
      returnOrigin: 'detail',
      transposeSemitones: 0,
      viewInstrument: 'guitar',
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lamento Boliviano' }),
    ).toBeInTheDocument()

    // Guitar viewed in Guitar with capo 2 shows Capo 2 badge
    expect(
      document.querySelector('[data-slot="playback-capo-badge"]'),
    ).toHaveTextContent('Capo 2')

    // Fullscreen toggle enters & exits fullscreen with live announcements
    const viewerRoot = document.querySelector(
      '[data-slot="playback-viewer"]',
    ) as HTMLElement
    viewerRoot.requestFullscreen = vi.fn(async () => {
      fsElement = viewerRoot
      document.dispatchEvent(new Event('fullscreenchange'))
    })

    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.playbackEnterFullscreenLabel,
      }),
    )
    expect(
      document.querySelector('[data-slot="playback-live-status"]'),
    ).toHaveTextContent('Pantalla completa activada')

    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.playbackExitFullscreenLabel,
      }),
    )
    expect(
      document.querySelector('[data-slot="playback-live-status"]'),
    ).toHaveTextContent('Pantalla completa desactivada')

    // Space focused on a button is ignored by the global shortcut handler
    const playBtn = screen.getByRole('button', {
      name: CHORD_SHEET_COPY.playbackPlayLabel,
    })
    playBtn.focus()
    fireEvent.keyDown(playBtn, { key: ' ', code: 'Space' })
    expect(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.playbackPlayLabel }),
    ).toBeInTheDocument()

    // Reach end of sheet -> shows "Reiniciar" on BOTH control bar & floating pill + announces end
    const canvas = screen.getByRole('region', {
      name: CHORD_SHEET_COPY.playbackCanvasAriaLabel,
    })
    makeCanvasScrollable(canvas)
    await user.click(playBtn)
    canvas.scrollTop = 1000
    fireEvent.scroll(canvas)

    expect(
      document.querySelector('[data-slot="playback-live-status"]'),
    ).toHaveTextContent('Fin de la hoja de acordes')
    expect(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.playbackRestartLabel }),
    ).toBeInTheDocument()

    // Hide controls while isAtEnd=true -> floating pill mirrors "Reiniciar"
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.playbackHideControlsLabel,
      }),
    )
    expect(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.playbackRestartLabel }),
    ).toBeInTheDocument()
    // Click "Mostrar controles" directly to restore
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.playbackShowControlsLabel,
      }),
    )
    expect(
      document.querySelector('[data-slot="playback-top-bar"]'),
    ).toBeInTheDocument()
    first.unmount()

    // Empty-content sheet renders clean empty fallback message
    getMock.mockResolvedValueOnce({
      ...SAMPLE_SHEET,
      id: 'cs-empty',
      content: '   \n  ',
    })
    renderPlaybackPage(undefined, '/chord-sheets/cs-empty/play')
    expect(
      await screen.findByText(CHORD_SHEET_COPY.detailReaderEmptyState),
    ).toBeInTheDocument()
  })

  it('v1.3.0 FR-2 / EC-18: auto-opens strictly visual desktop diagrams from playbackShowChordDiagrams (zero audio), cycles voicings, stays open on hide controls, stays independent from Acordes, and isolates session toggles from store', async () => {
    const user = userEvent.setup()
    mockDesktopMediaQuery(true)
    usePreferencesStore.setState({
      ...DEFAULT_PREFERENCES,
      playbackShowChordDiagrams: true,
      leftHandedChords: true,
    })
    getMock.mockResolvedValueOnce(SAMPLE_SHEET)

    const { container } = renderPlaybackPage()
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lamento Boliviano' }),
    ).toBeInTheDocument()

    const pane = document.querySelector(
      '[data-slot="playback-chords-pane"]',
    ) as HTMLElement
    const sidebar = document.querySelector(
      '[data-slot="playback-chords-sidebar"]',
    ) as HTMLElement
    const diagramsBtn = screen.getByRole('button', {
      name: CHORD_SHEET_COPY.playbackDiagramsToggleAriaLabel,
    })

    expect(pane).toHaveAttribute('data-state', 'open')
    expect(diagramsBtn).toHaveAttribute('aria-pressed', 'true')
    expect(diagramsBtn).toHaveAttribute('aria-controls', sidebar.id)
    expect(within(sidebar).getByText('Em')).toBeInTheDocument()
    expect(within(sidebar).getByText('Bm')).toBeInTheDocument()
    expect(within(sidebar).getByText('Am')).toBeInTheDocument()

    // Strictly visual — ZERO audio buttons inside the playback viewer
    expect(
      document.querySelectorAll('[data-slot="chord-audio-button"]'),
    ).toHaveLength(0)

    // Global leftHandedChords applies cleanly inside playback diagrams
    expect(
      sidebar.querySelector('[data-left-handed="true"]'),
    ).toBeInTheDocument()

    // Voicing cycling works inside playback diagrams panel
    const nextVoicingButtons = within(sidebar).queryAllByRole('button', {
      name: /Siguiente posición de/i,
    })
    if (nextVoicingButtons.length > 0) {
      await user.click(nextVoicingButtons[0])
    }

    // Hiding chords in lyrics leaves diagrams panel open (independent controls)
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.playbackChordsToggleAriaLabel,
      }),
    )
    expect(
      document.querySelectorAll('[data-slot="playback-chord-badge"]'),
    ).toHaveLength(0)
    expect(pane).toHaveAttribute('data-state', 'open')

    // Hiding controls keeps open desktop diagrams panel visible (EC-18)
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.playbackHideControlsLabel,
      }),
    )
    expect(
      document.querySelector('[data-slot="playback-top-bar"]'),
    ).toBeNull()
    expect(pane).toHaveAttribute('data-state', 'open')

    // Restore controls via Escape
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(
      document.querySelector('[data-slot="playback-top-bar"]'),
    ).toBeInTheDocument()

    // Closing diagrams in session never mutates persisted store preference
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.playbackDiagramsToggleAriaLabel,
      }),
    )
    expect(pane).toHaveAttribute('data-state', 'closed')
    expect(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.playbackDiagramsToggleAriaLabel,
      }),
    ).toHaveAttribute('aria-pressed', 'false')
    expect(
      document.querySelector('[data-slot="playback-live-status"]'),
    ).toHaveTextContent(CHORD_SHEET_COPY.playbackStatus.diagramsHidden)
    expect(usePreferencesStore.getState().playbackShowChordDiagrams).toBe(true)

    // Re-opening in session announces diagrams shown
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.playbackDiagramsToggleAriaLabel,
      }),
    )
    expect(pane).toHaveAttribute('data-state', 'open')
    expect(
      document.querySelector('[data-slot="playback-live-status"]'),
    ).toHaveTextContent(CHORD_SHEET_COPY.playbackStatus.diagramsShown)

    expect(await axe(container)).toHaveNoViolations()
  })

  it('v1.3.0 EC-19: keeps mobile Sheet closed on entry even when playbackShowChordDiagrams is true and guards Space/Escape while Sheet is open', async () => {
    const user = userEvent.setup()
    mockDesktopMediaQuery(false)
    usePreferencesStore.setState({
      ...DEFAULT_PREFERENCES,
      playbackShowChordDiagrams: true,
    })
    getMock.mockResolvedValueOnce(SAMPLE_SHEET)

    renderPlaybackPage()
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lamento Boliviano' }),
    ).toBeInTheDocument()

    const canvas = screen.getByRole('region', {
      name: CHORD_SHEET_COPY.playbackCanvasAriaLabel,
    })
    makeCanvasScrollable(canvas)

    // Mobile Sheet must NOT auto-open on entry
    expect(
      document.querySelector('[data-slot="playback-chords-drawer"]'),
    ).toBeNull()
    const diagramsBtn = screen.getByRole('button', {
      name: CHORD_SHEET_COPY.playbackDiagramsToggleAriaLabel,
    })
    expect(diagramsBtn).toHaveAttribute('aria-pressed', 'false')
    expect(diagramsBtn).not.toHaveAttribute('aria-controls')

    // Tap "Diagramas" -> opens mobile left Sheet with zero audio buttons
    await user.click(diagramsBtn)
    const drawer = document.querySelector(
      '[data-slot="playback-chords-drawer"]',
    ) as HTMLElement
    expect(drawer).toBeInTheDocument()
    expect(within(drawer).getByText('Em')).toBeInTheDocument()
    expect(
      drawer.querySelectorAll('[data-slot="chord-audio-button"]'),
    ).toHaveLength(0)

    // Audit full document.body while mobile Sheet portal is open
    expect(
      await axe(document.body, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()

    // Space does NOT trigger auto-scroll while mobile Sheet drawer is open
    // (Radix modal marks background aria-hidden, so inspect the control directly and after closing)
    fireEvent.keyDown(window, { key: ' ', code: 'Space' })
    expect(
      document.querySelector('[data-slot="playback-play-toggle"]'),
    ).toHaveTextContent(CHORD_SHEET_COPY.playbackPlayLabel)

    // Close Sheet via close button -> playback remained paused
    await user.click(within(drawer).getByRole('button', { name: /cerrar|close/i }))
    expect(
      document.querySelector('[data-slot="playback-chords-drawer"]'),
    ).toBeNull()
    expect(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.playbackPlayLabel }),
    ).toBeInTheDocument()
  })

  it('v1.3.0 FR-2: live transposition stepper updates canvas chords, key badge, visual diagrams, and ephemeral Detail handoff without mutating Settings', async () => {
    const user = userEvent.setup()
    mockDesktopMediaQuery(true)
    usePreferencesStore.setState({
      ...DEFAULT_PREFERENCES,
      playbackShowChordDiagrams: true,
    })
    getMock.mockResolvedValueOnce(SAMPLE_SHEET)

    renderPlaybackPage({
      fromSearch: '?q=lamento',
      returnTo: '/chord-sheets/cs-1',
      returnOrigin: 'detail',
      transposeSemitones: 2,
      viewInstrument: 'guitar',
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lamento Boliviano' }),
    ).toBeInTheDocument()

    const offsetBtn = document.querySelector(
      '[data-slot="playback-transpose-offset"]',
    ) as HTMLButtonElement
    const keyBadge = document.querySelector(
      '[data-slot="playback-key-badge"]',
    ) as HTMLElement
    const sidebar = document.querySelector(
      '[data-slot="playback-chords-sidebar"]',
    ) as HTMLElement

    // Starts with inherited +2 st (Em -> F#m)
    expect(offsetBtn).toHaveTextContent('+2 st')
    expect(offsetBtn).toBeEnabled()
    expect(keyBadge).toHaveTextContent('Em a F#m')
    expect(within(sidebar).getByText('F#m')).toBeInTheDocument()
    expect(
      within(sidebar).getByText('Vista transpuesta (+2 st)'),
    ).toBeInTheDocument()

    // Step UP (+1 -> +3 st: Em -> Gm) updates canvas, top-bar key, diagrams & Detail handoff
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    expect(offsetBtn).toHaveTextContent('+3 st')
    expect(keyBadge).toHaveTextContent('Em a Gm')
    expect(within(sidebar).getByText('Gm')).toBeInTheDocument()
    expect(
      document.querySelector('[data-slot="playback-live-status"]'),
    ).toHaveTextContent('Transpuesto a +3 semitonos')
    expect(peekPlaybackDetailReturnState('cs-1')).toEqual({
      sheetId: 'cs-1',
      transposeSemitones: 3,
      viewInstrument: 'guitar',
    })

    // Step DOWN (-1 -> +2 st)
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeDownLabel }),
    )
    expect(offsetBtn).toHaveTextContent('+2 st')
    expect(peekPlaybackDetailReturnState('cs-1')).toEqual({
      sheetId: 'cs-1',
      transposeSemitones: 2,
      viewInstrument: 'guitar',
    })

    // Click offset button to reset to 0 st -> clears Detail handoff cleanly & disables reset button
    await user.click(offsetBtn)
    expect(offsetBtn).toHaveTextContent('0 st')
    expect(offsetBtn).toBeDisabled()
    expect(keyBadge).toHaveTextContent('Em')
    expect(within(sidebar).getByText('Em')).toBeInTheDocument()
    expect(
      document.querySelector('[data-slot="playback-live-status"]'),
    ).toHaveTextContent('Transposición restablecida al tono original')
    expect(peekPlaybackDetailReturnState('cs-1')).toBeNull()
  })

  it('v1.4.2 FR-2 / AC-7 / EC-20: switches Guitar Capo 2 ([F], [F/A], [Fm9]) <-> Piano live with canonical # chords, silent Piano diagrams, mobile adaptation badge, symmetrical announcements, preserved transposition & mod-12 suppression, and passes jest-axe', async () => {
    const user = userEvent.setup()
    mockDesktopMediaQuery(true)
    usePreferencesStore.setState({
      ...DEFAULT_PREFERENCES,
      playbackShowChordDiagrams: true,
    })

    const GUITAR_CAPO2_SHEET: ChordSheet = {
      ...SAMPLE_SHEET,
      id: 'cs-capo2',
      name: 'Tema Capo 2',
      instrument: 'guitar',
      key: 'F',
      capo: 2,
      content: '[Verso]\n[F]   [F/A]   [Fm9]\nLetra con acorde F en capo 2',
    }
    getMock.mockResolvedValueOnce(GUITAR_CAPO2_SHEET)

    const { container } = renderPlaybackPage(
      {
        returnTo: '/chord-sheets/cs-capo2',
        returnOrigin: 'detail',
        transposeSemitones: 0,
        viewInstrument: 'guitar',
      },
      '/chord-sheets/cs-capo2/play',
    )

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Tema Capo 2' }),
    ).toBeInTheDocument()

    // Uniform accessible names in size="stage" without "Original" inline text (`WCAG 4.1.2`)
    const switcher = screen.getByRole('group', {
      name: CHORD_SHEET_COPY.viewInstrumentGroupLabel,
    })
    const guitarBtn = within(switcher).getByRole('button', {
      name: 'Guitarra',
    })
    const pianoBtn = within(switcher).getByRole('button', { name: 'Piano' })
    expect(guitarBtn).toHaveAttribute('aria-pressed', 'true')
    expect(guitarBtn).toHaveAttribute('data-original', 'true')
    expect(pianoBtn).toHaveAttribute('aria-pressed', 'false')
    expect(within(switcher).queryByText('Original')).not.toBeInTheDocument()

    // Initially Guitar with Capo 2: [F], [F/A], [Fm9] and hidden mobile context badges
    const canvas = screen.getByRole('region', {
      name: CHORD_SHEET_COPY.playbackCanvasAriaLabel,
    })
    const sidebar = document.querySelector(
      '[data-slot="playback-chords-sidebar"]',
    ) as HTMLElement
    expect(
      Array.from(
        canvas.querySelectorAll('[data-slot="playback-chord-badge"]'),
      ).map((el) => el.textContent),
    ).toEqual(['F', 'F/A', 'Fm9'])
    expect(
      document.querySelector('[data-slot="playback-context-badges"]'),
    ).toHaveAttribute('data-mobile-visible', 'false')
    expect(
      document.querySelector('[data-slot="playback-capo-badge"]'),
    ).toHaveTextContent('Capo 2')
    expect(
      sidebar.querySelectorAll('[data-slot="guitar-chord-diagram"]').length,
    ).toBe(2)

    // Switch live to Piano -> [F] -> [G], [F/A] -> [G/B], exotic [Fm9] -> [Gm9] ("Diagrama no disponible")
    await user.click(pianoBtn)

    expect(pianoBtn).toHaveAttribute('aria-pressed', 'true')
    expect(guitarBtn).toHaveAttribute('aria-pressed', 'false')
    expect(
      Array.from(
        canvas.querySelectorAll('[data-slot="playback-chord-badge"]'),
      ).map((el) => el.textContent),
    ).toEqual(['G', 'G/B', 'Gm9'])
    expect(
      document.querySelector('[data-slot="playback-context-badges"]'),
    ).toHaveAttribute('data-mobile-visible', 'true')
    expect(
      document.querySelector('[data-slot="playback-key-badge"]'),
    ).toHaveTextContent('F a G')
    expect(
      document.querySelector('[data-slot="playback-adapted-badge"]'),
    ).toHaveTextContent('Adaptado (capo 2)')
    expect(
      document.querySelector('[data-slot="playback-capo-badge"]'),
    ).toBeNull()
    expect(
      within(sidebar).getByText('Adaptado al tono real (capo 2)'),
    ).toBeInTheDocument()
    expect(
      sidebar.querySelectorAll('[data-slot="piano-chord-diagram"]').length,
    ).toBe(2)
    expect(within(sidebar).getByText('Gm9')).toBeInTheDocument()
    expect(
      within(sidebar).getByText(CHORD_SHEET_COPY.diagramUnavailable),
    ).toBeInTheDocument()
    expect(
      document.querySelectorAll('[data-slot="chord-audio-button"]'),
    ).toHaveLength(0)
    expect(
      document.querySelector('[data-slot="playback-live-status"]'),
    ).toHaveTextContent(
      'Mostrando acordes para Piano. Acordes adaptados al tono real (capo 2)',
    )
    expect(peekPlaybackDetailReturnState('cs-capo2')).toEqual({
      sheetId: 'cs-capo2',
      transposeSemitones: 0,
      viewInstrument: 'piano',
    })

    // Step manual transposition +1 st -> preserves +1 st (+3 total: [F] -> [G#])
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    expect(
      Array.from(
        canvas.querySelectorAll('[data-slot="playback-chord-badge"]'),
      ).map((el) => el.textContent),
    ).toEqual(['G#', 'G#/C', 'G#m9'])
    expect(
      within(sidebar).getByText('Adaptado al tono real (capo 2) · +1 st'),
    ).toBeInTheDocument()

    // Switch back to Guitarra -> preserves +1 st ([F#]), restores Capo 2, symmetrical announcement!
    await user.click(guitarBtn)
    expect(
      Array.from(
        canvas.querySelectorAll('[data-slot="playback-chord-badge"]'),
      ).map((el) => el.textContent),
    ).toEqual(['F#', 'F#/A#', 'F#m9'])
    expect(
      document.querySelector('[data-slot="playback-capo-badge"]'),
    ).toHaveTextContent('Capo 2')
    expect(
      document.querySelector('[data-slot="playback-live-status"]'),
    ).toHaveTextContent(
      'Mostrando acordes para Guitarra. Posiciones relativas al capo 2',
    )

    // Switch back to Piano, then step down 3 times (+1 -> -2 st = net 0 mod 12) -> suppresses redundant F -> F arrow
    await user.click(pianoBtn)
    const downBtn = screen.getByRole('button', {
      name: CHORD_SHEET_COPY.transposeDownLabel,
    })
    await user.click(downBtn)
    await user.click(downBtn)
    await user.click(downBtn)
    expect(
      document.querySelector('[data-slot="playback-transpose-offset"]'),
    ).toHaveTextContent('-2 st')
    expect(
      document.querySelector('[data-slot="playback-key-badge"]'),
    ).toHaveTextContent(/^F$/)
    expect(
      document.querySelector('[data-slot="playback-adapted-badge"]'),
    ).toHaveTextContent('Adaptado (capo 2)')

    // Reset transpose to 0 st -> stays in Piano & keeps Detail handoff with viewInstrument: 'piano'
    await user.click(
      document.querySelector(
        '[data-slot="playback-transpose-offset"]',
      ) as HTMLButtonElement,
    )
    expect(peekPlaybackDetailReturnState('cs-capo2')).toEqual({
      sheetId: 'cs-capo2',
      transposeSemitones: 0,
      viewInstrument: 'piano',
    })

    // Return to Guitarra at 0 st -> clears Detail handoff cleanly
    await user.click(guitarBtn)
    expect(peekPlaybackDetailReturnState('cs-capo2')).toBeNull()

    expect(await axe(container)).toHaveNoViolations()
  })

  it('v1.4.2 EC-20: handles canonical # Capo 1, near-50,000-char parity, Capo 0 & 12 non-adaptation, Piano -> Guitarra (leftHandedChords + voicing isolation), List isolation, and hiddenChordsOnlySheet', async () => {
    const user = userEvent.setup()
    mockDesktopMediaQuery(true)
    usePreferencesStore.setState({
      ...DEFAULT_PREFERENCES,
      playbackShowChordDiagrams: true,
      leftHandedChords: true,
    })

    // 1. Near-50,000-char Guitar Capo 1 sheet: [F] -> [F#] & [A] -> [A#] stay in sync in BOTH canvas and diagrams
    const near50kContent = `[F] [A] ${'a'.repeat(49_985)}`
    const NEAR_50K_SHEET: ChordSheet = {
      ...SAMPLE_SHEET,
      id: 'cs-50k',
      name: 'Hoja 50k Capo 1',
      instrument: 'guitar',
      key: 'F',
      capo: 1,
      content: near50kContent,
    }
    getMock.mockResolvedValueOnce(NEAR_50K_SHEET)
    const first = renderPlaybackPage(
      {
        returnTo: '/chord-sheets',
        returnOrigin: 'list',
      },
      '/chord-sheets/cs-50k/play',
    )
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Hoja 50k Capo 1' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Piano' }))
    const sidebar50k = document.querySelector(
      '[data-slot="playback-chords-sidebar"]',
    ) as HTMLElement
    expect(
      within(sidebar50k).getByRole('heading', { level: 3, name: 'F#' }),
    ).toBeInTheDocument()
    expect(
      within(sidebar50k).getByRole('heading', { level: 3, name: 'A#' }),
    ).toBeInTheDocument()
    // List entry never populates Detail handoff or mutates Settings store
    expect(peekPlaybackDetailReturnState('cs-50k')).toBeNull()
    expect(usePreferencesStore.getState().playbackShowChordDiagrams).toBe(true)
    first.unmount()

    // 2. Guitar Capo 12 (exact octave) -> Piano has no shift & no false Adaptado badge; returning to Guitar announces Capo 12
    const CAPO12_SHEET: ChordSheet = {
      ...SAMPLE_SHEET,
      id: 'cs-capo12',
      name: 'Tema Capo 12',
      instrument: 'guitar',
      key: 'F',
      capo: 12,
      content: '[F]  [G]',
    }
    getMock.mockResolvedValueOnce(CAPO12_SHEET)
    const second = renderPlaybackPage(undefined, '/chord-sheets/cs-capo12/play')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Tema Capo 12' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Piano' }))
    expect(
      document.querySelector('[data-slot="playback-adapted-badge"]'),
    ).toBeNull()
    expect(
      document.querySelector('[data-slot="playback-live-status"]'),
    ).toHaveTextContent('Mostrando acordes para Piano')
    await user.click(screen.getByRole('button', { name: 'Guitarra' }))
    expect(
      document.querySelector('[data-slot="playback-live-status"]'),
    ).toHaveTextContent(
      'Mostrando acordes para Guitarra. Posiciones relativas al capo 12',
    )
    second.unmount()

    // 3. Piano original -> Guitarra: honors leftHandedChords only on Guitar, preserves voicings per instrument, works when hiddenChordsOnlySheet === true
    const PIANO_INSTRUMENTAL: ChordSheet = {
      ...INSTRUMENTAL_SHEET,
      id: 'cs-piano-inst',
      name: 'Piano Instrumental',
      instrument: 'piano',
      capo: 0,
      content: '[Am]   [G]',
    }
    getMock.mockResolvedValueOnce(PIANO_INSTRUMENTAL)
    renderPlaybackPage(undefined, '/chord-sheets/cs-piano-inst/play')
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Piano Instrumental',
      }),
    ).toBeInTheDocument()

    const sidebarPiano = document.querySelector(
      '[data-slot="playback-chords-sidebar"]',
    ) as HTMLElement
    // Piano diagrams are never mirrored
    expect(
      sidebarPiano.querySelector('[data-left-handed="true"]'),
    ).toBeNull()
    // Cycle Piano voicing on Am (1/3 -> 2/3)
    await user.click(
      within(sidebarPiano).getByRole('button', {
        name: 'Siguiente posición de Am',
      }),
    )
    expect(within(sidebarPiano).getByText('2/3')).toBeInTheDocument()

    // Hide inline chords -> hiddenChordsOnlySheet notice shown & transport disabled, yet instrument switcher stays enabled
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.playbackChordsToggleAriaLabel,
      }),
    )
    expect(
      document.querySelector('[data-slot="playback-chords-hidden-notice"]'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.playbackPlayLabel }),
    ).toBeDisabled()

    const guitarButton = screen.getByRole('button', { name: 'Guitarra' })
    expect(guitarButton).toBeEnabled()
    await user.click(guitarButton)
    expect(
      sidebarPiano.querySelector('[data-left-handed="true"]'),
    ).toBeInTheDocument()
    expect(
      document.querySelector('[data-slot="playback-chords-hidden-notice"]'),
    ).toBeInTheDocument()
    expect(
      document.querySelector('[data-slot="playback-live-status"]'),
    ).toHaveTextContent('Mostrando acordes para Guitarra')

    // Returning to Piano restores saved Piano voicing 2/3 independently
    await user.click(screen.getByRole('button', { name: 'Piano' }))
    expect(within(sidebarPiano).getByText('2/3')).toBeInTheDocument()
    expect(
      document.querySelectorAll('[data-slot="chord-audio-button"]'),
    ).toHaveLength(0)
  })

  it('v1.4.2 EC-7 / EC-10 / EC-15 / EC-20: gates 0-chord tampered state across refetches, applies boundary-safe rAF-debounced deltaHeight scrollTop compensation, re-measures topBar on restore, and prunes orphaned handoff on browser navigation', async () => {
    const user = userEvent.setup()

    // 1. 0-chord sheet with tampered viewInstrument='piano' -> disabled Guitar active, handoff null, and later refetch adding chords does NOT flip to Piano
    getMock
      .mockResolvedValueOnce(NO_CHORDS_SHEET)
      .mockResolvedValueOnce({
        ...NO_CHORDS_SHEET,
        content: '[Verso]\n[Am]   [G]\nAhora sí tiene acordes',
      })

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const router = createMemoryRouter(
      [
        {
          path: '/chord-sheets/:chordSheetId/play',
          element: <ChordSheetPlaybackPage />,
        },
      ],
      {
        initialEntries: [
          {
            pathname: '/chord-sheets/cs-lyrics/play',
            state: {
              returnTo: '/chord-sheets/cs-lyrics',
              returnOrigin: 'detail',
              viewInstrument: 'piano',
              transposeSemitones: 2,
            } satisfies ChordSheetPlaybackNavState,
          },
        ],
      },
    )

    const zeroChordRender = render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Solo Letra' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guitarra' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Guitarra' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Piano' })).toBeDisabled()
    expect(peekPlaybackDetailReturnState('cs-lyrics')).toBeNull()

    // Background refetch adds chords -> stays on Guitarra (tampered override was never stored)
    await act(async () => {
      await client.invalidateQueries()
    })
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Guitarra' })).toBeEnabled()
    })
    expect(screen.getByRole('button', { name: 'Guitarra' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Piano' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    zeroChordRender.unmount()

    // 2. Boundary-safe rAF-debounced deltaHeight scrollTop compensation + rotation-safe restore + browser-synced handoff pruning
    const rafQueue: FrameRequestCallback[] = []
    let nextRafId = 1
    const rafById = new Map<number, FrameRequestCallback>()
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      const id = nextRafId++
      rafById.set(id, cb)
      rafQueue.push(cb)
      return id
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      rafById.delete(id)
    })
    const flushAllRafs = () => {
      const entries = Array.from(rafById.entries())
      rafById.clear()
      for (const [, cb] of entries) {
        cb(performance.now())
      }
    }

    const originalBrowserPath = window.location.pathname
    window.history.replaceState({}, '', '/chord-sheets/cs-1/play')
    try {
      getMock.mockResolvedValueOnce(SAMPLE_SHEET)
      const second = renderPlaybackPage({
        returnTo: '/chord-sheets/cs-1',
        returnOrigin: 'detail',
        viewInstrument: 'guitar',
        transposeSemitones: 0,
      })

      expect(
        await screen.findByRole('heading', {
          level: 1,
          name: 'Lamento Boliviano',
        }),
      ).toBeInTheDocument()

      const canvas = screen.getByRole('region', {
        name: CHORD_SHEET_COPY.playbackCanvasAriaLabel,
      })
      makeCanvasScrollable(canvas)

      let mockedTopBarHeight = 52
      const topBar = document.querySelector(
        '[data-slot="playback-top-bar"]',
      ) as HTMLElement
      vi.spyOn(topBar, 'getBoundingClientRect').mockImplementation(
        () =>
          ({
            height: mockedTopBarHeight,
            width: 320,
            top: 0,
            left: 0,
            right: 320,
            bottom: mockedTopBarHeight,
            x: 0,
            y: 0,
            toJSON: () => ({}),
          }) as DOMRect,
      )

      // 2a. At top (scrollTop === 0): switching to Piano (header 52 -> 84) must NOT push scrollTop away from 0
      canvas.scrollTop = 0
      mockedTopBarHeight = 52
      await user.click(screen.getByRole('button', { name: 'Piano' }))
      mockedTopBarHeight = 84
      act(() => flushAllRafs())
      expect(canvas.scrollTop).toBe(0)

      // 2b. Mid-song (scrollTop === 200): switching Piano (84) -> Guitarra (52) adjusts scrollTop by -32 (200 -> 168)
      canvas.scrollTop = 200
      fireEvent.scroll(canvas)
      await user.click(screen.getByRole('button', { name: 'Guitarra' }))
      mockedTopBarHeight = 52
      act(() => flushAllRafs())
      expect(canvas.scrollTop).toBe(168)

      // 2c. Rapid toggle Guitarra (52) -> Piano (84) -> Guitarra (52) before rAF cancels first rAF -> net delta 0
      await user.click(screen.getByRole('button', { name: 'Piano' }))
      mockedTopBarHeight = 84
      await user.click(screen.getByRole('button', { name: 'Guitarra' }))
      mockedTopBarHeight = 52
      act(() => flushAllRafs())
      expect(canvas.scrollTop).toBe(168)

      // 2d. At bottom (scrollTop === maxScrollTop = 1000): switching Guitarra (52) -> Piano (84) -> Guitarra (52) does not double-shift away from end
      canvas.scrollTop = 1000
      fireEvent.scroll(canvas)
      await user.click(screen.getByRole('button', { name: 'Piano' }))
      mockedTopBarHeight = 84
      act(() => flushAllRafs())
      expect(canvas.scrollTop).toBe(1000)

      // 2e. Rotation-safe restore: hide controls at 84px, restore when newly mounted header measures 52px
      canvas.scrollTop = 300
      fireEvent.scroll(canvas)
      await user.click(
        screen.getByRole('button', {
          name: CHORD_SHEET_COPY.playbackHideControlsLabel,
        }),
      )
      expect(canvas.scrollTop).toBe(216) // 300 - 84

      // Mock HTMLElement.prototype.getBoundingClientRect for the newly mounted PlaybackTopBar at 52px
      const protoRectSpy = vi
        .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
        .mockImplementation(function (this: HTMLElement) {
          if (this.dataset?.slot === 'playback-top-bar') {
            return {
              height: 52,
              width: 720,
              top: 0,
              left: 0,
              right: 720,
              bottom: 52,
              x: 0,
              y: 0,
              toJSON: () => ({}),
            } as DOMRect
          }
          return {
            height: 0,
            width: 0,
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            x: 0,
            y: 0,
            toJSON: () => ({}),
          } as DOMRect
        })
      await user.click(
        screen.getByRole('button', {
          name: CHORD_SHEET_COPY.playbackShowControlsLabel,
        }),
      )
      expect(canvas.scrollTop).toBe(268) // 216 + 52 (newly measured height, NOT stale 84!)
      protoRectSpy.mockRestore()

      // 2f. Browser-synced unmount pruning: leaving /play for /settings clears playbackDetailHandoff
      expect(peekPlaybackDetailReturnState('cs-1')).toEqual({
        sheetId: 'cs-1',
        transposeSemitones: 0,
        viewInstrument: 'piano',
      })
      window.history.replaceState({}, '', '/settings')
      second.unmount()
      expect(peekPlaybackDetailReturnState('cs-1')).toBeNull()
    } finally {
      window.history.replaceState({}, '', originalBrowserPath)
    }
  })

  it('handles Shift+Space exclusion, EC-10 Fullscreen Escape yield, short-song Play announcement, boundary-safe hide/show controls, tampered 0-chord transposeSemitones, and remote 404 teardown', async () => {
    const user = userEvent.setup()
    mockDesktopMediaQuery(true)

    // 1. Short 0-chord sheet with tampered location.state.transposeSemitones -> locked to 0 st & announces short-song message on Play
    const zeroChordSheet: ChordSheet = {
      ...SAMPLE_SHEET,
      id: 'cs-short',
      name: 'Solo Letra Corta',
      content: '[Verso]\nUna sola línea corta',
    }
    getMock.mockResolvedValueOnce(zeroChordSheet)

    const { unmount } = renderPlaybackPage(
      {
        fromSearch: '?instrument=guitar',
        returnTo: '/chord-sheets/cs-short',
        returnOrigin: 'detail',
        transposeSemitones: 5,
        viewInstrument: 'piano',
      },
      '/chord-sheets/cs-short/play',
    )

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Solo Letra Corta' }),
    ).toBeInTheDocument()
    expect(
      document.querySelector('[data-slot="playback-transpose-offset"]'),
    ).toHaveTextContent('0 st')

    // Shift+Space is ignored by playback shortcut
    fireEvent.keyDown(window, { key: ' ', code: 'Space', shiftKey: true })
    expect(
      document.querySelector('[data-slot="playback-live-status"]'),
    ).not.toHaveTextContent('Desplazamiento automático iniciado')

    // Pressing Iniciar on a non-scrollable short song announces polite feedback instead of spinning
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.playbackPlayLabel }),
    )
    expect(
      document.querySelector('[data-slot="playback-live-status"]'),
    ).toHaveTextContent('La hoja ya cabe completa en pantalla.')

    // Hide/show controls at scrollTop === 0 keeps scrollTop === 0 & Escape yields when fullscreenElement is set (EC-10)
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.playbackHideControlsLabel,
      }),
    )
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      value: document.documentElement,
    })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.playbackShowControlsLabel,
      }),
    ).toBeInTheDocument()

    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      value: null,
    })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.playbackHideControlsLabel,
      }),
    ).toBeInTheDocument()

    expect(
      await axe(document.body, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
    unmount()

    // 2. Remote 404 transitions to ChordSheetNotFound linking back to /chord-sheets (+ preserved fromSearch), not deleted Detail
    getMock.mockRejectedValueOnce({ status: 404, message: 'Gone' })
    const deletedInitial = renderPlaybackPage(
      {
        fromSearch: '?q=lamento',
        returnTo: '/chord-sheets/cs-deleted',
        returnOrigin: 'detail',
      },
      '/chord-sheets/cs-deleted/play',
    )
    expect(
      await screen.findByText(
        'No encontramos esta hoja de acordes o no tienes permiso para verla.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Volver a hojas de acordes' }),
    ).toHaveAttribute('href', '/chord-sheets?q=lamento')
    deletedInitial.unmount()

    // 3. Remote 404 refetch after initial load clears active playbackDetailHandoff cleanly
    getMock
      .mockResolvedValueOnce(SAMPLE_SHEET)
      .mockRejectedValueOnce({ status: 404, message: 'Deleted remotely' })

    const refetchClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const refetchRouter = createMemoryRouter(
      [
        {
          path: '/chord-sheets/:chordSheetId/play',
          element: <ChordSheetPlaybackPage />,
        },
      ],
      {
        initialEntries: [
          {
            pathname: '/chord-sheets/cs-1/play',
            state: {
              fromSearch: '?q=lamento',
              returnTo: '/chord-sheets/cs-1',
              returnOrigin: 'detail',
              transposeSemitones: 2,
              viewInstrument: 'piano',
            } satisfies ChordSheetPlaybackNavState,
          },
        ],
      },
    )
    render(
      <QueryClientProvider client={refetchClient}>
        <RouterProvider router={refetchRouter} />
      </QueryClientProvider>,
    )
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lamento Boliviano' }),
    ).toBeInTheDocument()
    expect(peekPlaybackDetailReturnState('cs-1')).toEqual({
      sheetId: 'cs-1',
      transposeSemitones: 2,
      viewInstrument: 'piano',
    })

    await act(async () => {
      await refetchClient.invalidateQueries()
    })
    expect(
      await screen.findByText(
        'No encontramos esta hoja de acordes o no tienes permiso para verla.',
      ),
    ).toBeInTheDocument()
    expect(peekPlaybackDetailReturnState('cs-1')).toBeNull()
  })
})
