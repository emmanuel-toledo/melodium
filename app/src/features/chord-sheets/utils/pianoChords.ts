import type {
  ChordQualityId,
  PianoChordDefinition,
  PianoChordVoicing,
  PianoFinger,
  PianoHand,
} from '../interfaces/chordDiagram.interface'
import type { MajorMusicalKey } from '../types/chordSheet.type'
import { MAJOR_MUSICAL_KEYS } from './chordSheetConstants'
import { NOTE_TO_SEMITONE, QUALITY_SUFFIX } from './chordTheory'

/** Chromatic intervals (semitones from root) for all 11 canonical piano chord qualities. */
export const PIANO_CHORD_INTERVALS: Record<ChordQualityId, readonly number[]> =
  {
    major: [0, 4, 7],
    minor: [0, 3, 7],
    '7': [0, 4, 7, 10],
    maj7: [0, 4, 7, 11],
    m7: [0, 3, 7, 10],
    sus2: [0, 2, 7],
    sus4: [0, 5, 7],
    dim: [0, 3, 6],
    aug: [0, 4, 8],
    add9: [0, 2, 4, 7],
    '5': [0, 7],
  } as const

const INVERSION_LABELS = [
  'Posición fundamental',
  '1ª inversión',
  '2ª inversión',
  '3ª inversión',
] as const

const MAX_PIANO_KEY = 23

/** Formats a chromatic key index (`0..23`) into its canonical `#` note name. */
export function formatPianoNoteName(keyIndex: number): MajorMusicalKey {
  return MAJOR_MUSICAL_KEYS[((keyIndex % 12) + 12) % 12]
}

/**
 * Deterministic ergonomic Right Hand (`MD`) piano fingering solver (`1–5`)
 * derived strictly from adjacent semitone gaps (`Spec 008 FR-2 / D10`):
 * - 2 notes: `[1, 5]` for perfect 5th (`gap1 >= 6`), `[1, 4]` for perfect 4th (`gap1 <= 5`).
 * - 3 notes: `[1, 2, 5]` when `gap2 >= 5 && gap1 <= 4` (1st inv major/minor, sus2 root, sus4 1st inv, dim 1st inv);
 *   `[1, 4, 5]` when `gap1 >= 5 && gap2 <= 2` (sus4 root, sus2 2nd inv); `[1, 3, 5]` otherwise.
 * - 4 notes: `[1, 3, 4, 5]` when `gap1 >= 5 && gap2 <= 2 && gap3 <= 2` (add9 3rd inv);
 *   `[1, 2, 4, 5]` when `gap3 <= 2` (1st inv 7/maj7/m7, 2nd inv add9); `[1, 2, 3, 5]` otherwise.
 */
export function computeRightHandFingers(
  rhKeys: readonly number[],
): readonly PianoFinger[] {
  if (rhKeys.length === 2) {
    const gap1 = rhKeys[1] - rhKeys[0]
    return gap1 >= 6 ? [1, 5] : [1, 4]
  }

  if (rhKeys.length === 3) {
    const gap1 = rhKeys[1] - rhKeys[0]
    const gap2 = rhKeys[2] - rhKeys[1]
    if (gap2 >= 5 && gap1 <= 4) return [1, 2, 5]
    if (gap1 >= 5 && gap2 <= 2) return [1, 4, 5]
    return [1, 3, 5]
  }

  if (rhKeys.length === 4) {
    const gap1 = rhKeys[1] - rhKeys[0]
    const gap2 = rhKeys[2] - rhKeys[1]
    const gap3 = rhKeys[3] - rhKeys[2]
    if (gap1 >= 5 && gap2 <= 2 && gap3 <= 2) return [1, 3, 4, 5]
    if (gap3 <= 2) return [1, 2, 4, 5]
    return [1, 2, 3, 5]
  }

  return rhKeys.map((_, idx) => Math.min(5, idx + 1) as PianoFinger)
}

function normalizeOctaveWindow(keys: readonly number[]): number[] {
  const shifted = [...keys]
  while (shifted.length > 0 && shifted[0] >= 12) {
    for (let i = 0; i < shifted.length; i += 1) {
      shifted[i] -= 12
    }
  }
  return shifted
}

