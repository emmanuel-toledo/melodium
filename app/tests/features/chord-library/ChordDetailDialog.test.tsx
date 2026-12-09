import { useState } from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ChordDetailDialog } from '@/features/chord-library/components/ChordDetailDialog'
import {
  DEFAULT_PREFERENCES,
  usePreferencesStore,
} from '@/shared/stores/preferences.store'
import type { InstrumentId } from '@/shared/types/music.type'
import * as chordAudio from '@/shared/utils/chordAudio'

describe('ChordDetailDialog, ChordTheoryStrip & ChordInstrumentComparison (Spec 009 FR-6..FR-8)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    chordAudio.resetChordAudioForTests()
    usePreferencesStore.setState({ ...DEFAULT_PREFERENCES })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    chordAudio.resetChordAudioForTests()
  })

  it('displays accurate add9 intervals (1, 3, 5, 9), all voicings with strictly sibling buttons, synchronized playback, Comparar hiding header audio, and passes jest-axe', async () => {
    const user = userEvent.setup()
    const onVoicingChange = vi.fn()
    const onPlayVoicing = vi.fn()
    const onToggleLeftHanded = vi.fn()
    const onClose = vi.fn()

    const { container, rerender } = render(
      <main id="main-content" tabIndex={-1}>
        <ChordDetailDialog
          inspectedChordParam="Cadd9"
          pageInstrument="guitar"
          openedInSession
          voicingByKey={{ 'guitar:Cadd9': 1 }}
          playingId="modal:guitar:Cadd9:1:strum"
          onVoicingChange={onVoicingChange}
          onPlayVoicing={onPlayVoicing}
          onToggleLeftHanded={onToggleLeftHanded}
          onClose={onClose}
        />
      </main>,
    )

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Cadd9')).toBeInTheDocument()
    expect(
      within(dialog).getByText('Do con novena añadida'),
    ).toBeInTheDocument()

    // Music theory strip shows accurate 1, 3, 5, 9 intervals and Root role cue
    const theoryStrip = dialog.querySelector(
      '[data-slot="chord-theory-strip"]',
    ) as HTMLElement
    expect(within(theoryStrip).getByText('Raíz')).toBeInTheDocument()
    expect(within(theoryStrip).getByText('9')).toBeInTheDocument()

    // Zero nested buttons inside voicing tiles (EC-10)
    const buttons = dialog.querySelectorAll('button')
    for (const button of buttons) {
      expect(button.querySelector('button')).toBeNull()
    }

    // Header audio button is synced with active tile (index 1, strum) -> shows Detener
    const headerAudio = dialog.querySelector(
      '[data-slot="chord-detail-header-audio"]',
    ) as HTMLElement
    expect(
      within(headerAudio).getByRole('button', { name: 'Detener' }),
    ).toHaveAttribute('aria-pressed', 'true')

    // Active tile 1 shows Activa; clicking Arpegio on tile 0 marks tile 0 active and triggers arpeggio
    const tiles = dialog.querySelectorAll(
      '[data-slot="chord-detail-voicing-tile"]',
    )
    expect(tiles[1]).toHaveAttribute('data-active', 'true')
    await user.click(
      within(tiles[0] as HTMLElement).getByRole('button', {
        name: /Escuchar arpegio de Cadd9/,
      }),
    )
    expect(onVoicingChange).toHaveBeenCalledWith('guitar', 'Cadd9', 0)
    expect(onPlayVoicing).toHaveBeenCalledWith(
      'modal:guitar:Cadd9:0:arpeggio',
      expect.objectContaining({ instrument: 'guitar', symbol: 'Cadd9' }),
      0,
      'arpeggio',
    )

    // Contextual Modo zurdo toggle is visible on Guitarra tab
    await user.click(within(dialog).getByRole('switch', { name: 'Modo zurdo' }))
    expect(onToggleLeftHanded).toHaveBeenCalledWith(true)

    // Switch locally to Piano tab -> hides Modo zurdo, shows 4 piano inversions
    await user.click(within(dialog).getByRole('button', { name: 'Piano' }))
    expect(
      within(dialog).queryByRole('switch', { name: 'Modo zurdo' }),
    ).not.toBeInTheDocument()
    expect(
      dialog.querySelectorAll('[data-slot="chord-detail-voicing-tile"]'),
    ).toHaveLength(4)

    // Switch to Comparar -> hides header audio, shows Modo zurdo again + Guitarra & Piano side-by-side
    await user.click(within(dialog).getByRole('button', { name: 'Comparar' }))
    expect(
      dialog.querySelector('[data-slot="chord-detail-header-audio"]'),
    ).toBeNull()
    expect(
      within(dialog).getByRole('switch', { name: 'Modo zurdo' }),
    ).toBeInTheDocument()

    const guitarCard = dialog.querySelector(
      '[data-slot="comparison-card-guitar"]',
    ) as HTMLElement
    const pianoCard = dialog.querySelector(
      '[data-slot="comparison-card-piano"]',
    ) as HTMLElement
    expect(guitarCard).toBeInTheDocument()
    expect(pianoCard).toBeInTheDocument()

    await user.click(
      within(pianoCard).getByRole('button', {
        name: /Siguiente posición de Cadd9 \(Piano\)/,
      }),
    )
    expect(onVoicingChange).toHaveBeenCalledWith('piano', 'Cadd9', 1)

    await user.click(
      within(pianoCard).getByRole('button', {
        name: /Escuchar Cadd9 .* \(Piano\)/,
      }),
    )
    expect(onPlayVoicing).toHaveBeenCalledWith(
      'compare:piano:Cadd9:0:strum',
      expect.objectContaining({ instrument: 'piano', symbol: 'Cadd9' }),
      0,
      'strum',
    )

    expect(await axe(container)).toHaveNoViolations()

    // URL-driven unmount (browser Back POP) invokes stopChordAudio via ref-callback cleanup
    const stopSpy = vi.spyOn(chordAudio, 'stopChordAudio')
    rerender(
      <main id="main-content" tabIndex={-1}>
        <ChordDetailDialog
          inspectedChordParam=""
          pageInstrument={'guitar' as InstrumentId}
          openedInSession
          voicingByKey={{}}
          playingId={null}
          onVoicingChange={onVoicingChange}
          onPlayVoicing={onPlayVoicing}
          onToggleLeftHanded={onToggleLeftHanded}
          onClose={onClose}
        />
      </main>,
    )
    expect(stopSpy).toHaveBeenCalled()
  })

  it('displays slash bass inversion vs external bass cues and restores focus to #main-content when closing a deep-link (EC-4)', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()

    function DeepLinkHarness({
      initialChord,
      instrument,
    }: {
      initialChord: string
      instrument: InstrumentId
    }) {
      const [chord, setChord] = useState(initialChord)
      return (
        <main id="main-content" tabIndex={-1}>
          <ChordDetailDialog
            inspectedChordParam={chord}
            pageInstrument={instrument}
            openedInSession={false}
            voicingByKey={{}}
            playingId={null}
            onVoicingChange={vi.fn()}
            onPlayVoicing={vi.fn()}
            onToggleLeftHanded={vi.fn()}
            onClose={() => {
              onClose()
              setChord('')
            }}
          />
        </main>
      )
    }

    const { unmount } = render(
      <DeepLinkHarness initialChord="G/B" instrument="piano" />,
    )

    let dialog = screen.getByRole('dialog')
    expect(
      within(dialog).getByText('Bajo en B (3ª del acorde)'),
    ).toBeInTheDocument()
    unmount()

    // External bass Am/G
    render(<DeepLinkHarness initialChord="Am/G" instrument="guitar" />)

    dialog = screen.getByRole('dialog')
    expect(
      within(dialog).getByText('Bajo en G (bajo externo)'),
    ).toBeInTheDocument()
    expect(within(dialog).getByText('Digitación base')).toBeInTheDocument()

    // Closing a deep-link calls onClose and restores focus to <main id="main-content">
    await user.click(within(dialog).getByRole('button', { name: 'Cerrar' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(document.activeElement).toBe(
        document.getElementById('main-content'),
      )
    })
  })
})
