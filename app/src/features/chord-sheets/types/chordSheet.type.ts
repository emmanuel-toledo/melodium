import type { ReaderFontScale } from '@/shared/constants/preferences'
import type {
  InstrumentId,
  MajorMusicalKey,
  MinorMusicalKey,
  MusicalKey,
} from '@/shared/types/music.type'

export type { InstrumentId, MajorMusicalKey, MinorMusicalKey, MusicalKey }

export type CompositionType = 'chord-sheet'

/** Sentinel `'none'` avoids empty-string Radix `<SelectItem>` runtime errors (D24). */
export type ChordSheetKeySelectValue = 'none' | MusicalKey

export type ChordSheetInstrumentFilter = 'all' | InstrumentId

export type ChordSheetKeyFilter = 'all' | 'none' | MusicalKey

export type ChordSheetSortColumn =
  | 'name'
  | 'instrument'
  | 'key'
  | 'tempo'
  | 'capo'
  | 'updated'

export type ChordSheetSortDirection = 'asc' | 'desc'

export type ChordSheetSort =
  | 'updated-desc'
  | 'updated-asc'
  | 'name-asc'
  | 'name-desc'
  | 'instrument-asc'
  | 'instrument-desc'
  | 'key-asc'
  | 'key-desc'
  | 'tempo-asc'
  | 'tempo-desc'
  | 'capo-asc'
  | 'capo-desc'

export type ChordSheetFormMode = 'create' | 'edit'

export type ChordSheetReaderFontScale = ReaderFontScale
