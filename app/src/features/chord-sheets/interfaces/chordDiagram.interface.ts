import type { MajorMusicalKey } from '../types/chordSheet.type'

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

export interface ChordQualityOption {
  id: ChordQualityId
  suffix: string
  label: string
}

export interface ChordBarre {
  /** Fret relative to nut/capo (within `baseFret..baseFret + 4`). */
  fret: number
  /** String index 0 (Low E / 6th) .. 5 (High e / 1st). */
  fromString: number
  /** String index 0 (Low E / 6th) .. 5 (High e / 1st). */
  toString: number
  finger: 1 | 2 | 3 | 4
}

export interface GuitarChordVoicing {
  /**
   * 6 strings ordered Low E (6th) → High e (1st).
   * `-1` = muted (`X`), `0` = open (`O`), `>= 1` = fret relative to nut/capo.
   */
  frets: readonly [number, number, number, number, number, number]
  /** Finger per string (`0` = open/muted, `1..4` = index..pinky). */
  fingers: readonly [number, number, number, number, number, number]
  /** Starting fret of the visible fret window relative to nut/capo (`1` for open shapes). */
  baseFret: number
  barres?: readonly ChordBarre[]
  label: string
}

/** Backwards-compatible alias for guitar fretboard voicings. */
export type ChordVoicing = GuitarChordVoicing

/** Piano finger index: `1` (thumb) .. `5` (pinky). */
export type PianoFinger = 1 | 2 | 3 | 4 | 5

/** Hand assignment per pressed piano key (`left` for slash bass, `right` for upper chord). */
export type PianoHand = 'left' | 'right'

/**
 * Piano keyboard voicing represented in chromatic semitone offsets
 * inside a standard 2-octave `C–B` keyboard window (`0 = C` .. `23 = B`).
 */
export interface PianoChordVoicing {
  /** Strictly ascending chromatic key indices (`0..23`). */
  readonly keys: readonly number[]
  /** Suggested piano finger (`1..5`) aligned 1:1 with `keys`. */
  readonly fingers: readonly PianoFinger[]
  /** Hand assignment aligned 1:1 with `keys` (`'right'` for standard chords; `'left'` at index `0` for slash chords). */
  readonly hands: readonly PianoHand[]
  /** Chromatic key index (`0..23`) of the chord root tone inside `keys`. */
  readonly rootKey: number
  /** Lowest chromatic key index (`0..11`) when rendering a slash bass note (e.g., `B` in `G/B`). */
  readonly bassKey?: number
  /** Canonical `#` ascending note labels aligned 1:1 with `keys` (e.g., `['C', 'E', 'G']`, `['B', 'D', 'G', 'B']`). */
  readonly notes: readonly string[]
  /** Spanish voicing / inversion label (e.g., `'Posición fundamental'`, `'1ª inversión'`, `'Bajo en B'`). */
  readonly label: string
}

export interface GuitarChordDefinition {
  readonly instrument: 'guitar'
  /** Canonical sharp notation (e.g. `'C'`, `'Am'`, `'F#m7'`, `'A#'`). */
  readonly symbol: string
  readonly root: MajorMusicalKey
  readonly quality: ChordQualityId
  readonly voicings: readonly GuitarChordVoicing[]
}

export interface PianoChordDefinition {
  readonly instrument: 'piano'
  /** Canonical sharp notation (e.g. `'C'`, `'Am'`, `'F#m7'`, `'G/B'`). */
  readonly symbol: string
  readonly root: MajorMusicalKey
  readonly quality: ChordQualityId
  readonly voicings: readonly PianoChordVoicing[]
}

export type ChordDefinition = GuitarChordDefinition | PianoChordDefinition

export interface ResolvedChordDiagram<
  TDef extends ChordDefinition = ChordDefinition,
> {
  readonly definition: TDef | null
  /** True when a guitar slash chord (e.g. `G/B`) falls back to its base chord voicing (`G`). */
  readonly isBaseFallback: boolean
}

export interface UsedChordItem {
  /** Written chord symbol as authored by the musician (Unicode accidentals normalized). */
  symbol: string
  resolved: ResolvedChordDiagram
}

export interface ChordLibraryFilterState {
  query: string
  root: ChordRootFilter
  quality: ChordQualityFilter
}
