export type CompositionType = 'chord-sheet'

export type InstrumentId = 'guitar'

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

export type ChordSheetKeyFilter = 'all' | 'none' | MusicalKey

export type ChordSheetSort =
  | 'created-desc'
  | 'created-asc'
  | 'name-asc'
  | 'name-desc'

export type ChordSheetFormMode = 'create' | 'edit'
