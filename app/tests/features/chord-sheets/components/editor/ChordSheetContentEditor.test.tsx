import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { describe, expect, it, vi } from 'vitest'
import { ChordSheetReader } from '@/features/chord-sheets/components/chords/ChordSheetReader'
import {
  ChordSheetContentEditor,
  type ChordSheetEditorViewMode,
} from '@/features/chord-sheets/components/editor/ChordSheetContentEditor'
import type { ChordSheetReaderFontScale } from '@/features/chord-sheets/types/chordSheet.type'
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

  it('ChordSheetReader renders calm empty state when content is blank and supports custom emptyMessage & fontScale (Spec 006 FR-7)', () => {
    const { rerender } = render(<ChordSheetReader content="   " />)
    expect(
      screen.getByText(CHORD_SHEET_COPY.readerEmptyState),
    ).toBeInTheDocument()

    rerender(
      <ChordSheetReader
        content="   "
        fontScale="lg"
        emptyMessage={CHORD_SHEET_COPY.detailReaderEmptyState}
      />,
    )
    expect(
      screen.getByText(CHORD_SHEET_COPY.detailReaderEmptyState),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('region', { name: CHORD_SHEET_COPY.readerAriaLabel }),
    ).toHaveAttribute('data-font-scale', 'lg')

    rerender(<ChordSheetReader content={SAMPLE_SHEET} fontScale="xl" />)
    const region = screen.getByRole('region', {
      name: CHORD_SHEET_COPY.readerAriaLabel,
    })
    expect(region).toHaveAttribute('data-font-scale', 'xl')
    expect(region.className).toContain('text-[1.375rem]')
    expect(region.className).toContain('leading-[1.7]')
  })

  it('ChordSheetContentEditor switches between Write (7 section buttons) and Read (transposition controls) and passes jest-axe', async () => {
    const user = userEvent.setup()
    const onViewModeChange = vi.fn()
    const onTransposeSemitonesChange = vi.fn()
    const onRequestApplyTransposition = vi.fn()
    const onInsertSection = vi.fn()
    const onDecreaseFontScale = vi.fn()
    const onIncreaseFontScale = vi.fn()
    const onResetFontScale = vi.fn()

    function renderEditor(props: {
      viewMode: ChordSheetEditorViewMode
      transposeSemitones?: number
      hasChords?: boolean
      value?: string
      fontScale?: ChordSheetReaderFontScale
      disabled?: boolean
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
          disabled={props.disabled}
          fontScale={props.fontScale}
          onDecreaseFontScale={onDecreaseFontScale}
          onIncreaseFontScale={onIncreaseFontScale}
          onResetFontScale={onResetFontScale}
        />,
      )
    }

    // Write mode: 7 section buttons visible, pending transpose badge shown when semitones !== 0, transposition & font scale bars hidden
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
    expect(
      screen.queryByRole('group', {
        name: CHORD_SHEET_COPY.detailFontScaleGroupLabel,
      }),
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

    // Read mode with chords, +2 semitones & lg fontScale: key preview Em -> F#m, Reset & Apply visible, A-/119%/A+ active
    const readRender = renderEditor({
      viewMode: 'read',
      transposeSemitones: 2,
      fontScale: 'lg',
    })
    expect(
      screen.queryByRole('button', { name: 'Insertar sección Intro' }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('+2 st')).toBeInTheDocument()
    expect(
      document.querySelector('[data-slot="transpose-key-preview"]'),
    ).toHaveTextContent('EmF#m')
    expect(
      screen.getByRole('region', { name: CHORD_SHEET_COPY.readerAriaLabel }),
    ).toHaveAttribute('data-font-scale', 'lg')
    expect(
      document.querySelector('[data-slot="reader-font-scale-value"]'),
    ).toHaveTextContent('119%')

    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.detailFontScaleIncrease,
      }),
    )
    expect(onIncreaseFontScale).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status')).toHaveTextContent(
      'Tamaño del texto ajustado al 138%',
    )

    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.detailFontScaleDecrease,
      }),
    )
    expect(onDecreaseFontScale).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status')).toHaveTextContent(
      'Tamaño del texto ajustado al 100%',
    )

    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.detailFontScaleReset,
      }),
    )
    expect(onResetFontScale).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status')).toHaveTextContent(
      'Tamaño del texto ajustado al 100%',
    )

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

    // Read mode without chords: transposition controls disabled with cue (EC-43), while A−/A+ stays enabled
    const chordlessRender = renderEditor({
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
    expect(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.detailFontScaleIncrease,
      }),
    ).toBeEnabled()
    expect(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.detailFontScaleDecrease,
      }),
    ).toBeEnabled()
    chordlessRender.unmount()

    // Disabled state (e.g. while submitting) disables all font scale buttons cleanly
    renderEditor({
      viewMode: 'read',
      fontScale: 'lg',
      disabled: true,
    })
    expect(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.detailFontScaleIncrease,
      }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.detailFontScaleDecrease,
      }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.detailFontScaleReset,
      }),
    ).toBeDisabled()
  })

  it('Spec 008 FR-6/FR-7: renders ReadingInstrumentSwitcher in Read mode, announces switch, shows capo adaptation notices, and disables switcher on 0-chord sheets', async () => {
    const user = userEvent.setup()
    const onViewInstrumentChange = vi.fn()

    const { rerender } = render(
      <ChordSheetContentEditor
        value={SAMPLE_SHEET}
        viewMode="read"
        onViewModeChange={vi.fn()}
        transposeSemitones={2}
        onTransposeSemitonesChange={vi.fn()}
        hasChords
        currentKey="Am"
        originalInstrument="guitar"
        viewInstrument="piano"
        onViewInstrumentChange={onViewInstrumentChange}
        capoAdaptationSemitones={7}
        adaptedFromCapo={7}
        onRequestApplyTransposition={vi.fn()}
        onInsertSection={vi.fn()}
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

    expect(
      document.querySelector('[data-slot="reader-capo-adapted-badge"]'),
    ).toHaveTextContent('Adaptado al tono real (capo 7) · +2 st')
    expect(
      document.querySelector('[data-slot="transpose-key-preview"]'),
    ).toHaveTextContent('AmF#m')

    await user.click(screen.getByRole('button', { name: /Guitarra/ }))
    expect(onViewInstrumentChange).toHaveBeenCalledWith('guitar')
    expect(screen.getByRole('status')).toHaveTextContent(
      CHORD_SHEET_COPY.viewInstrumentStatus('Guitarra'),
    )

    // 0-chord sheet disables switcher cleanly (EC-7)
    rerender(
      <ChordSheetContentEditor
        value="Solo letra"
        viewMode="read"
        onViewModeChange={vi.fn()}
        transposeSemitones={0}
        onTransposeSemitonesChange={vi.fn()}
        hasChords={false}
        currentKey={null}
        originalInstrument="guitar"
        viewInstrument="guitar"
        onViewInstrumentChange={onViewInstrumentChange}
        onRequestApplyTransposition={vi.fn()}
        onInsertSection={vi.fn()}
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
    expect(screen.getByRole('button', { name: /Guitarra/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Piano/ })).toBeDisabled()
  })
})
