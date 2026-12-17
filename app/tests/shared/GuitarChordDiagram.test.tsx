import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ChordDiagramCard } from '@/shared/components/ui/ChordDiagramCard'
import { GuitarChordDiagram } from '@/shared/components/ui/GuitarChordDiagram'
import {
  DEFAULT_PREFERENCES,
  usePreferencesStore,
} from '@/shared/stores/preferences.store'
import { resolveChordDiagram } from '@/shared/utils/chordCatalog'

describe('GuitarChordDiagram & ChordDiagramCard', () => {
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
    expect(
      container.querySelector('[data-slot="chord-nut-bar"]'),
    ).toBeInTheDocument()
    expect(
      container.querySelector('[data-slot="chord-capo-bar"]'),
    ).not.toBeInTheDocument()
    expect(
      container.querySelector('[data-slot="chord-fret-label"]'),
    ).not.toBeInTheDocument()
    expect(
      container.querySelectorAll('[data-slot="chord-finger-dot"]'),
    ).toHaveLength(3)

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
    expect(
      container.querySelector('[data-slot="chord-nut-bar"]'),
    ).not.toBeInTheDocument()
    expect(
      container.querySelector('[data-slot="chord-capo-bar"]'),
    ).toHaveTextContent('Capo 2')
    expect(
      container.querySelector('[data-slot="chord-fret-label"]'),
    ).not.toBeInTheDocument()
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

    expect(
      container.querySelector('[data-slot="chord-barre"]'),
    ).toBeInTheDocument()
    expect(
      container.querySelector('[data-slot="chord-fret-label"]'),
    ).toHaveTextContent('Tr. 3')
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

    expect(
      container.querySelector('[data-slot="chord-capo-bar"]'),
    ).not.toBeInTheDocument()
    expect(
      container.querySelector('[data-slot="chord-fret-label"]'),
    ).toHaveTextContent('Tr. 5')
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

  it('sanitizes non-finite and negative capo values to 0 without rendering NaN or broken bars', () => {
    const g = resolveChordDiagram('G').definition!
    for (const badCapo of [Number.NaN, Number.POSITIVE_INFINITY, -2]) {
      const { container, unmount } = render(
        <GuitarChordDiagram
          displaySymbol="G"
          canonicalSymbol={g.symbol}
          voicing={g.voicings[0]}
          capo={badCapo}
        />,
      )

      const svg = screen.getByRole('img', {
        name: /Diagrama de guitarra para G \(Abierta\)$/,
      })
      expect(svg.getAttribute('aria-label')).not.toContain('NaN')
      expect(
        container.querySelector('[data-slot="chord-nut-bar"]'),
      ).toBeInTheDocument()
      expect(
        container.querySelector('[data-slot="chord-capo-bar"]'),
      ).not.toBeInTheDocument()
      unmount()
    }
  })

  describe('left-handed mirroring & ChordDiagramCard controls', () => {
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

      const barreRect = container.querySelector(
        '[data-slot="chord-barre"] rect',
      )
      expect(barreRect).toBeInTheDocument()
      expect(Number(barreRect?.getAttribute('width'))).toBeGreaterThan(0)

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

    it('renders strictly sibling Play, Inspect, Voicing, and Insertar buttons, scopes disabled solely to Insertar, and passes jest-axe', async () => {
      const user = userEvent.setup()
      const onInspect = vi.fn()
      const onPlayAudio = vi.fn()
      const onVoicingChange = vi.fn()
      const onInsert = vi.fn()
      const def = resolveChordDiagram('Bb').definition!

      const { container, rerender } = render(
        <ChordDiagramCard
          displaySymbol="Bb"
          equivalentSymbol="A#"
          badgeText="Bajo invertido"
          definition={def}
          capo={0}
          voicingIndex={0}
          showVoicingLabel
          onVoicingChange={onVoicingChange}
          onInspect={onInspect}
          onPlayAudio={onPlayAudio}
          onInsert={onInsert}
          isPlaying={false}
          disabled
        />,
      )

      // Zero nested buttons inside any button
      const buttons = container.querySelectorAll('button')
      for (const btn of buttons) {
        expect(btn.querySelector('button')).toBeNull()
      }

      expect(screen.getByText('= A#')).toBeInTheDocument()
      expect(screen.getByText('Bajo invertido')).toBeInTheDocument()
      expect(
        container.querySelector('[data-slot="guitar-voicing-label"]'),
      ).toHaveTextContent(def.voicings[0].label)

      // disabled=true disables ONLY Insertar, never Play or Voicing cycling (EC-8)
      const playButton = screen.getByRole('button', {
        name: /Escuchar acorde Bb/,
      })
      expect(playButton).not.toBeDisabled()
      expect(playButton).toHaveAttribute('aria-pressed', 'false')
      await user.click(playButton)
      expect(onPlayAudio).toHaveBeenCalledTimes(1)

      const inspectButton = screen.getByRole('button', {
        name: /Ver detalles y todas las posiciones de Bb/,
      })
      await user.click(inspectButton)
      expect(onInspect).toHaveBeenCalledTimes(1)
      expect(onInspect).toHaveBeenCalledWith(inspectButton)

      await user.click(
        screen.getByRole('button', { name: 'Siguiente posición de Bb' }),
      )
      expect(onVoicingChange).toHaveBeenCalledWith(1)

      const insertButton = screen.getByRole('button', {
        name: 'Insertar acorde Bb',
      })
      expect(insertButton).toBeDisabled()

      // Active playing state switches to Detener with aria-pressed="true"
      rerender(
        <ChordDiagramCard
          displaySymbol="Bb"
          definition={def}
          capo={0}
          voicingIndex={0}
          onPlayAudio={onPlayAudio}
          isPlaying
        />,
      )
      expect(
        screen.getByRole('button', { name: 'Detener audio del acorde Bb' }),
      ).toHaveAttribute('aria-pressed', 'true')

      expect(await axe(container)).toHaveNoViolations()
    })

    it('omits Play, Inspect, and bogus "Suena como" when definition is null and symbol is unparseable', async () => {
      const { container } = render(
        <ChordDiagramCard
          displaySymbol="???"
          definition={null}
          capo={2}
          voicingIndex={0}
          onPlayAudio={vi.fn()}
          onInspect={vi.fn()}
        />,
      )

      expect(screen.getByText('Diagrama no disponible')).toBeInTheDocument()
      expect(screen.queryByText(/Suena como/)).not.toBeInTheDocument()
      expect(
        container.querySelector('[data-slot="chord-audio-button"]'),
      ).toBeNull()
      expect(
        container.querySelector('[data-slot="chord-inspect-button"]'),
      ).toBeNull()
      expect(await axe(container)).toHaveNoViolations()
    })

    it('renders Capo > 0 "Suena como" cue and Guitar base-fallback label when capo > 0 & isBaseFallback', async () => {
      const def = resolveChordDiagram('G/B', 'guitar')
      const { container } = render(
        <ChordDiagramCard
          displaySymbol="G/B"
          definition={def.definition}
          isBaseFallback={def.isBaseFallback}
          capo={2}
          voicingIndex={0}
        />,
      )

      expect(screen.getByText('Suena como A/C#')).toBeInTheDocument()
      expect(screen.getByText('Digitación base')).toBeInTheDocument()
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
