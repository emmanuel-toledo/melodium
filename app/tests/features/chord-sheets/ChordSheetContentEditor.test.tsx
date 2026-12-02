import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { describe, expect, it, vi } from 'vitest'
import {
  ChordSheetContentEditor,
  type ChordSheetEditorViewMode,
} from '@/features/chord-sheets/components/ChordSheetContentEditor'
import { ChordSheetReader } from '@/features/chord-sheets/components/ChordSheetReader'
import { CHORD_SHEET_COPY } from '@/features/chord-sheets/utils/chordSheetConstants'

const SAMPLE_SHEET = `[Intro]
[Am]    [G]

[Coro]
[Em]Me quieren agi[Bm]tar
Solo letra`

describe('ChordSheetReader & ChordSheetContentEditor (Spec 003 v1.5.0 FR-24)', () => {
  it('ChordSheetReader renders monospace sections/chords/lyrics and invokes decoupled hover/end/click callbacks without catalog dependencies', async () => {
    const user = userEvent.setup()
    const onChordHover = vi.fn()
    const onChordHoverEnd = vi.fn()
    const onChordClick = vi.fn()

    const { container } = render(
      <ChordSheetReader
        content={SAMPLE_SHEET}
        transposeSemitones={2}
        onChordHover={onChordHover}
        onChordHoverEnd={onChordHoverEnd}
        onChordClick={onChordClick}
      />,
    )

    expect(screen.getByText('Intro')).toBeInTheDocument()
    expect(screen.getByText('Coro')).toBeInTheDocument()

    const bmChordBtn = screen.getByRole('button', {
      name: CHORD_SHEET_COPY.readerChordAriaLabel('Bm'),
    })
    expect(bmChordBtn).toHaveAttribute('data-chord', 'Bm')
    expect(bmChordBtn).toHaveAttribute('data-original-chord', 'Am')

    // Touch pointer enter must NOT trigger desktop hovercard
    fireEvent.pointerEnter(bmChordBtn, { pointerType: 'touch' })
    expect(onChordHover).not.toHaveBeenCalled()

    // Mouse pointer enter triggers decoupled callback with transposed + original symbols
    fireEvent.pointerEnter(bmChordBtn, { pointerType: 'mouse' })
    expect(onChordHover).toHaveBeenCalledTimes(1)
    expect(onChordHover.mock.calls[0][0]).toMatchObject({
      symbol: 'Bm',
      originalSymbol: 'Am',
      triggerElement: bmChordBtn,
    })

    // Escape dismisses hovercard (WCAG 1.4.13)
    fireEvent.keyDown(
      screen.getByRole('region', { name: CHORD_SHEET_COPY.readerAriaLabel }),
      { key: 'Escape' },
    )
    expect(onChordHoverEnd).toHaveBeenCalledTimes(1)

    // Scroll dismisses hovercard
    fireEvent.scroll(
      screen.getByRole('region', { name: CHORD_SHEET_COPY.readerAriaLabel }),
    )
    expect(onChordHoverEnd).toHaveBeenCalledTimes(2)

    // Mouse leave dismisses hovercard
    fireEvent.pointerLeave(bmChordBtn, { pointerType: 'mouse' })
    expect(onChordHoverEnd).toHaveBeenCalledTimes(3)

    // Click triggers decoupled click callback
    await user.click(bmChordBtn)
    expect(onChordClick).toHaveBeenCalledTimes(1)
    expect(onChordClick.mock.calls[0][0]).toMatchObject({
      symbol: 'Bm',
      originalSymbol: 'Am',
      triggerElement: bmChordBtn,
    })

    expect(await axe(container)).toHaveNoViolations()
  })

  it('ChordSheetReader renders calm empty state when content is blank', () => {
    render(<ChordSheetReader content="   " />)
    expect(
      screen.getByText(CHORD_SHEET_COPY.readerEmptyState),
    ).toBeInTheDocument()
  })

  it('ChordSheetContentEditor switches between Write (7 section buttons) and Read (transposition controls) and passes jest-axe', async () => {
    const user = userEvent.setup()
    const onViewModeChange = vi.fn()
    const onTransposeSemitonesChange = vi.fn()
    const onRequestApplyTransposition = vi.fn()
    const onInsertSection = vi.fn()

    function renderEditor(props: {
      viewMode: ChordSheetEditorViewMode
      transposeSemitones?: number
      hasChords?: boolean
      value?: string
    }) {
      return render(
        <ChordSheetContentEditor
          value={props.value ?? SAMPLE_SHEET}
          viewMode={props.viewMode}
          onViewModeChange={onViewModeChange}
          transposeSemitones={props.transposeSemitones ?? 0}
          onTransposeSemitonesChange={onTransposeSemitonesChange}
          hasChords={props.hasChords ?? true}
          currentKey="Em"
          onRequestApplyTransposition={onRequestApplyTransposition}
          onInsertSection={onInsertSection}
          textareaId="test-content"
          textareaName="content"
          textareaRef={vi.fn()}
          onContentChange={vi.fn()}
          onContentBlur={vi.fn()}
          onTextareaCursorSync={vi.fn()}
          formattedCharCounter="0 / 50,000 caracteres"
          showCharCounter={false}
          isOverLimit={false}
        />,
      )
    }

    // Write mode: 7 section buttons visible, pending transpose badge shown when semitones !== 0, transposition bar hidden
    const writeRender = renderEditor({
      viewMode: 'write',
      transposeSemitones: 2,
    })
    expect(
      screen.getByRole('button', { name: 'Insertar sección Intro' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Insertar sección Pre-Coro' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Insertar sección Outro' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Lectura: +2 st')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    ).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Insertar sección Coro' }),
    )
    expect(onInsertSection).toHaveBeenCalledWith('Coro')

    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewReadLabel,
      }),
    )
    expect(onViewModeChange).toHaveBeenCalledWith('read')
    expect(await axe(writeRender.container)).toHaveNoViolations()
    writeRender.unmount()

    // Read mode with chords & +2 semitones: key preview Em -> F#m, Reset & Apply visible
    const readRender = renderEditor({
      viewMode: 'read',
      transposeSemitones: 2,
    })
    expect(
      screen.queryByRole('button', { name: 'Insertar sección Intro' }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('+2 st')).toBeInTheDocument()
    expect(
      document.querySelector('[data-slot="transpose-key-preview"]'),
    ).toHaveTextContent('EmF#m')

    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    expect(onTransposeSemitonesChange).toHaveBeenCalledWith(3)

    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeDownLabel }),
    )
    expect(onTransposeSemitonesChange).toHaveBeenCalledWith(1)

    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.transposeResetLabel,
      }),
    )
    expect(onTransposeSemitonesChange).toHaveBeenCalledWith(0)

    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.transposeApplyLabel,
      }),
    )
    expect(onRequestApplyTransposition).toHaveBeenCalledTimes(1)
    expect(await axe(readRender.container)).toHaveNoViolations()
    readRender.unmount()

    // Read mode without chords: transposition controls disabled with cue (EC-43)
    renderEditor({
      viewMode: 'read',
      hasChords: false,
      value: 'Solo letra sin acordes',
    })
    expect(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeDownLabel }),
    ).toBeDisabled()
    expect(
      screen.getByText(CHORD_SHEET_COPY.transposeNoChordsHint),
    ).toBeInTheDocument()
  })
})
