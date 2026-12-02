import type {
  ChordBarre,
  ChordDefinition,
  ChordLibraryFilterState,
  ChordQualityId,
  ChordQualityOption,
  ChordVoicing,
  ResolvedChordDiagram,
} from '../interfaces/chordDiagram.interface'
import type { InstrumentId, MajorMusicalKey } from '../types/chordSheet.type'
import { MAJOR_MUSICAL_KEYS } from './chordSheetConstants'

/** Standard guitar open-string pitch classes (Low E6 → High e1, C = 0). */
export const GUITAR_OPEN_STRINGS_SEMITONES: readonly [
  number,
  number,
  number,
  number,
  number,
  number,
] = [4, 9, 2, 7, 11, 4] as const

export const CHORD_QUALITIES: readonly ChordQualityOption[] = [
  { id: 'major', suffix: '', label: 'Mayor' },
  { id: 'minor', suffix: 'm', label: 'Menor' },
  { id: '7', suffix: '7', label: 'Séptima (7)' },
  { id: 'maj7', suffix: 'maj7', label: 'Mayor 7 (maj7)' },
  { id: 'm7', suffix: 'm7', label: 'Menor 7 (m7)' },
  { id: 'sus2', suffix: 'sus2', label: 'Sus2' },
  { id: 'sus4', suffix: 'sus4', label: 'Sus4' },
  { id: 'dim', suffix: 'dim', label: 'Disminuido (dim)' },
  { id: 'aug', suffix: 'aug', label: 'Aumentado (aug)' },
  { id: 'add9', suffix: 'add9', label: 'Add9' },
  { id: '5', suffix: '5', label: 'Quinta (5)' },
] as const

const QUALITY_SUFFIX: Record<ChordQualityId, string> = {
  major: '',
  minor: 'm',
  '7': '7',
  maj7: 'maj7',
  m7: 'm7',
  sus2: 'sus2',
  sus4: 'sus4',
  dim: 'dim',
  aug: 'aug',
  add9: 'add9',
  '5': '5',
}

const NOTE_TO_SEMITONE: Record<string, number> = {
  C: 0,
  'B#': 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  Fb: 4,
  F: 5,
  'E#': 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
  Cb: 11,
}

type SixTuple = readonly [number, number, number, number, number, number]

interface MovableTemplate {
  /** Semitone of root when shift === 0 (e.g. E = 4, A = 9, D = 2, C = 0). */
  baseRootSemitone: number
  /** Fret offsets relative to shift (negative = muted). */
  frets: SixTuple
  fingers: SixTuple
  /** Barres relative to shift (applied when shifted > 0 or always if specified). */
  barres?: readonly ChordBarre[]
  label: string
  /** Optional minimum positive shift (e.g. 1 so shifted barre never drops to fret 0). */
  minShift?: number
}

function computeBaseFret(frets: SixTuple): number {
  const positive = frets.filter((f) => f > 0)
  if (positive.length === 0) return 1
  const minFret = Math.min(...positive)
  const maxFret = Math.max(...positive)
  const hasOpen = frets.some((f) => f === 0)
  if (hasOpen && maxFret <= 5) return 1
  if (minFret <= 1 && maxFret <= 4) return 1
  return minFret
}

function buildMovableVoicing(
  template: MovableTemplate,
  targetSemitone: number,
): ChordVoicing {
  const minShift = template.minShift ?? 1
  let shift = (targetSemitone - template.baseRootSemitone + 12) % 12
  if (shift < minShift) shift += 12

  const shiftedFrets = template.frets.map((f) =>
    f < 0 ? -1 : f + shift,
  ) as unknown as SixTuple

  const barres =
    shift > 0 && template.barres
      ? template.barres.map((b) => ({ ...b, fret: b.fret + shift }))
      : undefined

  return {
    frets: shiftedFrets,
    fingers: template.fingers,
    baseFret: computeBaseFret(shiftedFrets),
    ...(barres ? { barres } : {}),
    label: template.label,
  }
}

