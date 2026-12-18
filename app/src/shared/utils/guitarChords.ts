import { MAJOR_MUSICAL_KEYS } from '@/shared/constants/instruments'
import type {
  ChordBarre,
  GuitarChordDefinition,
  GuitarChordVoicing,
} from '@/shared/interfaces/chordDiagram.interface'
import type { ChordQualityId } from '@/shared/types/music.type'
import {
  CHORD_QUALITIES,
  NOTE_TO_SEMITONE,
  QUALITY_SUFFIX,
} from '@/shared/utils/chordTheory'

/** Standard guitar open-string pitch classes (Low E6 → High e1, C = 0). */
export const GUITAR_OPEN_STRINGS_SEMITONES: readonly [
  number,
  number,
  number,
  number,
  number,
  number,
] = [4, 9, 2, 7, 11, 4] as const

/** Standard guitar open-string MIDI pitches (E2, A2, D3, G3, B3, E4). */
export const GUITAR_OPEN_STRINGS_MIDI: readonly [
  number,
  number,
  number,
  number,
  number,
  number,
] = [40, 45, 50, 55, 59, 64] as const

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
): GuitarChordVoicing {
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

/** Curated open-position voicings for natural guitar chords (100% E-A-D-G-B-E verified). */
const OPEN_VOICINGS: Partial<Record<string, readonly GuitarChordVoicing[]>> = {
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

/** Movable CAGED / barre templates per quality (2 templates each, 100% E-A-D-G-B-E verified). */
const MOVABLE_TEMPLATES: Record<ChordQualityId, readonly MovableTemplate[]> = {
  major: [
    {
      baseRootSemitone: 4,
      frets: [0, 2, 2, 1, 0, 0],
      fingers: [1, 3, 4, 2, 1, 1],
      barres: [{ fret: 0, fromString: 0, toString: 5, finger: 1 }],
      label: 'Cejilla (forma E)',
    },
    {
      baseRootSemitone: 9,
      frets: [-1, 0, 2, 2, 2, 0],
      fingers: [0, 1, 2, 3, 4, 1],
      barres: [{ fret: 0, fromString: 1, toString: 5, finger: 1 }],
      label: 'Cejilla (forma A)',
    },
  ],
  minor: [
    {
      baseRootSemitone: 4,
      frets: [0, 2, 2, 0, 0, 0],
      fingers: [1, 3, 4, 1, 1, 1],
      barres: [{ fret: 0, fromString: 0, toString: 5, finger: 1 }],
      label: 'Cejilla (forma Em)',
    },
    {
      baseRootSemitone: 9,
      frets: [-1, 0, 2, 2, 1, 0],
      fingers: [0, 1, 3, 4, 2, 1],
      barres: [{ fret: 0, fromString: 1, toString: 5, finger: 1 }],
      label: 'Cejilla (forma Am)',
    },
  ],
  '7': [
    {
      baseRootSemitone: 4,
      frets: [0, 2, 0, 1, 0, 0],
      fingers: [1, 3, 1, 2, 1, 1],
      barres: [{ fret: 0, fromString: 0, toString: 5, finger: 1 }],
      label: 'Cejilla (forma E7)',
    },
    {
      baseRootSemitone: 9,
      frets: [-1, 0, 2, 0, 2, 0],
      fingers: [0, 1, 3, 1, 4, 1],
      barres: [{ fret: 0, fromString: 1, toString: 5, finger: 1 }],
      label: 'Cejilla (forma A7)',
    },
  ],
  maj7: [
    {
      baseRootSemitone: 9,
      frets: [-1, 0, 2, 1, 2, 0],
      fingers: [0, 1, 3, 2, 4, 1],
      barres: [{ fret: 0, fromString: 1, toString: 5, finger: 1 }],
      label: 'Cejilla (forma Amaj7)',
    },
    {
      baseRootSemitone: 4,
      frets: [0, -1, 1, 1, 0, -1],
      fingers: [1, 0, 3, 4, 2, 0],
      label: 'Posición móvil (6ª cuerda)',
    },
  ],
  m7: [
    {
      baseRootSemitone: 4,
      frets: [0, 2, 0, 0, 0, 0],
      fingers: [1, 3, 1, 1, 1, 1],
      barres: [{ fret: 0, fromString: 0, toString: 5, finger: 1 }],
      label: 'Cejilla (forma Em7)',
    },
    {
      baseRootSemitone: 9,
      frets: [-1, 0, 2, 0, 1, 0],
      fingers: [0, 1, 3, 1, 2, 1],
      barres: [{ fret: 0, fromString: 1, toString: 5, finger: 1 }],
      label: 'Cejilla (forma Am7)',
    },
  ],
  sus2: [
    {
      baseRootSemitone: 9,
      frets: [-1, 0, 2, 2, 0, 0],
      fingers: [0, 1, 3, 4, 1, 1],
      barres: [{ fret: 0, fromString: 1, toString: 5, finger: 1 }],
      label: 'Cejilla (forma Asus2)',
    },
    {
      baseRootSemitone: 2,
      frets: [-1, -1, 0, 2, 3, 0],
      fingers: [0, 0, 1, 2, 4, 1],
      barres: [{ fret: 0, fromString: 2, toString: 5, finger: 1 }],
      label: 'Cejilla (forma Dsus2)',
    },
  ],
  sus4: [
    {
      baseRootSemitone: 4,
      frets: [0, 2, 2, 2, 0, 0],
      fingers: [1, 2, 3, 4, 1, 1],
      barres: [{ fret: 0, fromString: 0, toString: 5, finger: 1 }],
      label: 'Cejilla (forma Esus4)',
    },
    {
      baseRootSemitone: 9,
      frets: [-1, 0, 2, 2, 3, 0],
      fingers: [0, 1, 2, 3, 4, 1],
      barres: [{ fret: 0, fromString: 1, toString: 5, finger: 1 }],
      label: 'Cejilla (forma Asus4)',
    },
  ],
  dim: [
    {
      baseRootSemitone: 9,
      frets: [-1, 0, 1, 2, 1, -1],
      fingers: [0, 1, 2, 4, 3, 0],
      label: 'Posición móvil (5ª cuerda)',
    },
    {
      baseRootSemitone: 4,
      frets: [0, 1, 2, 0, -1, -1],
      fingers: [1, 2, 3, 1, 0, 0],
      barres: [{ fret: 0, fromString: 0, toString: 3, finger: 1 }],
      label: 'Posición móvil (6ª cuerda)',
    },
  ],
  aug: [
    {
      baseRootSemitone: 11,
      frets: [-1, 2, 1, 0, 0, -1],
      fingers: [0, 4, 3, 1, 1, 0],
      barres: [{ fret: 0, fromString: 3, toString: 4, finger: 1 }],
      label: 'Posición móvil (5ª cuerda)',
    },
    {
      baseRootSemitone: 4,
      frets: [-1, -1, 2, 1, 1, 0],
      fingers: [0, 0, 4, 2, 3, 1],
      label: 'Posición móvil (4ª cuerda)',
    },
  ],
  add9: [
    {
      baseRootSemitone: 0,
      frets: [-1, 3, 2, 0, 3, -1],
      fingers: [0, 3, 2, 1, 4, 0],
      label: 'Posición móvil (5ª cuerda)',
    },
    {
      baseRootSemitone: 4,
      frets: [0, 2, 4, 1, 0, 0],
      fingers: [1, 3, 4, 2, 1, 1],
      barres: [{ fret: 0, fromString: 0, toString: 5, finger: 1 }],
      label: 'Cejilla (forma Eadd9)',
    },
  ],
  '5': [
    {
      baseRootSemitone: 4,
      frets: [0, 2, 2, -1, -1, -1],
      fingers: [1, 3, 4, 0, 0, 0],
      label: 'Quinta (6ª cuerda)',
    },
    {
      baseRootSemitone: 9,
      frets: [-1, 0, 2, 2, -1, -1],
      fingers: [0, 1, 3, 4, 0, 0],
      label: 'Quinta (5ª cuerda)',
    },
  ],
}

function buildGuitarChordCatalog(): readonly GuitarChordDefinition[] {
  const catalog: GuitarChordDefinition[] = []

  for (const root of MAJOR_MUSICAL_KEYS) {
    const rootSemitone = NOTE_TO_SEMITONE[root]

    for (const quality of CHORD_QUALITIES) {
      const symbol = `${root}${QUALITY_SUFFIX[quality.id]}`
      const curatedOpen = OPEN_VOICINGS[symbol] ?? []
      const templates = MOVABLE_TEMPLATES[quality.id]

      const movable = templates
        .map((tpl) => buildMovableVoicing(tpl, rootSemitone))
        .sort((a, b) => a.baseFret - b.baseFret)

      const voicings: GuitarChordVoicing[] = [...curatedOpen]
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
        instrument: 'guitar',
        symbol,
        root,
        quality: quality.id,
        voicings,
      })
    }
  }

  return catalog
}

/** Complete 132-chord Guitarra catalog (`12` roots × `11` qualities, `2–3` voicings each). */
export const GUITAR_CHORD_CATALOG: readonly GuitarChordDefinition[] =
  buildGuitarChordCatalog()

/** Returns the maximum relative fretted position in a guitar voicing (0 if open/muted only). */
export function getVoicingMaxFret(voicing: GuitarChordVoicing): number {
  return Math.max(0, ...voicing.frets)
}

/**
 * Returns the exact sounding MIDI pitches of a guitar voicing in low-to-high string
 * order (skipping muted `-1` strings and shifting by `capo` semitones, `Spec 009 FR-8`).
 */
export function getGuitarVoicingMidiNotes(
  voicing: GuitarChordVoicing,
  capo = 0,
): readonly number[] {
  const safeCapo = Number.isFinite(capo) ? Math.max(0, Math.trunc(capo)) : 0
  const midiNotes: number[] = []
  for (let stringIndex = 0; stringIndex < voicing.frets.length; stringIndex += 1) {
    const fret = voicing.frets[stringIndex]
    if (fret >= 0) {
      midiNotes.push(GUITAR_OPEN_STRINGS_MIDI[stringIndex] + fret + safeCapo)
    }
  }
  return midiNotes
}
