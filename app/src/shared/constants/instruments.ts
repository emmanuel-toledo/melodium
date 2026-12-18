import type { InstrumentMetadata } from '@/shared/interfaces/chordDiagram.interface'
import type {
  InstrumentId,
  MajorMusicalKey,
  MinorMusicalKey,
  MusicalKey,
} from '@/shared/types/music.type'

export const INSTRUMENT_IDS: readonly InstrumentId[] = [
  'guitar',
  'piano',
] as const

export const DEFAULT_INSTRUMENT: InstrumentId = 'guitar'

/**
 * Scalable multi-instrument capability registry (`Spec 009 FR-2`).
 * Adding a new instrument registers its metadata here so selectors, grid density,
 * contextual controls, and modal labels adapt automatically.
 */
export const INSTRUMENT_REGISTRY: Readonly<
  Record<InstrumentId, InstrumentMetadata>
> = {
  guitar: {
    id: 'guitar',
    label: 'Guitarra',
    shortDescription: '6 cuerdas · afinación estándar E-A-D-G-B-E',
    supportsCapo: true,
    supportsLeftHanded: true,
    diagramAspect: 'portrait',
    voicingUnitLabel: { singular: 'posición', plural: 'posiciones' },
    modalDescription: (symbol: string) =>
      `Diagrama de digitación para el acorde ${symbol}.`,
  },
  piano: {
    id: 'piano',
    label: 'Piano',
    shortDescription: 'Teclado de 2 octavas · digitación 1–5',
    supportsCapo: false,
    supportsLeftHanded: false,
    diagramAspect: 'landscape',
    voicingUnitLabel: { singular: 'inversión', plural: 'inversiones' },
    modalDescription: (symbol: string) =>
      `Diagrama de teclado para el acorde ${symbol}.`,
  },
} as const

export const INSTRUMENT_LIST: readonly InstrumentMetadata[] =
  INSTRUMENT_IDS.map((id) => INSTRUMENT_REGISTRY[id])

export const MAJOR_MUSICAL_KEYS: readonly MajorMusicalKey[] = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const

export const MINOR_MUSICAL_KEYS: readonly MinorMusicalKey[] = [
  'Cm',
  'C#m',
  'Dm',
  'D#m',
  'Em',
  'Fm',
  'F#m',
  'Gm',
  'G#m',
  'Am',
  'A#m',
  'Bm',
] as const

export const MUSICAL_KEYS: readonly MusicalKey[] = [
  ...MAJOR_MUSICAL_KEYS,
  ...MINOR_MUSICAL_KEYS,
] as const

/** Accessible enharmonic tooltips/labels for sharp chromatic root filter pills. */
export const ENHARMONIC_ROOT_LABELS: Partial<Record<MajorMusicalKey, string>> =
  {
    'C#': 'C# / Db',
    'D#': 'D# / Eb',
    'F#': 'F# / Gb',
    'G#': 'G# / Ab',
    'A#': 'A# / Bb',
  } as const

/** Canonical sharp-notation note names in Spanish. */
export const SPANISH_NOTE_NAMES: Readonly<Record<MajorMusicalKey, string>> = {
  C: 'Do',
  'C#': 'Do#',
  D: 'Re',
  'D#': 'Re#',
  E: 'Mi',
  F: 'Fa',
  'F#': 'Fa#',
  G: 'Sol',
  'G#': 'Sol#',
  A: 'La',
  'A#': 'La#',
  B: 'Si',
} as const

/** Complete 7-flat Spanish note names preserving flat spelling (`Spec 009 FR-4/FR-6`). */
export const SPANISH_FLAT_NOTE_NAMES: Readonly<Record<string, string>> = {
  Db: 'Re♭',
  Eb: 'Mi♭',
  Gb: 'Sol♭',
  Ab: 'La♭',
  Bb: 'Si♭',
  Cb: 'Do♭',
  Fb: 'Fa♭',
} as const

/** Special enharmonic sharp names (`E#`, `B#`) preserved when explicitly typed. */
export const SPANISH_ENHARMONIC_SHARP_NAMES: Readonly<Record<string, string>> =
  {
    'E#': 'Mi#',
    'B#': 'Si#',
  } as const

/** Shared Spanish UI copy for platform chord diagram primitives. */
export const CHORD_DIAGRAM_COPY = {
  capoBarLabel: (capo: number) => `Capo ${capo}`,
  fretShortLabel: (fret: number) => `Tr. ${fret}`,
  highFretNote: 'Traste alto (> 19)',
  soundsLikeLabel: (transposed: string) => `Suena como ${transposed}`,
  baseVoicingNote: 'Digitación base',
  diagramUnavailable: 'Diagrama no disponible',
  pianoSlashHandsHint: 'MI 5 · MD',
  insertChordAction: 'Insertar',
  insertChordAriaLabel: (symbol: string) => `Insertar acorde ${symbol}`,
  previousVoicingLabel: (symbol: string) => `Posición anterior de ${symbol}`,
  nextVoicingLabel: (symbol: string) => `Siguiente posición de ${symbol}`,
  playChordAriaLabel: (symbol: string, voicingLabel?: string) =>
    voicingLabel
      ? `Escuchar acorde ${symbol} (${voicingLabel})`
      : `Escuchar acorde ${symbol}`,
  stopChordAriaLabel: (symbol: string) => `Detener audio del acorde ${symbol}`,
  inspectChordAriaLabel: (symbol: string, unitPlural: string) =>
    `Ver detalles y todas las ${unitPlural} de ${symbol}`,
  inspectChordHint: (unitPlural: string) => `Ver ${unitPlural}`,
  equivalentShortLabel: (canonical: string) => `= ${canonical}`,
  audioUnsupportedToast: 'El audio no está disponible en este navegador.',
} as const
