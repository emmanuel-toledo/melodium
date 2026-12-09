import { Guitar, Piano } from 'lucide-react'
import type { InstrumentId } from '@/shared/types/music.type'

export interface InstrumentIconProps {
  instrument: InstrumentId
  className?: string
}

/** Pure decorative icon selector for supported Melodium instruments (`Spec 008`, `Spec 009 FR-2`). */
export function InstrumentIcon({ instrument, className }: InstrumentIconProps) {
  if (instrument === 'piano') {
    return <Piano aria-hidden="true" className={className} />
  }
  return <Guitar aria-hidden="true" className={className} />
}