function buildStandardPianoVoicings(
  rootSemitone: number,
  quality: ChordQualityId,
): readonly PianoChordVoicing[] {
  const intervals = PIANO_CHORD_INTERVALS[quality]
  const baseKeys = intervals.map((interval) => rootSemitone + interval)
  const voicings: PianoChordVoicing[] = []

  for (let inversion = 0; inversion < baseKeys.length; inversion += 1) {
    const rotated = [
      ...baseKeys.slice(inversion),
      ...baseKeys.slice(0, inversion).map((k) => k + 12),
    ]
    const keys = normalizeOctaveWindow(rotated)
    const rootKey =
      keys.find((k) => k % 12 === rootSemitone) ?? keys[0]
    const fingers = computeRightHandFingers(keys)
    const hands: readonly PianoHand[] = keys.map(() => 'right')
    const notes = keys.map(formatPianoNoteName)

    voicings.push({
      keys,
      fingers,
      hands,
      rootKey,
      notes,
      label: INVERSION_LABELS[inversion] ?? `${inversion}ª inversión`,
    })
  }

  return voicings
}

function buildPianoChordCatalog(): readonly PianoChordDefinition[] {
  const catalog: PianoChordDefinition[] = []

  for (const root of MAJOR_MUSICAL_KEYS) {
    const rootSemitone = NOTE_TO_SEMITONE[root]

    for (const quality of Object.keys(
      PIANO_CHORD_INTERVALS,
    ) as ChordQualityId[]) {
      const symbol = `${root}${QUALITY_SUFFIX[quality]}`
      catalog.push({
        instrument: 'piano',
        symbol,
        root,
        quality,
        voicings: buildStandardPianoVoicings(rootSemitone, quality),
      })
    }
  }

  return catalog
}

/** Complete 132-chord Piano catalog (`12` roots × `11` qualities, `2–4` inversions each). */
export const PIANO_CHORD_CATALOG: readonly PianoChordDefinition[] =
  buildPianoChordCatalog()

/**
 * Dynamically constructs a two-hand slash-bass Piano chord definition (`Spec 008 FR-2 / D3`):
 * - Left Hand (`MI`, finger `5`) plays `bassKey = bassSemitone` (`0..11`).
 * - Right Hand (`MD`, ergonomic `1–5`) plays the complete base chord strictly above
 *   `bassKey` inside `[bassKey + 1 .. 23]` (duplicating the bass pitch class an octave
 *   above at `bassKey + 12` when it is also a chord tone).
 * - Exposes a second distinct upper `MD` inversion when it also fits inside `0..23`.
 */
export function buildPianoSlashChordDefinition(
  baseDefinition: PianoChordDefinition,
  bassSemitone: number,
): PianoChordDefinition {
  const rootSemitone = NOTE_TO_SEMITONE[baseDefinition.root]
  const bassKey = ((bassSemitone % 12) + 12) % 12
  const bassNoteName = formatPianoNoteName(bassKey)
  const intervals = PIANO_CHORD_INTERVALS[baseDefinition.quality]

  // Place every base pitch class at its lowest key strictly above `bassKey` (<= bassKey + 12 <= 23).
  const upperCloseKeys = intervals
    .map((interval) => {
      const pc = (rootSemitone + interval) % 12
      return pc > bassKey ? pc : pc + 12
    })
    .sort((a, b) => a - b)

  const upperCandidates: number[][] = [upperCloseKeys]

  // Check if the next upper inversion strictly above `bassKey` also fits inside `0..23`.
  if (upperCloseKeys.length >= 2) {
    const rotated = [...upperCloseKeys.slice(1), upperCloseKeys[0] + 12]
    if (
      rotated[0] > bassKey &&
      rotated[rotated.length - 1] <= MAX_PIANO_KEY
    ) {
      upperCandidates.push(rotated)
    }
  }

  const hasMultiple = upperCandidates.length > 1
  const voicings: PianoChordVoicing[] = upperCandidates.map(
    (rhKeys, index) => {
      const keys = [bassKey, ...rhKeys]
      const rhFingers = computeRightHandFingers(rhKeys)
      const fingers: readonly PianoFinger[] = [5, ...rhFingers]
      const hands: readonly PianoHand[] = [
        'left',
        ...rhKeys.map((): PianoHand => 'right'),
      ]
      const rootKey =
        rhKeys.find((k) => k % 12 === rootSemitone) ?? rhKeys[0]
      const notes = keys.map(formatPianoNoteName)
      const label = hasMultiple
        ? `Bajo en ${bassNoteName} (Pos. ${index + 1})`
        : `Bajo en ${bassNoteName}`

      return {
        keys,
        fingers,
        hands,
        rootKey,
        bassKey,
        notes,
        label,
      }
    },
  )

  return {
    instrument: 'piano',
    symbol: `${baseDefinition.symbol}/${bassNoteName}`,
    root: baseDefinition.root,
    quality: baseDefinition.quality,
    voicings,
  }
}
