import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { describe, expect, it, vi } from 'vitest'
import { ChordDiagramCard } from '@/shared/components/ui/ChordDiagramCard'
import { PianoChordDiagram } from '@/shared/components/ui/PianoChordDiagram'
import { resolveChordDiagram } from '@/shared/utils/chordCatalog'

function getPianoVoicing(symbol: string, index = 0) {
  const resolved = resolveChordDiagram(symbol, 'piano')
  if (!resolved.definition || resolved.definition.instrument !== 'piano') {
    throw new Error(`Expected piano chord definition for ${symbol}`)
  }
  return {
    definition: resolved.definition,
    voicing: resolved.definition.voicings[index],
  }
}

describe('PianoChordDiagram & Piano ChordDiagramCard (Spec 008 / Spec 009)', () => {
  it('renders 2-octave SVG (14 white, 10 black keys), upright 1–5 fingerings, concentric root halo, canonical note strip, Spanish aria-label, and passes jest-axe', async () => {
    const { voicing } = getPianoVoicing('C', 0)
    const { container } = render(
      <PianoChordDiagram displaySymbol="C" voicing={voicing} />,
    )

    const svg = screen.getByRole('img', {
      name: 'Diagrama de piano para C (Posición fundamental): mano derecha, C con dedo 1, E con dedo 3, G con dedo 5',
    })
    expect(svg).toHaveAttribute('viewBox', '0 0 168 84')
    expect(svg).toHaveAttribute('data-keys', '0,4,7')
    expect(svg).toHaveAttribute('data-fingers', '1,3,5')
    expect(svg).toHaveAttribute('data-root-key', '0')
    expect(svg).not.toHaveAttribute('data-bass-key')

    expect(
      container.querySelectorAll('[data-slot="piano-white-key"]'),
    ).toHaveLength(14)
    expect(
      container.querySelectorAll('[data-slot="piano-black-key"]'),
    ).toHaveLength(10)

    const rootMarker = container.querySelector(
      '[data-slot="piano-root-marker"]',
    ) as SVGGElement
    expect(rootMarker).toBeInTheDocument()
    expect(rootMarker.querySelectorAll('circle')).toHaveLength(2)
    expect(rootMarker.textContent).toBe('1')

    const noteStrip = container.querySelector(
      '[data-slot="piano-note-strip"]',
    ) as HTMLElement
    expect(within(noteStrip).getByText('C')).toHaveAttribute(
      'data-slot',
      'piano-note-root',
    )
    expect(within(noteStrip).getByText('E')).toHaveAttribute(
      'data-slot',
      'piano-note',
    )
    expect(within(noteStrip).getByText('G')).toHaveAttribute(
      'data-slot',
      'piano-note',
    )
    expect(
      container.querySelector('[data-slot="piano-voicing-label"]'),
    ).toHaveTextContent('Posición fundamental')
    expect(
      container.querySelector('[data-slot="piano-slash-hands-hint"]'),
    ).not.toBeInTheDocument()

    expect(await axe(container)).toHaveNoViolations()
  })

  it('renders adjacent white-key markers (Cadd9) and all-black-key markers (F#) cleanly without axe violations', async () => {
    const cAdd9 = getPianoVoicing('Cadd9', 0)
    const fSharp = getPianoVoicing('F#', 0)

    const { container } = render(
      <div>
        <PianoChordDiagram displaySymbol="Cadd9" voicing={cAdd9.voicing} />
        <PianoChordDiagram displaySymbol="F#" voicing={fSharp.voicing} />
      </div>,
    )

    const diagrams = container.querySelectorAll(
      '[data-slot="piano-chord-diagram"]',
    )
    expect(diagrams).toHaveLength(2)
    expect(diagrams[0]).toHaveAttribute('data-fingers', '1,2,3,5')
    expect(diagrams[1]).toHaveAttribute('data-keys', '6,10,13')
    expect(diagrams[1]).toHaveAttribute('data-fingers', '1,3,5')

    const fSharpRoot = diagrams[1].querySelector(
      '[data-slot="piano-root-marker"]',
    ) as SVGGElement
    expect(fSharpRoot).toHaveAttribute('data-key', '6')
    expect(fSharpRoot.querySelectorAll('circle')).toHaveLength(2)

    expect(await axe(container)).toHaveNoViolations()
  })

  it('renders two-hand slash chords on both white bass keys (G/B) and black bass keys (D/F#) with rounded-square MI 5 badge, MI 5 · MD hint, and full two-hand aria-label', async () => {
    const gb = getPianoVoicing('G/B', 0)
    const dfSharp = getPianoVoicing('D/F#', 0)

    const { container } = render(
      <div>
        <PianoChordDiagram displaySymbol="G/B" voicing={gb.voicing} />
        <PianoChordDiagram displaySymbol="D/F#" voicing={dfSharp.voicing} />
      </div>,
    )

    expect(
      screen.getByRole('img', {
        name: /Diagrama de piano para G\/B \(Bajo en B\): mano izquierda B con dedo 5; mano derecha D con dedo 1, G con dedo 3, B con dedo 5/,
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('img', {
        name: /Diagrama de piano para D\/F# \(Bajo en F#.*\): mano izquierda F# con dedo 5; mano derecha /,
      }),
    ).toBeInTheDocument()

    const bassMarkers = container.querySelectorAll(
      '[data-slot="piano-bass-marker"]',
    )
    expect(bassMarkers).toHaveLength(2)
    expect(bassMarkers[0]).toHaveAttribute('data-key', '11')
    expect(bassMarkers[0].textContent).toBe('5')
    expect(bassMarkers[1]).toHaveAttribute('data-key', '6')
    expect(bassMarkers[1].textContent).toBe('5')

    expect(bassMarkers[1].querySelector('rect')?.getAttribute('class')).toContain(
      'fill-white',
    )

    expect(screen.getAllByText('MI 5 · MD')).toHaveLength(2)
    expect(
      container.querySelectorAll('[data-slot="piano-note-bass"]'),
    ).toHaveLength(2)

    expect(await axe(container)).toHaveNoViolations()
  })

  it('fits extreme slash-chord bass intervals (C/B and A#maj7/B) cleanly within the 24-semitone 2-octave keyboard', async () => {
    const cb = getPianoVoicing('C/B', 0)
    const aSharpMaj7B = getPianoVoicing('A#maj7/B', 0)

    const { container } = render(
      <div>
        <PianoChordDiagram displaySymbol="C/B" voicing={cb.voicing} />
        <PianoChordDiagram
          displaySymbol="A#maj7/B"
          voicing={aSharpMaj7B.voicing}
        />
      </div>,
    )

    expect(cb.voicing.bassKey).toBe(11)
    expect(Math.max(...cb.voicing.keys)).toBeLessThanOrEqual(23)
    expect(aSharpMaj7B.voicing.bassKey).toBe(11)
    expect(Math.max(...aSharpMaj7B.voicing.keys)).toBeLessThanOrEqual(23)
    expect(await axe(container)).toHaveNoViolations()
  })

  it('ChordDiagramCard dispatches PianoChordDiagram, ignores leftHandedChords, suppresses capo hints, supports Play/Inspect/Insertar, and cycles inversions', async () => {
    const user = userEvent.setup()
    const onInsert = vi.fn()
    const onVoicingChange = vi.fn()
    const onPlayAudio = vi.fn()
    const onInspect = vi.fn()
    const { definition } = getPianoVoicing('G', 0)

    const { container } = render(
      <ChordDiagramCard
        displaySymbol="G"
        definition={definition}
        instrument="piano"
        capo={7}
        leftHanded
        voicingIndex={0}
        onVoicingChange={onVoicingChange}
        onInsert={onInsert}
        onPlayAudio={onPlayAudio}
        onInspect={onInspect}
      />,
    )

    const svg = container.querySelector(
      '[data-slot="piano-chord-diagram"]',
    ) as SVGSVGElement
    expect(svg).toBeInTheDocument()
    expect(svg).not.toHaveAttribute('data-handedness')
    expect(svg.querySelector('g[transform*="scale(-1"]')).toBeNull()
    expect(screen.queryByText(/Capo/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Suena como/)).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: /Escuchar acorde G/ }),
    )
    expect(onPlayAudio).toHaveBeenCalledTimes(1)

    await user.click(
      screen.getByRole('button', {
        name: /Ver detalles y todas las inversiones de G/,
      }),
    )
    expect(onInspect).toHaveBeenCalledTimes(1)

    expect(screen.getByText('1/3')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Siguiente posición de G' }),
    )
    expect(onVoicingChange).toHaveBeenCalledWith(1)

    await user.click(screen.getByRole('button', { name: 'Insertar acorde G' }))
    expect(onInsert).toHaveBeenCalledWith('G')

    expect(await axe(container)).toHaveNoViolations()
  })
})
