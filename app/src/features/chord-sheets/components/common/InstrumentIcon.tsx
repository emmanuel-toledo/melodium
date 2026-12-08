import { Guitar, Piano } from 'lucide-react'
import type { InstrumentId } from '../../types/chordSheet.type'

export interface InstrumentIconProps {
  instrument: InstrumentId
  className?: string
}

/** Pure decorative icon selector for supported Melodium chord-sheet instruments. */
export function InstrumentIcon({ instrument, className }: InstrumentIconProps) {
  if (instrument === 'piano') {
    return <Piano aria-hidden="true" className={className} />
  }
  return <Guitar aria-hidden="true" className={className} />
}
