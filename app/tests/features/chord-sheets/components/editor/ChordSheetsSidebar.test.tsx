import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { describe, expect, it, vi } from 'vitest'
import { ChordSheetsSidebar } from '@/features/chord-sheets/components/editor/ChordSheetsSidebar'
import { CHORD_SHEET_COPY } from '@/features/chord-sheets/utils/chordSheetConstants'
import { extractUsedChords } from '@/features/chord-sheets/utils/extractUsedChords'

describe('ChordSheetsSidebar (Spec 003 v1.4.0 FR-18..FR-22)', () => {
  it('renders left desktop segmented tabs, supports keyboard arrow/Home/End switching, batches library in groups of 24, filters/resets, and passes jest-axe', async () => {
    const user = userEvent.setup()
    const onInsertChord = vi.fn()

    const { container } = render(
      <ChordSheetsSidebar
        id="editor-chords-panel"
        isDesktop
        isOpen
        initialTab="library"
        instrument="guitar"
        capo={0}
        usedChords={[]}
        onInsertChord={onInsertChord}
      />,
    )

    const sidebar = screen.getByRole('complementary', {
      name: CHORD_SHEET_COPY.chordToolsAriaLabel,
    })
    expect(sidebar).toHaveAttribute('id', 'editor-chords-panel')

    const usedTab = within(sidebar).getByRole('tab', {
      name: CHORD_SHEET_COPY.usedChordsTabLabel,
    })
    const libraryTab = within(sidebar).getByRole('tab', {
      name: CHORD_SHEET_COPY.chordLibraryTabLabel,
    })
    expect(libraryTab).toHaveAttribute('aria-selected', 'true')
    expect(usedTab).toHaveAttribute('aria-selected', 'false')

    // Library renders 24 initial cards + "Mostrar más (108)"
    const libraryPanel = sidebar.querySelector(
      '[data-slot="chord-library-panel"]',
    ) as HTMLElement
    expect(
      libraryPanel.querySelectorAll('[data-slot="chord-diagram-card"]'),
    ).toHaveLength(24)

    await user.click(
      within(libraryPanel).getByRole('button', { name: /Mostrar más/ }),
    )
    expect(
      libraryPanel.querySelectorAll('[data-slot="chord-diagram-card"]'),
    ).toHaveLength(48)

    // Filter by root pill "G" → 11 qualities
    await user.click(within(libraryPanel).getByRole('button', { name: 'G' }))
    expect(
      libraryPanel.querySelectorAll('[data-slot="chord-diagram-card"]'),
    ).toHaveLength(11)

    // Filter by quality select "Menor" combined with root "G" → 1 chord (Gm)
    await user.click(
      within(libraryPanel).getByRole('combobox', {
        name: CHORD_SHEET_COPY.chordLibraryQualityLabel,
      }),
    )
    await user.click(await screen.findByRole('option', { name: 'Menor' }))
    expect(
      libraryPanel.querySelectorAll('[data-slot="chord-diagram-card"]'),
    ).toHaveLength(1)
    expect(within(libraryPanel).getByText('1 acorde')).toBeInTheDocument()

    // Search enharmonic flat / alias after clearing filters
    await user.click(
      within(libraryPanel).getByRole('button', {
        name: CHORD_SHEET_COPY.clearFilters,
      }),
    )
    const searchInput = within(libraryPanel).getByLabelText(
      CHORD_SHEET_COPY.chordLibrarySearchLabel,
    )
    await user.type(searchInput, 'Dsus')
    expect(
      within(libraryPanel).getByRole('heading', { name: 'Dsus4' }),
    ).toBeInTheDocument()

    // No matches → calm empty state + reset
    await user.click(
      within(libraryPanel).getByRole('button', {
        name: CHORD_SHEET_COPY.clearSearchLabel,
      }),
    )
    await user.type(searchInput, 'zzz-none')
    expect(
      within(libraryPanel).getByText(CHORD_SHEET_COPY.chordLibraryEmpty),
    ).toBeInTheDocument()
    await user.click(
      within(libraryPanel).getAllByRole('button', {
        name: CHORD_SHEET_COPY.clearFilters,
      })[0],
    )
    expect(
      libraryPanel.querySelectorAll('[data-slot="chord-diagram-card"]'),
    ).toHaveLength(24)

    // Insert from desktop library
    await user.click(
      within(libraryPanel).getByRole('button', { name: 'Insertar acorde C' }),
    )
    expect(onInsertChord).toHaveBeenCalledWith('C', { fromMobileSheet: false })

    // Keyboard navigation: ArrowLeft switches from Biblioteca → En esta hoja
    libraryTab.focus()
    await user.keyboard('{ArrowLeft}')
    expect(usedTab).toHaveFocus()
    expect(usedTab).toHaveAttribute('aria-selected', 'true')
    expect(
      within(sidebar).getByText(CHORD_SHEET_COPY.usedChordsEmpty),
    ).toBeInTheDocument()

    // End / Home keyboard navigation
    await user.keyboard('{End}')
    expect(libraryTab).toHaveFocus()
    expect(libraryTab).toHaveAttribute('aria-selected', 'true')

    await user.keyboard('{Home}')
    expect(usedTab).toHaveFocus()
    expect(usedTab).toHaveAttribute('aria-selected', 'true')

    expect(await axe(container)).toHaveNoViolations()
  })

  it('collapses desktop aside cleanly with data-state="closed", inert, and aria-hidden while preserving state on re-open', async () => {
    const user = userEvent.setup()
    const { rerender } = render(
      <ChordSheetsSidebar
        isDesktop
        isOpen
        initialTab="library"
        instrument="guitar"
        capo={0}
        usedChords={[]}
        onInsertChord={vi.fn()}
      />,
    )

    await user.type(
      screen.getByLabelText(CHORD_SHEET_COPY.chordLibrarySearchLabel),
      'Am',
    )

    // Collapse → animated track marks closed, aside is aria-hidden + inert (hidden from a11y tree)
    rerender(
      <ChordSheetsSidebar
        isDesktop
        isOpen={false}
        initialTab="library"
        instrument="guitar"
        capo={0}
        usedChords={[]}
        onInsertChord={vi.fn()}
      />,
    )
    expect(
      document.querySelector('[data-slot="editor-left-pane"]'),
    ).toHaveAttribute('data-state', 'closed')
    const hiddenAside = document.querySelector(
      '[data-slot="chord-sheets-sidebar"]',
    )
    expect(hiddenAside).toHaveAttribute('aria-hidden', 'true')
    expect(hiddenAside).toHaveAttribute('inert')
    expect(
      screen.queryByRole('complementary', {
        name: CHORD_SHEET_COPY.chordToolsAriaLabel,
      }),
    ).not.toBeInTheDocument()

    // Re-open → animated track marks open & search query preserved!
    rerender(
      <ChordSheetsSidebar
        isDesktop
        isOpen
        initialTab="library"
        instrument="guitar"
        capo={0}
        usedChords={[]}
        onInsertChord={vi.fn()}
      />,
    )
    expect(
      document.querySelector('[data-slot="editor-left-pane"]'),
    ).toHaveAttribute('data-state', 'open')
    expect(
      screen.getByRole('complementary', {
        name: CHORD_SHEET_COPY.chordToolsAriaLabel,
      }),
    ).not.toHaveAttribute('inert')
    expect(
      screen.getByLabelText(CHORD_SHEET_COPY.chordLibrarySearchLabel),
    ).toHaveValue('Am')
  })

  it('syncs shared voicing selection across En esta hoja and Biblioteca tabs and reflects capo/fallback/unavailable states', async () => {
    const user = userEvent.setup()
    const usedChords = extractUsedChords('[G]   [Bb]   [G/B]   [C13b9]', 'guitar')

    const { rerender } = render(
      <ChordSheetsSidebar
        isDesktop
        isOpen
        initialTab="used"
        instrument="guitar"
        capo={2}
        usedChords={usedChords}
        onInsertChord={vi.fn()}
      />,
    )

    const sidebar = screen.getByRole('complementary', {
      name: CHORD_SHEET_COPY.chordToolsAriaLabel,
    })
    const usedPanel = sidebar.querySelector(
      '[data-slot="used-chords-panel"]',
    ) as HTMLElement

    // Used tab badge shows count (4)
    expect(
      within(sidebar).getByRole('tab', { name: /En esta hoja.*4/ }),
    ).toHaveAttribute('aria-selected', 'true')

    // Capo notes, sounding-pitch pills & fallbacks
    expect(
      within(usedPanel).getByText(CHORD_SHEET_COPY.capoRelativeNote),
    ).toBeInTheDocument()
    expect(within(usedPanel).getByText('Suena como A')).toBeInTheDocument()
    expect(within(usedPanel).getByText('Suena como C')).toBeInTheDocument()
    expect(
      within(usedPanel).getByText(CHORD_SHEET_COPY.baseVoicingNote),
    ).toBeInTheDocument()
    expect(
      within(usedPanel).getByText(CHORD_SHEET_COPY.diagramUnavailable),
    ).toBeInTheDocument()

    // Cycle voicing on G in "En esta hoja" (1/3 -> 2/3)
    const usedGCard = within(usedPanel)
      .getByRole('heading', { name: 'G' })
      .closest('[data-slot="chord-diagram-card"]') as HTMLElement
    expect(within(usedGCard).getByText('1/3')).toBeInTheDocument()
    await user.click(
      within(usedGCard).getByRole('button', { name: 'Siguiente posición de G' }),
    )
    expect(within(usedGCard).getByText('2/3')).toBeInTheDocument()

    // Switch to Biblioteca tab → G voicing stays synced at 2/3!
    await user.click(
      within(sidebar).getByRole('tab', {
        name: CHORD_SHEET_COPY.chordLibraryTabLabel,
      }),
    )
    const libraryPanel = sidebar.querySelector(
      '[data-slot="chord-library-panel"]',
    ) as HTMLElement
    await user.click(within(libraryPanel).getByRole('button', { name: 'G' }))
    const libraryGCard = within(libraryPanel)
      .getByRole('heading', { name: 'G' })
      .closest('[data-slot="chord-diagram-card"]') as HTMLElement
    expect(within(libraryGCard).getByText('2/3')).toBeInTheDocument()

    // Cycle once more in Biblioteca (2/3 -> 3/3) and verify Capo 2 pill
    await user.click(
      within(libraryGCard).getByRole('button', {
        name: 'Siguiente posición de G',
      }),
    )
    expect(within(libraryGCard).getByText('3/3')).toBeInTheDocument()
    expect(within(libraryGCard).getByText('Capo 2')).toBeInTheDocument()

    // Switch back to En esta hoja and verify high-fret note at capo 12
    await user.click(within(sidebar).getByRole('tab', { name: /En esta hoja/ }))
    rerender(
      <ChordSheetsSidebar
        isDesktop
        isOpen
        initialTab="used"
        instrument="guitar"
        capo={12}
        usedChords={extractUsedChords('[F#]', 'guitar')}
        onInsertChord={vi.fn()}
      />,
    )

    const updatedUsedPanel = sidebar.querySelector(
      '[data-slot="used-chords-panel"]',
    ) as HTMLElement
    await user.click(
      within(updatedUsedPanel).getByRole('button', {
        name: 'Siguiente posición de F#',
      }),
    )
    expect(
      within(updatedUsedPanel).getByText(CHORD_SHEET_COPY.highFretNote),
    ).toBeInTheDocument()

    await user.click(
      within(updatedUsedPanel).getByRole('button', {
        name: 'Posición anterior de F#',
      }),
    )
    expect(within(updatedUsedPanel).getByText('1/2')).toBeInTheDocument()
  })

  it('opens mobile left Sheet drawer, switches tabs, keeps Sheet open on insert for multi-chord flow, closes on Escape, and passes jest-axe', async () => {
    const user = userEvent.setup()
    const onInsertChord = vi.fn()
    const onOpenChange = vi.fn()
    const usedChords = extractUsedChords('[Am]   [G]', 'guitar')

    render(
      <ChordSheetsSidebar
        isDesktop={false}
        isOpen
        onOpenChange={onOpenChange}
        initialTab="library"
        instrument="guitar"
        capo={2}
        usedChords={usedChords}
        onInsertChord={onInsertChord}
      />,
    )

    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveAttribute('data-side', 'left')
    expect(
      within(dialog).getByRole('tab', {
        name: CHORD_SHEET_COPY.chordLibraryTabLabel,
      }),
    ).toHaveAttribute('aria-selected', 'true')

    // Click Insert inside mobile Sheet → Sheet stays OPEN!
    await user.click(
      within(dialog).getByRole('button', { name: 'Insertar acorde C' }),
    )
    expect(onInsertChord).toHaveBeenCalledWith('C', { fromMobileSheet: true })
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    // Switch tab to "En esta hoja"
    await user.click(within(dialog).getByRole('tab', { name: /En esta hoja/ }))
    expect(
      within(dialog).getByRole('heading', { name: 'Am' }),
    ).toBeInTheDocument()
    expect(within(dialog).getAllByText('Capo 2').length).toBeGreaterThanOrEqual(
      3,
    )

    expect(await axe(dialog)).toHaveNoViolations()

    // Close via Escape
    await user.keyboard('{Escape}')
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
