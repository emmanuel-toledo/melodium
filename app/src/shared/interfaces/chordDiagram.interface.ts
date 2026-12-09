import type {
  ChordQualityFilter,
  ChordQualityId,
  ChordRootFilter,
  InstrumentDiagramAspect,
  InstrumentId,
  MajorMusicalKey,
  PianoFinger,
  PianoHand,
} from '@/shared/types/music.type'

export interface InstrumentVoicingUnitLabel {
  readonly singular: string
  readonly plural: string
}

/**
 * Capability and UI descriptor registered per supported Melodium instrument (`Spec 009 FR-2`).
 * Drives selectors, grid density, contextual controls, and modal labels without instrument branching.
 */
export interface InstrumentMetadata {
  readonly id: InstrumentId
  readonly label: string
  readonly shortDescription: string
  readonly supportsCapo: boolean
  readonly supportsLeftHanded: boolean
  readonly diagramAspect: InstrumentDiagramAspect
  readonly voicingUnitLabel: InstrumentVoicingUnitLabel
  readonly modalDescription: (symbol: string) => string
}

export interface ChordQualityOption {
  readonly id: ChordQualityId
  readonly suffix: string
  readonly label: string
  /** Semitone offsets aligned 1:1 with `formulaLabels` in harmonic degree order (`Spec 009 FR-6`). */
  readonly theoryIntervals: readonly number[]
  /** Degree notation aligned 1:1 with `theoryIntervals` (e.g. `['1', '3', '5', '9']`). */
  readonly formulaLabels: readonly string[]
  /** Spanish quality suffix for full chord names (e.g. `'mayor'`, `'menor 7'`). */
  readonly spanishName: string
}

export interface ChordTheoryInterval {
  readonly degree: string
  readonly semitone: number
  readonly note: MajorMusicalKey
  readonly spanishName: string
  readonly isRoot: boolean
}

export interface ChordTheorySlashBass {
  /** Written bass symbol preserving flat spelling when typed (e.g. `'Bb'`, `'B'`). */
  readonly displayNote: string
  /** Canonical sharp-notation bass pitch class (e.g. `'A#'`, `'B'`). */
  readonly canonicalNote: MajorMusicalKey
  /** Spanish bass note name preserving flat spelling (e.g. `'Si♭'`, `'Si'`). */
  readonly spanishNoteName: string
  /** Matching chord degree label (e.g. `'3'`, `'5'`) when the bass is a chord tone, or `null` for an external bass. */
  readonly matchingDegree: string | null
}

export interface ChordTheoryInfo {
  readonly displaySymbol: string
  readonly canonicalSymbol: string
  readonly isEnharmonicAlias: boolean
  readonly root: MajorMusicalKey
  readonly quality: ChordQualityId
  readonly spanishFullName: string
  readonly notes: readonly MajorMusicalKey[]
  readonly intervals: readonly ChordTheoryInterval[]
  readonly slashBass: ChordTheorySlashBass | null
}

export interface ChordBarre {
  /** Fret relative to nut/capo (within `baseFret..baseFret + 4`). */
  readonly fret: number
  /** String index 0 (Low E / 6th) .. 5 (High e / 1st). */
  readonly fromString: number
  /** String index 0 (Low E / 6th) .. 5 (High e / 1st). */
  readonly toString: number
  readonly finger: 1 | 2 | 3 | 4
}

export interface GuitarChordVoicing {
  /**
   * 6 strings ordered Low E (6th) → High e (1st).
   * `-1` = muted (`X`), `0` = open (`O`), `>= 1` = fret relative to nut/capo.
   */
  readonly frets: readonly [number, number, number, number, number, number]
  /** Finger per string (`0` = open/muted, `1..4` = index..pinky). */
  readonly fingers: readonly [number, number, number, number, number, number]
  /** Starting fret of the visible fret window relative to nut/capo (`1` for open shapes). */
  readonly baseFret: number
  readonly barres?: readonly ChordBarre[]
  readonly label: string
}

/** Backwards-compatible alias for guitar fretboard voicings. */
export type ChordVoicing = GuitarChordVoicing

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

export interface ChordLibraryFilterState {
  query: string
  root: ChordRootFilter
  quality: ChordQualityFilter
}

/** Displayable card item returned by `searchChordLibrary` (`Spec 009 FR-4`). */
export interface ChordLibraryCardItem {
  /** Written/display symbol (preserves flat search spelling like `'Bb'` or slash `'Bb/D'`). */
  readonly displaySymbol: string
  /** Canonical catalog symbol (e.g., `'A#'`, `'G/B'`). */
  readonly canonicalSymbol: string
  /** Canonical equivalence cue shown when `displaySymbol` uses flat spelling (e.g., `'A#'`). */
  readonly equivalentSymbol?: string
  readonly definition: ChordDefinition
  readonly isBaseFallback: boolean
  readonly isDynamicSlash: boolean
}

export interface ChordLibrarySearchResult {
  readonly items: readonly ChordLibraryCardItem[]
  readonly isDynamicSlashResult: boolean
  /** Populated when a valid slash query is excluded solely by active `root` or `quality` filters. */
  readonly hiddenSlashMatch: ChordLibraryCardItem | null
}
