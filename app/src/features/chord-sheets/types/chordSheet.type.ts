import type { ReaderFontScale } from '@/shared/constants/preferences'

export type CompositionType = 'chord-sheet'

export type InstrumentId = 'guitar' | 'piano'

export type MajorMusicalKey =
  | 'C'
  | 'C#'
  | 'D'
  | 'D#'
  | 'E'
  | 'F'
  | 'F#'
  | 'G'
  | 'G#'
  | 'A'
  | 'A#'
  | 'B'

export type MinorMusicalKey =
  | 'Cm'
  | 'C#m'
  | 'Dm'
  | 'D#m'
  | 'Em'
  | 'Fm'
  | 'F#m'
  | 'Gm'
  | 'G#m'
  | 'Am'
  | 'A#m'
  | 'Bm'

export type MusicalKey = MajorMusicalKey | MinorMusicalKey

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
