import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { getChordSheetByIdMock } = vi.hoisted(() => ({
  getChordSheetByIdMock: vi.fn(),
}))

vi.mock('@/features/chord-sheets/apis/services/chordSheet.service', () => ({
  getChordSheetById: getChordSheetByIdMock,
  deleteChordSheet: vi.fn(),
}))

import { ChordDiagramModal } from '@/features/chord-sheets/components/chords/ChordDiagramModal'
import { ChordPreviewHoverCard } from '@/features/chord-sheets/components/chords/ChordPreviewHoverCard'
import { UsedChordsPanel } from '@/features/chord-sheets/components/chords/UsedChordsPanel'
import { ChordLibraryPanel } from '@/features/chord-sheets/components/editor/ChordLibraryPanel'
import { ChordSheetForm } from '@/features/chord-sheets/components/editor/ChordSheetForm'
import type { ChordSheet } from '@/features/chord-sheets/interfaces/chordSheet.interface'
import { ChordSheetDetailPage } from '@/features/chord-sheets/pages/ChordSheetDetailPage'
import { extractUsedChords } from '@/features/chord-sheets/utils/extractUsedChords'
import {
  DEFAULT_PREFERENCES,
  usePreferencesStore,
} from '@/shared/stores/preferences.store'
import { useSessionStore } from '@/shared/stores/session.store'
import * as chordAudio from '@/shared/utils/chordAudio'

const DETAIL_SHEET: ChordSheet = {
  id: 'cs-audio-1',
  type: 'chord-sheet',
  authorId: 'u-audio-1',
  name: 'Audio Test Song',
  instrument: 'guitar',
  key: 'G',
  tempo: 110,
  capo: 2,
  content: '[G]Hola [Am]mundo',
  createdAt: new Date(2026, 10, 30, 10, 0),
  updatedAt: new Date(2026, 10, 30, 15, 30),
}

function mockDesktopViewport() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches:
        query === '(min-width: 1024px)' || query === '(min-width: 1280px)',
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

