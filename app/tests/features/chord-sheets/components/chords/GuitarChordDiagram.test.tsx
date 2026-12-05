import { render, screen } from '@testing-library/react'
import { axe } from 'jest-axe'
import { describe, expect, it } from 'vitest'
import { GuitarChordDiagram } from '@/features/chord-sheets/components/chords/GuitarChordDiagram'
import { resolveChordDiagram } from '@/features/chord-sheets/utils/guitarChords'

describe('GuitarChordDiagram (Spec 003 v1.2.1 FR-20, FR-22)', () => {
  it('renders open voicing at capo 0 with standard nut bar, uniform viewBox, finger numerals, and Spanish aria-label', async () => {
    const g = resolveChordDiagram('G').definition!
    const { container } = render(
      <GuitarChordDiagram
        displaySymbol="G"
        canonicalSymbol={g.symbol}
        voicing={g.voicings[0]}
        capo={0}
      />,
    )

    const svg = screen.getByRole('img', {
      name: /Diagrama de guitarra para G \(Abierta\)/,
    })
    expect(svg).toHaveAttribute('viewBox', '0 0 120 144')
    expect(svg).toHaveAttribute('data-fret-rows', '4')
    expect(container.querySelector('[data-slot="chord-nut-bar"]')).toBeInTheDocument()
    expect(container.querySelector('[data-slot="chord-capo-bar"]')).not.toBeInTheDocument()
    expect(container.querySelector('[data-slot="chord-fret-label"]')).not.toBeInTheDocument()
    expect(container.querySelectorAll('[data-slot="chord-finger-dot"]')).toHaveLength(3)

    expect(await axe(container)).toHaveNoViolations()
  })

  it('renders branded Capo N clamp bar without redundant fret numeral below when capo > 0 and baseFret === 1', () => {
    const g = resolveChordDiagram('G').definition!
    const { container } = render(
      <GuitarChordDiagram
        displaySymbol="G"
        canonicalSymbol={g.symbol}
        voicing={g.voicings[0]}
        capo={2}
        transposedSymbol="A"
      />,
    )

    const svg = screen.getByRole('img', {
      name: /Diagrama de guitarra para G \(Abierta\), con capotraste en traste 2, suena como A/,
    })
    expect(svg).toHaveAttribute('viewBox', '0 0 120 144')
    expect(container.querySelector('[data-slot="chord-nut-bar"]')).not.toBeInTheDocument()
    expect(container.querySelector('[data-slot="chord-capo-bar"]')).toHaveTextContent('Capo 2')
    expect(container.querySelector('[data-slot="chord-fret-label"]')).not.toBeInTheDocument()
  })

  it('renders Spanish Tr. N physical fret offset (capo + baseFret) and barre pill for movable voicings', () => {
    const g = resolveChordDiagram('G').definition!
    const barreVoicing = g.voicings.find((v) => v.baseFret === 3)!
    expect(barreVoicing).toBeDefined()

    const { container, rerender } = render(
      <GuitarChordDiagram
        displaySymbol="G/B"
        canonicalSymbol={g.symbol}
        voicing={barreVoicing}
        capo={0}
        isBaseFallback
      />,
    )

    expect(container.querySelector('[data-slot="chord-barre"]')).toBeInTheDocument()
    expect(container.querySelector('[data-slot="chord-fret-label"]')).toHaveTextContent('Tr. 3')
    expect(
      screen.getByRole('img', {
        name: /desde traste 3, digitación base de G/,
      }),
    ).toBeInTheDocument()

    rerender(
      <GuitarChordDiagram
        displaySymbol="G/B"
        canonicalSymbol={g.symbol}
        voicing={barreVoicing}
        capo={2}
        transposedSymbol="A/C#"
        isBaseFallback
      />,
    )

    expect(container.querySelector('[data-slot="chord-capo-bar"]')).not.toBeInTheDocument()
    expect(container.querySelector('[data-slot="chord-fret-label"]')).toHaveTextContent('Tr. 5')
  })

  it('keeps the exact same uniform viewBox when a 5-fret stretch voicing uses 5 fret rows', () => {
    const fAdd9 = resolveChordDiagram('Fadd9').definition!
    const stretchVoicing = fAdd9.voicings.find(
      (v) => Math.max(...v.frets) - v.baseFret >= 4,
    )!
    expect(stretchVoicing).toBeDefined()

    render(
      <GuitarChordDiagram
        displaySymbol="Fadd9"
        canonicalSymbol={fAdd9.symbol}
        voicing={stretchVoicing}
        capo={0}
      />,
    )

    const svg = screen.getByRole('img', { name: /Fadd9/ })
    expect(svg).toHaveAttribute('viewBox', '0 0 120 144')
    expect(svg).toHaveAttribute('data-fret-rows', '5')
  })
})
