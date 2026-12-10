import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { describe, expect, it, vi } from 'vitest'
import { UnbracketedChordsDialog } from '@/features/chord-sheets/components/editor/UnbracketedChordsDialog'
import { CHORD_SHEET_COPY } from '@/features/chord-sheets/utils/chordSheetConstants'
import { detectUnbracketedChords } from '@/features/chord-sheets/utils/detectUnbracketedChords'

describe('UnbracketedChordsDialog (Spec 011)', () => {
  it('renders nothing when detection is null or empty', () => {
    const { container } = render(
      <UnbracketedChordsDialog
        open
        detection={null}
        onAccept={vi.fn()}
        onDecline={vi.fn()}
        onCancel={vi.fn()}
      />,
    )
    expect(container.firstChild).toBeNull()
  })

  it('renders singular description, triggers all 3 actions + Escape, and passes jest-axe', async () => {
    const user = userEvent.setup()
    const onAccept = vi.fn()
    const onDecline = vi.fn()
    const onCancel = vi.fn()

    const { baseElement } = render(
      <UnbracketedChordsDialog
        open
        detection={detectUnbracketedChords('Am\nLetra')}
        onAccept={onAccept}
        onDecline={onDecline}
        onCancel={onCancel}
      />,
    )

    expect(
      screen.getByRole('alertdialog', {
        name: CHORD_SHEET_COPY.unbracketedDialogTitle,
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/Detectamos 1 acorde sin corchetes \(Am\)\./),
    ).toBeInTheDocument()

    expect(await axe(baseElement)).toHaveNoViolations()

    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.unbracketedDialogAccept,
      }),
    )
    expect(onAccept).toHaveBeenCalledTimes(1)

    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.unbracketedDialogDecline,
      }),
    )
    expect(onDecline).toHaveBeenCalledTimes(1)

    await user.keyboard('{Escape}')
    expect(onCancel).toHaveBeenCalled()
  })

  it('renders single-line vs multi-line plural copy and honors disabled state', () => {
    const { rerender } = render(
      <UnbracketedChordsDialog
        open
        detection={detectUnbracketedChords('Am   G')}
        onAccept={vi.fn()}
        onDecline={vi.fn()}
        onCancel={vi.fn()}
      />,
    )

    expect(
      screen.getByText(/Detectamos 2 acordes sin corchetes en 1 línea \(Am, G\)/),
    ).toBeInTheDocument()

    rerender(
      <UnbracketedChordsDialog
        open
        detection={detectUnbracketedChords('Am   G\nLetra\nC   F\nLetra 2')}
        disabled
        onAccept={vi.fn()}
        onDecline={vi.fn()}
        onCancel={vi.fn()}
      />,
    )

    expect(
      screen.getByText(
        /Detectamos 4 acordes sin corchetes en 2 líneas \(Am, G, C, F\)/,
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.unbracketedDialogAccept,
      }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.unbracketedDialogDecline,
      }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.cancel }),
    ).toBeDisabled()
  })
})
