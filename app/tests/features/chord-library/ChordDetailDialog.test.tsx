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

describe('ChordDetailDialog, ChordTheoryStrip & ChordInstrumentComparison', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    chordAudio.resetChordAudioForTests()
    usePreferencesStore.setState({ ...DEFAULT_PREFERENCES })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    chordAudio.resetChordAudioForTests()
  })

  it('displays accurate add9 intervals (1, 3, 5, 9), all voicings with strictly sibling buttons, synchronized tile playback, Comparar side-by-side cards, and passes jest-axe', async () => {
    const user = userEvent.setup()
    const onVoicingChange = vi.fn()
    const onPlayVoicing = vi.fn()
    const onToggleLeftHanded = vi.fn()
    const onClose = vi.fn()

    const { rerender } = render(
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
    expect(
      await axe(document.body, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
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

    // Active tile 1 reflects synchronized strum playback (`Detener`, aria-pressed="true")
    const tiles = dialog.querySelectorAll(
      '[data-slot="chord-detail-voicing-tile"]',
    )
    expect(tiles[1]).toHaveAttribute('data-active', 'true')
    expect(
      within(tiles[1] as HTMLElement).getByRole('button', {
        name: /Detener .*Cadd9/i,
      }),
    ).toHaveAttribute('aria-pressed', 'true')

    // Clicking Arpegio on tile 0 marks tile 0 active and triggers arpeggio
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

    // Switch to Comparar -> replaces voicing grid with Guitarra & Piano comparison cards and keeps Modo zurdo
    await user.click(within(dialog).getByRole('button', { name: 'Comparar' }))
    expect(
      dialog.querySelector('[data-slot="chord-detail-voicings-grid"]'),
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

    expect(
      await axe(document.body, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()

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
    expect(
      await axe(document.body, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
    unmount()

    // Altered slash basses (b3, b5, #5, b7) use localized Spanish interval descriptions
    const alteredCases: Array<[string, string]> = [
      ['Am/C', 'Bajo en C (3ª menor del acorde)'],
      ['Bdim/F', 'Bajo en F (5ª disminuida del acorde)'],
      ['Caug/G#', 'Bajo en G# (5ª aumentada del acorde)'],
      ['G7/F', 'Bajo en F (7ª menor del acorde)'],
    ]
    for (const [symbol, expectedCue] of alteredCases) {
      const view = render(
        <DeepLinkHarness initialChord={symbol} instrument="piano" />,
      )
      expect(
        within(screen.getByRole('dialog')).getByText(expectedCue),
      ).toBeInTheDocument()
      view.unmount()
    }

    // External bass Am/G
    render(<DeepLinkHarness initialChord="Am/G" instrument="guitar" />)

    dialog = screen.getByRole('dialog')
    expect(
      within(dialog).getByText('Bajo en G (bajo externo)'),
    ).toBeInTheDocument()
    expect(within(dialog).getByText('Digitación base')).toBeInTheDocument()
    expect(
      dialog.querySelector('[data-slot="modal-left-handed-live-status"]'),
    ).toBeInTheDocument()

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
