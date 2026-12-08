import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { describe, expect, it, vi } from 'vitest'
import { GuitarToPianoCapoDialog } from '@/features/chord-sheets/components/editor/GuitarToPianoCapoDialog'
import { CHORD_SHEET_COPY } from '@/features/chord-sheets/utils/chordSheetConstants'

describe('GuitarToPianoCapoDialog (Spec 008 FR-4 / FR-5)', () => {
  it('renders dynamic first-chord example ([Am] → [Em]), key shift note, invokes all 3 callbacks, and passes jest-axe', async () => {
    const user = userEvent.setup()
    const onTransposeAndSwitch = vi.fn()
    const onKeepOriginalAndSwitch = vi.fn()
    const onCancel = vi.fn()

    const { container } = render(
      <GuitarToPianoCapoDialog
        open
        capo={7}
        sampleChord="Am"
        currentKey="Am"
        onTransposeAndSwitch={onTransposeAndSwitch}
        onKeepOriginalAndSwitch={onKeepOriginalAndSwitch}
        onCancel={onCancel}
      />,
    )

    const dialog = await screen.findByRole('alertdialog')
    expect(
      within(dialog).getByText(CHORD_SHEET_COPY.capoConversionTitle),
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText(
        CHORD_SHEET_COPY.capoConversionDescription(7, 'Am', 'Em'),
      ),
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText(
        CHORD_SHEET_COPY.capoConversionKeyNote('Am', 'Em'),
      ),
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText(CHORD_SHEET_COPY.capoConversionSaveReminder),
    ).toBeInTheDocument()

    expect(await axe(container)).toHaveNoViolations()

    await user.click(
      within(dialog).getByRole('button', {
        name: CHORD_SHEET_COPY.capoConversionTransposeAction,
      }),
    )
    expect(onTransposeAndSwitch).toHaveBeenCalledTimes(1)

    await user.click(
      within(dialog).getByRole('button', {
        name: CHORD_SHEET_COPY.capoConversionKeepAction,
      }),
    )
    expect(onKeepOriginalAndSwitch).toHaveBeenCalledTimes(1)

    await user.click(
      within(dialog).getByRole('button', { name: CHORD_SHEET_COPY.cancel }),
    )
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('omits key shift note when currentKey is null and invokes onCancel on Escape', async () => {
    const user = userEvent.setup()
    const onCancel = vi.fn()

    render(
      <GuitarToPianoCapoDialog
        open
        capo={2}
        sampleChord="G/B"
        currentKey={null}
        onTransposeAndSwitch={vi.fn()}
        onKeepOriginalAndSwitch={vi.fn()}
        onCancel={onCancel}
      />,
    )

    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByText(/\[G\/B\] → \[A\/C#\]/)).toBeInTheDocument()
    expect(
      within(dialog).queryByText(/La tonalidad también se actualizará/),
    ).not.toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('returns null when capo is 0, capo is 12 (exact octave), or sampleChord is empty', () => {
    const { rerender, container } = render(
      <GuitarToPianoCapoDialog
        open
        capo={0}
        sampleChord="Am"
        currentKey="Am"
        onTransposeAndSwitch={vi.fn()}
        onKeepOriginalAndSwitch={vi.fn()}
        onCancel={vi.fn()}
      />,
    )
    expect(container).toBeEmptyDOMElement()

    rerender(
      <GuitarToPianoCapoDialog
        open
        capo={12}
        sampleChord="Am"
        currentKey="Am"
        onTransposeAndSwitch={vi.fn()}
        onKeepOriginalAndSwitch={vi.fn()}
        onCancel={vi.fn()}
      />,
    )
    expect(container).toBeEmptyDOMElement()

    rerender(
      <GuitarToPianoCapoDialog
        open
        capo={5}
        sampleChord="   "
        currentKey="Am"
        onTransposeAndSwitch={vi.fn()}
        onKeepOriginalAndSwitch={vi.fn()}
        onCancel={vi.fn()}
      />,
    )
    expect(container).toBeEmptyDOMElement()
  })
})