describe('chord-sheets Web Audio adoption (Spec 009 FR-8 / AC-8 / EC-7 / EC-8)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    chordAudio.resetChordAudioForTests()
    usePreferencesStore.setState({ ...DEFAULT_PREFERENCES })
    useSessionStore.setState({
      isAuthenticated: true,
      loading: false,
      profile: {
        id: 'u-audio-1',
        displayName: 'Emmanuel Toledo',
        email: 'emmanuel@example.com',
        photoURL: null,
      },
      signingOut: false,
      logoutRequestId: 0,
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    chordAudio.resetChordAudioForTests()
  })

  it('plays capo-shifted Guitar chords in UsedChordsPanel and omits audio button on unavailable chords ([C13b9])', async () => {
    const user = userEvent.setup()
    const playSpy = vi
      .spyOn(chordAudio, 'playChordVoicing')
      .mockResolvedValue(true)

    const usedChords = extractUsedChords('[Am] Hola [C13b9] mundo', 'guitar')
    render(
      <UsedChordsPanel
        usedChords={usedChords}
        instrument="guitar"
        capo={7}
        voicingBySymbol={{}}
        onVoicingChange={vi.fn()}
      />,
    )

    const amButton = screen.getByRole('button', { name: /Escuchar acorde Am/ })
    await user.click(amButton)
    expect(playSpy).toHaveBeenCalledWith(
      'used:guitar:Am:0:7',
      expect.objectContaining({ instrument: 'guitar', symbol: 'Am' }),
      0,
      { capo: 7 },
    )

    // Unavailable chord C13b9 has no audio trigger
    expect(
      screen.queryByRole('button', { name: /Escuchar acorde C13b9/ }),
    ).not.toBeInTheDocument()
  })

  it('keeps audio playable in ChordLibraryPanel when disabled=true (Lectura mode) while keeping Insertar disabled', async () => {
    const user = userEvent.setup()
    const playSpy = vi
      .spyOn(chordAudio, 'playChordVoicing')
      .mockResolvedValue(true)

    render(
      <ChordLibraryPanel
        instrument="piano"
        capo={5}
        voicingBySymbol={{}}
        onVoicingChange={vi.fn()}
        onInsertChord={vi.fn()}
        disabled
      />,
    )

    const cPlayBtn = screen.getByRole('button', {
      name: /^Escuchar acorde C \(/,
    })
    expect(cPlayBtn).not.toBeDisabled()
    await user.click(cPlayBtn)
    expect(playSpy).toHaveBeenCalledWith(
      'editor-lib:piano:C:0:0',
      expect.objectContaining({ instrument: 'piano', symbol: 'C' }),
      0,
      { capo: 0 },
    )

    expect(
      screen.getByRole('button', { name: 'Insertar acorde C' }),
    ).toBeDisabled()
  })

  it('plays capo-aware audio in ChordDiagramModal and stops audio on modal close', async () => {
    const user = userEvent.setup()
    const playSpy = vi
      .spyOn(chordAudio, 'playChordVoicing')
      .mockResolvedValue(true)
    const stopSpy = vi.spyOn(chordAudio, 'stopChordAudio')
    const onClose = vi.fn()

    const { rerender } = render(
      <ChordDiagramModal
        chord={{
          symbol: 'G',
          originalSymbol: 'G',
          anchorRect: new DOMRect(),
          triggerElement: document.createElement('button'),
        }}
        instrument="guitar"
        capo={2}
        voicingBySymbol={{}}
        onVoicingChange={vi.fn()}
        onClose={onClose}
      />,
    )

    const dialog = screen.getByRole('dialog')
    await user.click(
      within(dialog).getByRole('button', { name: /Escuchar acorde G/ }),
    )
    expect(playSpy).toHaveBeenCalledWith(
      'sheet-modal:guitar:G:0:2',
      expect.objectContaining({ instrument: 'guitar', symbol: 'G' }),
      0,
      { capo: 2 },
    )

    await user.click(within(dialog).getByRole('button', { name: 'Cerrar' }))
    expect(stopSpy).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalledTimes(1)

    // Controlled unmount also stops audio cleanly
    stopSpy.mockClear()
    rerender(
      <ChordDiagramModal
        chord={null}
        instrument="guitar"
        capo={2}
        voicingBySymbol={{}}
        onVoicingChange={vi.fn()}
        onClose={onClose}
      />,
    )
    expect(stopSpy).toHaveBeenCalled()
  })

  it('keeps ChordPreviewHoverCard strictly hover-only without any audio button (FR-8)', () => {
    const { container } = render(
      <ChordPreviewHoverCard
        hoveredChord={{
          symbol: 'Am',
          originalSymbol: 'Am',
          anchorRect: new DOMRect(100, 100, 40, 20),
          triggerElement: document.createElement('button'),
        }}
        instrument="guitar"
        capo={0}
        voicingBySymbol={{}}
      />,
    )

    expect(
      container.querySelector('[data-slot="chord-preview-hover-card"]'),
    ).toBeInTheDocument()
    expect(
      container.querySelector('[data-slot="chord-audio-button"]'),
    ).toBeNull()
    expect(
      screen.queryByRole('button', { name: /Escuchar/i }),
    ).not.toBeInTheDocument()
  })

  it('stops audio on Transpose (+/-/Restablecer), viewing instrument switch, and unmount in ChordSheetDetailPage (FR-8 / EC-7)', async () => {
    mockDesktopViewport()
    getChordSheetByIdMock.mockResolvedValue(DETAIL_SHEET)
    const user = userEvent.setup()
    const stopSpy = vi.spyOn(chordAudio, 'stopChordAudio')

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const router = createMemoryRouter(
      [
        {
          path: '/chord-sheets/:chordSheetId',
          element: <ChordSheetDetailPage />,
        },
      ],
      { initialEntries: ['/chord-sheets/cs-audio-1'] },
    )

    const { unmount } = render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )

    await screen.findByRole('heading', { level: 1, name: 'Audio Test Song' })
    stopSpy.mockClear()

    // Transpose +1 semitone stops audio
    await user.click(screen.getByRole('button', { name: 'Subir un semitono' }))
    expect(stopSpy).toHaveBeenCalledTimes(1)

    // Transpose -1 semitone stops audio
    await user.click(screen.getByRole('button', { name: 'Bajar un semitono' }))
    expect(stopSpy).toHaveBeenCalledTimes(2)

    // Step up then Restablecer stops audio
    await user.click(screen.getByRole('button', { name: 'Subir un semitono' }))
    stopSpy.mockClear()
    await user.click(screen.getByRole('button', { name: 'Restablecer' }))
    expect(stopSpy).toHaveBeenCalledTimes(1)

    // Switch viewing instrument to Piano stops audio
    stopSpy.mockClear()
    await user.click(screen.getByRole('button', { name: 'Piano' }))
    expect(stopSpy).toHaveBeenCalledTimes(1)

    // Unmounting Detail page stops audio via ref-callback cleanup
    stopSpy.mockClear()
    unmount()
    expect(stopSpy).toHaveBeenCalledTimes(1)
  })

  it('stops audio on Capotraste change, instrument change, and unmount in ChordSheetForm (FR-8 / EC-7)', async () => {
    mockDesktopViewport()
    const user = userEvent.setup()
    const stopSpy = vi.spyOn(chordAudio, 'stopChordAudio')

    const router = createMemoryRouter(
      [
        {
          path: '/form',
          element: (
            <ChordSheetForm
              mode="create"
              cancelTo="/chord-sheets"
              isSubmitting={false}
              onSubmit={vi.fn()}
            />
          ),
        },
      ],
      { initialEntries: ['/form'] },
    )

    const { unmount } = render(<RouterProvider router={router} />)
    stopSpy.mockClear()

    // Change Capotraste (Sin capo -> Traste 2) stops audio
    await user.click(screen.getByRole('combobox', { name: 'Capotraste' }))
    await user.click(screen.getByRole('option', { name: 'Traste 2' }))
    expect(stopSpy).toHaveBeenCalledTimes(1)

    // Switch instrument Guitarra -> Piano (with empty content, applies directly) stops audio
    stopSpy.mockClear()
    await user.click(
      screen.getByRole('combobox', { name: 'Instrumento original' }),
    )
    await user.click(screen.getByRole('option', { name: 'Piano' }))
    expect(stopSpy).toHaveBeenCalledTimes(1)

    // Unmounting ChordSheetForm stops audio via ref-callback cleanup
    stopSpy.mockClear()
    unmount()
    expect(stopSpy).toHaveBeenCalledTimes(1)
  })
})
