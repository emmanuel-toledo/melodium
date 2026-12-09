import { INSTRUMENT_REGISTRY } from '@/shared/constants/instruments'
import type { InstrumentMetadata } from '@/shared/interfaces/chordDiagram.interface'
import type { InstrumentId } from '@/shared/types/music.type'

/** Pure metadata lookup helper for any registered Melodium instrument (`Spec 009 FR-2`). */
export function getInstrumentMetadata(
  instrument: InstrumentId,
): InstrumentMetadata {
  return INSTRUMENT_REGISTRY[instrument]
}

/** Formats an `InstrumentId` into its Spanish display label (`Guitarra`, `Piano`, ...). */
export function formatInstrument(instrument: InstrumentId): string {
  return INSTRUMENT_REGISTRY[instrument].label
}
