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

export interface ChordVoicing {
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

export interface ChordDefinition {
  /** Canonical sharp notation (e.g. `'C'`, `'Am'`, `'F#m7'`, `'A#'`). */
  symbol: string
  root: MajorMusicalKey
  quality: ChordQualityId
  voicings: readonly ChordVoicing[]
}

export interface ResolvedChordDiagram {
  definition: ChordDefinition | null
  /** True when a slash chord (e.g. `G/B`) falls back to its base chord voicing (`G`). */
  isBaseFallback: boolean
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