/** Curated open-position voicings for natural guitar chords (100% EADGBE verified). */
const OPEN_VOICINGS: Partial<Record<string, readonly ChordVoicing[]>> = {
  // Major
  C: [
    {
      frets: [-1, 3, 2, 0, 1, 0],
      fingers: [0, 3, 2, 0, 1, 0],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  D: [
    {
      frets: [-1, -1, 0, 2, 3, 2],
      fingers: [0, 0, 0, 1, 3, 2],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  E: [
    {
      frets: [0, 2, 2, 1, 0, 0],
      fingers: [0, 2, 3, 1, 0, 0],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  G: [
    {
      frets: [3, 2, 0, 0, 0, 3],
      fingers: [2, 1, 0, 0, 0, 3],
      baseFret: 1,
      label: 'Abierta',
    },
    {
      frets: [3, 2, 0, 0, 3, 3],
      fingers: [2, 1, 0, 0, 3, 4],
      baseFret: 1,
      label: 'Abierta (4 dedos)',
    },
  ],
  A: [
    {
      frets: [-1, 0, 2, 2, 2, 0],
      fingers: [0, 0, 1, 2, 3, 0],
      baseFret: 1,
      label: 'Abierta',
    },
  ],

  // Minor
  Dm: [
    {
      frets: [-1, -1, 0, 2, 3, 1],
      fingers: [0, 0, 0, 2, 3, 1],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  Em: [
    {
      frets: [0, 2, 2, 0, 0, 0],
      fingers: [0, 2, 3, 0, 0, 0],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  Am: [
    {
      frets: [-1, 0, 2, 2, 1, 0],
      fingers: [0, 0, 2, 3, 1, 0],
      baseFret: 1,
      label: 'Abierta',
    },
  ],

  // Dominant 7
  C7: [
    {
      frets: [-1, 3, 2, 3, 1, 0],
      fingers: [0, 3, 2, 4, 1, 0],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  D7: [
    {
      frets: [-1, -1, 0, 2, 1, 2],
      fingers: [0, 0, 0, 2, 1, 3],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  E7: [
    {
      frets: [0, 2, 0, 1, 0, 0],
      fingers: [0, 2, 0, 1, 0, 0],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  G7: [
    {
      frets: [3, 2, 0, 0, 0, 1],
      fingers: [3, 2, 0, 0, 0, 1],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  A7: [
    {
      frets: [-1, 0, 2, 0, 2, 0],
      fingers: [0, 0, 2, 0, 3, 0],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  B7: [
    {
      frets: [-1, 2, 1, 2, 0, 2],
      fingers: [0, 2, 1, 3, 0, 4],
      baseFret: 1,
      label: 'Abierta',
    },
  ],

  // Major 7
  Cmaj7: [
    {
      frets: [-1, 3, 2, 0, 0, 0],
      fingers: [0, 3, 2, 0, 0, 0],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  Dmaj7: [
    {
      frets: [-1, -1, 0, 2, 2, 2],
      fingers: [0, 0, 0, 1, 1, 1],
      baseFret: 1,
      barres: [{ fret: 2, fromString: 3, toString: 5, finger: 1 }],
      label: 'Abierta',
    },
  ],
  Emaj7: [
    {
      frets: [0, 2, 1, 1, 0, 0],
      fingers: [0, 3, 1, 2, 0, 0],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  Fmaj7: [
    {
      frets: [-1, -1, 3, 2, 1, 0],
      fingers: [0, 0, 3, 2, 1, 0],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  Gmaj7: [
    {
      frets: [3, 2, 0, 0, 0, 2],
      fingers: [3, 1, 0, 0, 0, 2],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  Amaj7: [
    {
      frets: [-1, 0, 2, 1, 2, 0],
      fingers: [0, 0, 2, 1, 3, 0],
      baseFret: 1,
      label: 'Abierta',
    },
  ],

  // Minor 7
  Dm7: [
    {
      frets: [-1, -1, 0, 2, 1, 1],
      fingers: [0, 0, 0, 2, 1, 1],
      baseFret: 1,
      barres: [{ fret: 1, fromString: 4, toString: 5, finger: 1 }],
      label: 'Abierta',
    },
  ],
  Em7: [
    {
      frets: [0, 2, 0, 0, 0, 0],
      fingers: [0, 2, 0, 0, 0, 0],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  Am7: [
    {
      frets: [-1, 0, 2, 0, 1, 0],
      fingers: [0, 0, 2, 0, 1, 0],
      baseFret: 1,
      label: 'Abierta',
    },
  ],

  // Sus2
  Csus2: [
    {
      frets: [-1, 3, 0, 0, 1, 3],
      fingers: [0, 3, 0, 0, 1, 4],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  Dsus2: [
    {
      frets: [-1, -1, 0, 2, 3, 0],
      fingers: [0, 0, 0, 1, 3, 0],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  Esus2: [
    {
      frets: [0, 2, 4, 4, 0, 0],
      fingers: [0, 1, 3, 4, 0, 0],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  Gsus2: [
    {
      frets: [3, 0, 0, 0, 3, 3],
      fingers: [2, 0, 0, 0, 3, 4],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  Asus2: [
    {
      frets: [-1, 0, 2, 2, 0, 0],
      fingers: [0, 0, 2, 3, 0, 0],
      baseFret: 1,
      label: 'Abierta',
    },
  ],

  // Sus4
  Csus4: [
    {
      frets: [-1, 3, 3, 0, 1, 1],
      fingers: [0, 3, 4, 0, 1, 1],
      baseFret: 1,
      barres: [{ fret: 1, fromString: 4, toString: 5, finger: 1 }],
      label: 'Abierta',
    },
  ],
  Dsus4: [
    {
      frets: [-1, -1, 0, 2, 3, 3],
      fingers: [0, 0, 0, 1, 3, 4],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  Esus4: [
    {
      frets: [0, 2, 2, 2, 0, 0],
      fingers: [0, 2, 3, 4, 0, 0],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  Gsus4: [
    {
      frets: [3, 3, 0, 0, 1, 3],
      fingers: [2, 3, 0, 0, 1, 4],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  Asus4: [
    {
      frets: [-1, 0, 2, 2, 3, 0],
      fingers: [0, 0, 1, 2, 3, 0],
      baseFret: 1,
      label: 'Abierta',
    },
  ],

  // Dim
  Ddim: [
    {
      frets: [-1, -1, 0, 1, 3, 1],
      fingers: [0, 0, 0, 1, 4, 2],
      baseFret: 1,
      label: 'Abierta',
    },
  ],

  // Aug
  Caug: [
    {
      frets: [-1, 3, 2, 1, 1, -1],
      fingers: [0, 4, 3, 1, 1, 0],
      baseFret: 1,
      barres: [{ fret: 1, fromString: 3, toString: 4, finger: 1 }],
      label: 'Abierta',
    },
  ],
  Eaug: [
    {
      frets: [0, 3, 2, 1, 1, 0],
      fingers: [0, 4, 3, 1, 1, 0],
      baseFret: 1,
      barres: [{ fret: 1, fromString: 3, toString: 4, finger: 1 }],
      label: 'Abierta',
    },
  ],

  // Add9
  Cadd9: [
    {
      frets: [-1, 3, 2, 0, 3, 3],
      fingers: [0, 2, 1, 0, 3, 4],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  Eadd9: [
    {
      frets: [0, 2, 4, 1, 0, 0],
      fingers: [0, 2, 4, 1, 0, 0],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  Gadd9: [
    {
      frets: [3, 2, 0, 2, 0, 3],
      fingers: [2, 1, 0, 3, 0, 4],
      baseFret: 1,
      label: 'Abierta',
    },
  ],
  Aadd9: [
    {
      frets: [-1, 0, 2, 4, 2, 0],
      fingers: [0, 0, 1, 4, 2, 0],
      baseFret: 1,
      label: 'Abierta',
    },
  ],

  // Power 5
  E5: [
    {
      frets: [0, 2, 2, -1, -1, -1],
      fingers: [0, 1, 2, 0, 0, 0],
      baseFret: 1,
      label: 'Abierta (6ª cuerda)',
    },
  ],
  A5: [
    {
      frets: [-1, 0, 2, 2, -1, -1],
      fingers: [0, 0, 1, 2, 0, 0],
      baseFret: 1,
      label: 'Abierta (5ª cuerda)',
    },
  ],
  D5: [
    {
      frets: [-1, -1, 0, 2, 3, -1],
      fingers: [0, 0, 0, 1, 3, 0],
      baseFret: 1,
      label: 'Abierta (4ª cuerda)',
    },
  ],
}

/** Movable CAGED / barre templates per quality (2 templates each, 100% EADGBE verified). */
const MOVABLE_TEMPLATES: Record<ChordQualityId, readonly MovableTemplate[]> = {
  major: [
    {
      baseRootSemitone: 4, // E-shape
      frets: [0, 2, 2, 1, 0, 0],
      fingers: [1, 3, 4, 2, 1, 1],
      barres: [{ fret: 0, fromString: 0, toString: 5, finger: 1 }],
      label: 'Cejilla (forma E)',
    },
    {
      baseRootSemitone: 9, // A-shape
      frets: [-1, 0, 2, 2, 2, 0],
      fingers: [0, 1, 2, 3, 4, 1],
      barres: [{ fret: 0, fromString: 1, toString: 5, finger: 1 }],
      label: 'Cejilla (forma A)',
    },
  ],
  minor: [
    {
      baseRootSemitone: 4, // Em-shape
      frets: [0, 2, 2, 0, 0, 0],
      fingers: [1, 3, 4, 1, 1, 1],
      barres: [{ fret: 0, fromString: 0, toString: 5, finger: 1 }],
      label: 'Cejilla (forma Em)',
    },
    {
      baseRootSemitone: 9, // Am-shape
      frets: [-1, 0, 2, 2, 1, 0],
      fingers: [0, 1, 3, 4, 2, 1],
      barres: [{ fret: 0, fromString: 1, toString: 5, finger: 1 }],
      label: 'Cejilla (forma Am)',
    },
  ],
  '7': [
    {
      baseRootSemitone: 4, // E7-shape
      frets: [0, 2, 0, 1, 0, 0],
      fingers: [1, 3, 1, 2, 1, 1],
      barres: [{ fret: 0, fromString: 0, toString: 5, finger: 1 }],
      label: 'Cejilla (forma E7)',
    },
    {
      baseRootSemitone: 9, // A7-shape
      frets: [-1, 0, 2, 0, 2, 0],
      fingers: [0, 1, 3, 1, 4, 1],
      barres: [{ fret: 0, fromString: 1, toString: 5, finger: 1 }],
      label: 'Cejilla (forma A7)',
    },
  ],
  maj7: [
    {
      baseRootSemitone: 9, // Amaj7-shape
      frets: [-1, 0, 2, 1, 2, 0],
      fingers: [0, 1, 3, 2, 4, 1],
      barres: [{ fret: 0, fromString: 1, toString: 5, finger: 1 }],
      label: 'Cejilla (forma Amaj7)',
    },
    {
      baseRootSemitone: 4, // E-root shell maj7 (root, 7, 3, 5)
      frets: [0, -1, 1, 1, 0, -1],
      fingers: [1, 0, 3, 4, 2, 0],
      label: 'Posición móvil (6ª cuerda)',
    },
  ],
  m7: [
    {
      baseRootSemitone: 4, // Em7-shape
      frets: [0, 2, 0, 0, 0, 0],
      fingers: [1, 3, 1, 1, 1, 1],
      barres: [{ fret: 0, fromString: 0, toString: 5, finger: 1 }],
      label: 'Cejilla (forma Em7)',
    },
    {
      baseRootSemitone: 9, // Am7-shape
      frets: [-1, 0, 2, 0, 1, 0],
      fingers: [0, 1, 3, 1, 2, 1],
      barres: [{ fret: 0, fromString: 1, toString: 5, finger: 1 }],
      label: 'Cejilla (forma Am7)',
    },
  ],
  sus2: [
    {
      baseRootSemitone: 9, // Asus2-shape
      frets: [-1, 0, 2, 2, 0, 0],
      fingers: [0, 1, 3, 4, 1, 1],
      barres: [{ fret: 0, fromString: 1, toString: 5, finger: 1 }],
      label: 'Cejilla (forma Asus2)',
    },
    {
      baseRootSemitone: 2, // Dsus2-shape
      frets: [-1, -1, 0, 2, 3, 0],
      fingers: [0, 0, 1, 2, 4, 1],
      barres: [{ fret: 0, fromString: 2, toString: 5, finger: 1 }],
      label: 'Cejilla (forma Dsus2)',
    },
  ],
  sus4: [
    {
      baseRootSemitone: 4, // Esus4-shape
      frets: [0, 2, 2, 2, 0, 0],
      fingers: [1, 2, 3, 4, 1, 1],
      barres: [{ fret: 0, fromString: 0, toString: 5, finger: 1 }],
      label: 'Cejilla (forma Esus4)',
    },
    {
      baseRootSemitone: 9, // Asus4-shape
      frets: [-1, 0, 2, 2, 3, 0],
      fingers: [0, 1, 2, 3, 4, 1],
      barres: [{ fret: 0, fromString: 1, toString: 5, finger: 1 }],
      label: 'Cejilla (forma Asus4)',
    },
  ],
  dim: [
    {
      baseRootSemitone: 9, // A-root dim triad (root, b5, root, b3)
      frets: [-1, 0, 1, 2, 1, -1],
      fingers: [0, 1, 2, 4, 3, 0],
      label: 'Posición móvil (5ª cuerda)',
    },
    {
      baseRootSemitone: 4, // E-root dim triad (root, b5, root, b3)
      frets: [0, 1, 2, 0, -1, -1],
      fingers: [1, 2, 3, 1, 0, 0],
      barres: [{ fret: 0, fromString: 0, toString: 3, finger: 1 }],
      label: 'Posición móvil (6ª cuerda)',
    },
  ],
  aug: [
    {
      baseRootSemitone: 11, // Baug movable shape (A-string root: B, D#, G, B)
      frets: [-1, 2, 1, 0, 0, -1],
      fingers: [0, 4, 3, 1, 1, 0],
      barres: [{ fret: 0, fromString: 3, toString: 4, finger: 1 }],
      label: 'Posición móvil (5ª cuerda)',
    },
    {
      baseRootSemitone: 4, // Eaug compact upper 4 strings (D-string root)
      frets: [-1, -1, 2, 1, 1, 0],
      fingers: [0, 0, 4, 2, 3, 1],
      label: 'Posición móvil (4ª cuerda)',
    },
  ],
  add9: [
    {
      baseRootSemitone: 0, // Cadd9 movable shape (root, 3, 5, 9)
      frets: [-1, 3, 2, 0, 3, -1],
      fingers: [0, 3, 2, 1, 4, 0],
      label: 'Posición móvil (5ª cuerda)',
    },
    {
      baseRootSemitone: 4, // Eadd9 movable 5-fret stretch
      frets: [0, 2, 4, 1, 0, 0],
      fingers: [1, 3, 4, 2, 1, 1],
      barres: [{ fret: 0, fromString: 0, toString: 5, finger: 1 }],
      label: 'Cejilla (forma Eadd9)',
    },
  ],
  '5': [
    {
      baseRootSemitone: 4, // E5 movable
      frets: [0, 2, 2, -1, -1, -1],
      fingers: [1, 3, 4, 0, 0, 0],
      label: 'Power chord (6ª cuerda)',
    },
    {
      baseRootSemitone: 9, // A5 movable
      frets: [-1, 0, 2, 2, -1, -1],
      fingers: [0, 1, 3, 4, 0, 0],
      label: 'Power chord (5ª cuerda)',
    },
  ],
}

function buildGuitarChordCatalog(): readonly ChordDefinition[] {
  const catalog: ChordDefinition[] = []

  for (const root of MAJOR_MUSICAL_KEYS) {
    const rootSemitone = NOTE_TO_SEMITONE[root]

    for (const quality of CHORD_QUALITIES) {
      const symbol = `${root}${QUALITY_SUFFIX[quality.id]}`
      const curatedOpen = OPEN_VOICINGS[symbol] ?? []
      const templates = MOVABLE_TEMPLATES[quality.id]

      const movable = templates
        .map((tpl) => buildMovableVoicing(tpl, rootSemitone))
        .sort((a, b) => a.baseFret - b.baseFret)

      // Keep open shapes first, followed by distinct movable voicings (up to 3 total)
      const voicings: ChordVoicing[] = [...curatedOpen]
      for (const candidate of movable) {
        if (voicings.length >= 3) break
        const isDuplicate = voicings.some(
          (v) => v.frets.join(',') === candidate.frets.join(','),
        )
        if (!isDuplicate) {
          voicings.push(candidate)
        }
      }

      catalog.push({
        symbol,
        root,
        quality: quality.id,
        voicings,
      })
    }
  }

  return catalog
}

/** Default local filter state for the chord library panel. */
export const DEFAULT_CHORD_LIBRARY_FILTERS: ChordLibraryFilterState = {
  query: '',
  root: 'all',
  quality: 'all',
}

/** Complete 132-chord Guitarra catalog (`12` roots × `11` qualities, `2–3` voicings each). */
export const GUITAR_CHORD_CATALOG: readonly ChordDefinition[] =
  buildGuitarChordCatalog()

/** Multi-instrument registry (Spec 003 FR-19 / D25). */
export const CHORD_CATALOG_BY_INSTRUMENT: Record<
  InstrumentId,
  readonly ChordDefinition[]
> = {
  guitar: GUITAR_CHORD_CATALOG,
}

const GUITAR_CATALOG_BY_SYMBOL = new Map<string, ChordDefinition>(
  GUITAR_CHORD_CATALOG.map((def) => [def.symbol, def]),
)

const CATALOG_MAP_BY_INSTRUMENT: Record<
  InstrumentId,
  ReadonlyMap<string, ChordDefinition>
> = {
  guitar: GUITAR_CATALOG_BY_SYMBOL,
}

/** Exact quality aliases mapped cleanly into the 11 canonical qualities (EC-31 / D25). */
const QUALITY_ALIAS_MAP: Record<string, ChordQualityId> = {
  '': 'major',
  maj: 'major',
  M: 'major',
  m: 'minor',
  min: 'minor',
  '7': '7',
  maj7: 'maj7',
  M7: 'maj7',
  m7: 'm7',
  min7: 'm7',
  sus2: 'sus2',
  sus4: 'sus4',
  sus: 'sus4',
  dim: 'dim',
  '°': 'dim',
  aug: 'aug',
  '+': 'aug',
  add9: 'add9',
  '(add9)': 'add9',
  '5': '5',
}

const CHORD_PARTS_REGEX =
  /^([A-G])([#b♯♭])?(.*?)(?:\/([A-G][#b♯♭]?))?$/

/** Normalizes Unicode accidentals (`♯` → `#`, `♭` → `b`). */
export function normalizeChordAccidentals(symbol: string): string {
  return symbol.trim().replace(/♯/g, '#').replace(/♭/g, 'b')
}

function toCanonicalRoot(rawNote: string): MajorMusicalKey | null {
  const normalized = normalizeChordAccidentals(rawNote)
  const semitone = NOTE_TO_SEMITONE[normalized]
  if (semitone === undefined) return null
  return MAJOR_MUSICAL_KEYS[semitone]
}

/**
 * Resolves a written chord symbol against the instrument catalog.
 * - Normalizes flats & Unicode accidentals (`Bb` → `A#`, `F♯m` → `F#m`).
 * - Maps exact aliases (`Dsus` → `Dsus4`, `Cmaj` → `C`, `Amin` → `Am`, `B°` → `Bdim`, `C+` → `Caug`).
 * - Falls back to base chord for slash chords (`G/B` → `G` with `isBaseFallback: true`).
 * - Returns `{ definition: null, isBaseFallback: false }` for unsupported exotic chords.
 */
export function resolveChordDiagram(
  rawSymbol: string,
  instrument: InstrumentId = 'guitar',
): ResolvedChordDiagram {
  const normalized = normalizeChordAccidentals(rawSymbol)
  const match = CHORD_PARTS_REGEX.exec(normalized)
  if (!match) return { definition: null, isBaseFallback: false }

  const canonicalRoot = toCanonicalRoot(`${match[1]}${match[2] ?? ''}`)
  if (!canonicalRoot) return { definition: null, isBaseFallback: false }

  const rawQuality = match[3] ?? ''
  const slashBass = match[4]
  const canonicalQuality = QUALITY_ALIAS_MAP[rawQuality]

  if (!canonicalQuality) {
    return { definition: null, isBaseFallback: false }
  }

  const canonicalSymbol = `${canonicalRoot}${QUALITY_SUFFIX[canonicalQuality]}`
  const definition =
    CATALOG_MAP_BY_INSTRUMENT[instrument].get(canonicalSymbol) ?? null

  return {
    definition,
    isBaseFallback: definition !== null && Boolean(slashBass),
  }
}

/**
 * Transposes a chord symbol by `+semitones` (e.g. capo fret `0..12`) into
 * canonical sharp notation, shifting both root and optional slash bass.
 */
export function transposeChordSymbol(
  rawSymbol: string,
  semitones: number,
): string {
  const normalized = normalizeChordAccidentals(rawSymbol)
  const shift = ((semitones % 12) + 12) % 12
  if (shift === 0) return normalized

  const match = CHORD_PARTS_REGEX.exec(normalized)
  if (!match) return normalized

  const rootSemitone = NOTE_TO_SEMITONE[`${match[1]}${match[2] ?? ''}`]
  if (rootSemitone === undefined) return normalized

  const nextRoot = MAJOR_MUSICAL_KEYS[(rootSemitone + shift) % 12]
  const qualityPart = match[3] ?? ''
  const rawBass = match[4]

  if (rawBass) {
    const bassSemitone = NOTE_TO_SEMITONE[rawBass]
    if (bassSemitone !== undefined) {
      const nextBass = MAJOR_MUSICAL_KEYS[(bassSemitone + shift) % 12]
      return `${nextRoot}${qualityPart}/${nextBass}`
    }
  }

  return `${nextRoot}${qualityPart}`
}

/** Returns the maximum relative fretted position in a voicing (0 if open/muted only). */
export function getVoicingMaxFret(voicing: ChordVoicing): number {
  return Math.max(0, ...voicing.frets)
}

/**
 * Filters the chord library locally by query, root, and quality.
 * Supports case-insensitive search plus flat/Unicode/alias normalization (`Bb` → `A#`, `Dsus` → `Dsus4`).
 */
export function filterChordLibrary(
  catalog: readonly ChordDefinition[],
  filters: ChordLibraryFilterState,
): readonly ChordDefinition[] {
  const rawQuery = normalizeChordAccidentals(filters.query)
  const lowerQuery = rawQuery.toLowerCase()

  // Also normalize leading flat note + alias in query (e.g. "bbm" → "a#m", "dsus" → "dsus4")
  const normalizedQueryVariants = new Set<string>()
  if (lowerQuery) {
    normalizedQueryVariants.add(lowerQuery)

    const flatMatch = /^([a-g])b(.*)$/i.exec(rawQuery)
    if (flatMatch) {
      const sharpRoot = toCanonicalRoot(`${flatMatch[1].toUpperCase()}b`)
      if (sharpRoot) {
        normalizedQueryVariants.add(`${sharpRoot}${flatMatch[2]}`.toLowerCase())
      }
    }

    const resolvedQuery = resolveChordDiagram(
      rawQuery.length > 0
        ? `${rawQuery[0].toUpperCase()}${rawQuery.slice(1)}`
        : rawQuery,
    )
    if (resolvedQuery.definition) {
      normalizedQueryVariants.add(resolvedQuery.definition.symbol.toLowerCase())
    }
  }

  return catalog.filter((chord) => {
    if (filters.root !== 'all' && chord.root !== filters.root) {
      return false
    }
    if (filters.quality !== 'all' && chord.quality !== filters.quality) {
      return false
    }
    if (normalizedQueryVariants.size > 0) {
      const symbolLower = chord.symbol.toLowerCase()
      let matchesQuery = false
      for (const variant of normalizedQueryVariants) {
        if (symbolLower.includes(variant)) {
          matchesQuery = true
          break
        }
      }
      if (!matchesQuery) return false
    }
    return true
  })
}
