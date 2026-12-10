import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { describe, expect, it, vi } from 'vitest'
import { UnbracketedChordsBanner } from '@/features/chord-sheets/components/editor/UnbracketedChordsBanner'
import { CHORD_SHEET_COPY } from '@/features/chord-sheets/utils/chordSheetConstants'
import { detectUnbracketedChords } from '@/features/chord-sheets/utils/detectUnbracketedChords'

describe('UnbracketedChordsBanner (Spec 011)', () => {
  it('returns null when detection has 0 chords', () => {
    const { container } = render(
      <UnbracketedChordsBanner
        detection={detectUnbracketedChords('Solo letra')}
        onAdjust={vi.fn()}
        onIgnore={vi.fn()}
      />,
    )
    expect(container.firstChild).toBeNull()
  })

  it('renders singular copy, fires callbacks, uses semantic region (no live chatter), and passes jest-axe', async () => {
    const user = userEvent.setup()
    const onAdjust = vi.fn()
    const onIgnore = vi.fn()

    const { container } = render(
      <UnbracketedChordsBanner
        detection={detectUnbracketedChords('Am\nLetra')}
        onAdjust={onAdjust}
        onIgnore={onIgnore}
      />,
    )

    const region = screen.getByRole('region', {
      name: CHORD_SHEET_COPY.unbracketedBannerRegionAriaLabel,
    })
    expect(region).not.toHaveAttribute('aria-live')
    expect(
      screen.getByText('Detectamos 1 acorde sin corchetes (Am)'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Ajustar acorde' }))
    expect(onAdjust).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: 'Ignorar' }))
    expect(onIgnore).toHaveBeenCalledTimes(1)

    expect(await axe(container)).toHaveNoViolations()
  })

  it('renders plural copy with >4 unique chord preview truncation and supports disabled state', () => {
    render(
      <UnbracketedChordsBanner
        detection={detectUnbracketedChords('Am   G   C   F   Dm   E7')}
        disabled
        onAdjust={vi.fn()}
        onIgnore={vi.fn()}
      />,
    )

    expect(
      screen.getByText('Detectamos 6 acordes sin corchetes (Am, G, C, F…)'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Ajustar acordes' }),
    ).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Ignorar' })).toBeDisabled()
  })
})
