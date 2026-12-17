import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { InstrumentIcon } from '@/shared/components/ui/InstrumentIcon'

describe('InstrumentIcon', () => {
  it('renders decorative SVG icon for guitar with default aria-hidden and custom className', () => {
    const { container } = render(
      <InstrumentIcon instrument="guitar" className="size-5 text-primary" />,
    )
    const svg = container.querySelector('svg')
    expect(svg).toBeInTheDocument()
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg).toHaveClass('size-5', 'text-primary')
  })

  it('renders decorative SVG icon for piano with distinct geometry', () => {
    const { container: guitarContainer } = render(
      <InstrumentIcon instrument="guitar" />,
    )
    const { container: pianoContainer } = render(
      <InstrumentIcon instrument="piano" className="size-4" />,
    )

    const pianoSvg = pianoContainer.querySelector('svg')
    expect(pianoSvg).toBeInTheDocument()
    expect(pianoSvg).toHaveAttribute('aria-hidden', 'true')
    expect(pianoSvg).toHaveClass('size-4')
    expect(pianoSvg?.innerHTML).not.toBe(
      guitarContainer.querySelector('svg')?.innerHTML,
    )
  })
})
