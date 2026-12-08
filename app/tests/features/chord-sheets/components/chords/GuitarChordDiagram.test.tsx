import { render, screen } from '@testing-library/react'
import { axe } from 'jest-axe'
import { beforeEach, describe, expect, it } from 'vitest'
import { ChordDiagramCard } from '@/features/chord-sheets/components/chords/ChordDiagramCard'
import { GuitarChordDiagram } from '@/features/chord-sheets/components/chords/GuitarChordDiagram'
import { resolveChordDiagram } from '@/features/chord-sheets/utils/chordCatalog'
import {
  DEFAULT_PREFERENCES,
  usePreferencesStore,
} from '@/shared/stores/preferences.store'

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

  describe('left-handed mirroring (Spec 007 FR-6 / EC-16)', () => {
    beforeEach(() => {
      usePreferencesStore.setState({ ...DEFAULT_PREFERENCES })
    })

    it('mirrors string positions, gauge taper, finger dots, and partial barre with positive width while keeping text upright', async () => {
      const bm = resolveChordDiagram('Bm').definition!
      const barreVoicing = bm.voicings.find(
        (v) => v.barres && v.barres.length > 0,
      )!
      expect(barreVoicing).toBeDefined()

      const { container } = render(
        <GuitarChordDiagram
          displaySymbol="Bm"
          canonicalSymbol={bm.symbol}
          voicing={barreVoicing}
          capo={2}
          transposedSymbol="C#m"
          leftHanded
        />,
      )

      const svg = screen.getByRole('img', {
        name: /Diagrama de guitarra para Bm .*, vista para zurdos$/,
      })
      expect(svg).toHaveAttribute('data-left-handed', 'true')

      // Partial barre rect must have strictly positive width after mirroring
      const barreRect = container.querySelector(
        '[data-slot="chord-barre"] rect',
      )
      expect(barreRect).toBeInTheDocument()
      expect(Number(barreRect?.getAttribute('width'))).toBeGreaterThan(0)

      // Thickest string (Low E6, 1.45px) moves to rightmost column (x = 106)
      const verticalStrings = Array.from(
        container.querySelectorAll('line'),
      ).filter((line) => line.getAttribute('x1') === line.getAttribute('x2'))
      const thickest = verticalStrings.find(
        (line) => line.getAttribute('stroke-width') === '1.45',
      )
      const thinnest = verticalStrings.find(
        (line) => line.getAttribute('stroke-width') === '0.85',
      )
      expect(Number(thickest?.getAttribute('x1'))).toBe(106)
      expect(Number(thinnest?.getAttribute('x1'))).toBe(26)

      expect(await axe(container)).toHaveNoViolations()
    })

    it('ChordDiagramCard reads leftHandedChords from usePreferencesStore and supports explicit prop override', () => {
      const c = resolveChordDiagram('C').definition!
      usePreferencesStore.setState({ leftHandedChords: true })

      const { rerender } = render(
        <ChordDiagramCard
          displaySymbol="C"
          definition={c}
          capo={0}
          voicingIndex={0}
        />,
      )
      expect(screen.getByRole('img')).toHaveAttribute(
        'data-left-handed',
        'true',
      )

      rerender(
        <ChordDiagramCard
          displaySymbol="C"
          definition={c}
          capo={0}
          voicingIndex={0}
          leftHanded={false}
        />,
      )
      expect(screen.getByRole('img')).toHaveAttribute(
        'data-left-handed',
        'false',
      )
    })
  })
})
