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

export type ChordQualityId =
  | 'major'
  | 'minor'
  | '7'
  | 'maj7'
  | 'm7'
  | 'sus2'
  | 'sus4'
  | 'dim'
  | 'aug'
  | 'add9'
  | '5'

export type ChordRootFilter = 'all' | MajorMusicalKey
export type ChordQualityFilter = 'all' | ChordQualityId

/** Piano finger index: `1` (thumb) .. `5` (pinky). */
export type PianoFinger = 1 | 2 | 3 | 4 | 5

/** Hand assignment per pressed piano key (`left` for slash bass, `right` for upper chord). */
export type PianoHand = 'left' | 'right'

/** Playback mode for Web Audio chord previews (`Spec 009 FR-8`). */
export type ChordPlaybackMode = 'strum' | 'arpeggio'

/** Visual diagram aspect driving responsive grid density and modal sizing (`Spec 009 FR-2`). */
export type InstrumentDiagramAspect = 'portrait' | 'landscape'
