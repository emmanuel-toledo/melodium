import type {
  ChordDefinition,
  ChordLibraryFilterState,
  GuitarChordDefinition,
  PianoChordDefinition,
  ResolvedChordDiagram,
} from '../interfaces/chordDiagram.interface'
import type { InstrumentId } from '../types/chordSheet.type'
import {
  CHORD_QUALITIES,
  DEFAULT_CHORD_LIBRARY_FILTERS,
  normalizeChordAccidentals,
  parseCanonicalChordParts,
  toCanonicalRoot,
  transposeChordSymbol,
} from './chordTheory'
import { GUITAR_CHORD_CATALOG } from './guitarChords'
import {
  buildPianoSlashChordDefinition,
  PIANO_CHORD_CATALOG,
} from './pianoChords'

export {
  CHORD_QUALITIES,
  DEFAULT_CHORD_LIBRARY_FILTERS,
  normalizeChordAccidentals,
  transposeChordSymbol,
}

/** Multi-instrument registry (Spec 003 FR-19, Spec 008 FR-2). */
export const CHORD_CATALOG_BY_INSTRUMENT: {
  readonly guitar: readonly GuitarChordDefinition[]
  readonly piano: readonly PianoChordDefinition[]
} = {
  guitar: GUITAR_CHORD_CATALOG,
  piano: PIANO_CHORD_CATALOG,
}

const GUITAR_CATALOG_BY_SYMBOL = new Map<string, GuitarChordDefinition>(
  GUITAR_CHORD_CATALOG.map((def) => [def.symbol, def]),
)

const PIANO_CATALOG_BY_SYMBOL = new Map<string, PianoChordDefinition>(
  PIANO_CHORD_CATALOG.map((def) => [def.symbol, def]),
)

/**
 * Returns an instrument-scoped storage key for voicing state so Guitar and Piano
 * voicing positions never collide when toggling viewing instruments (Spec 008 FR-3 / D5).
 */
export function getVoicingStorageKey(
  instrument: InstrumentId,
  canonicalSymbol: string,
): string {
  return `${instrument}:${canonicalSymbol}`
}

/**
 * Resolves a written chord symbol against the requested instrument catalog:
 * - Normalizes flats, Unicode accidentals (`Bb` → `A#`, `F♯m` → `F#m`), and exact aliases (`Dsus` → `Dsus4`).
 * - **Guitar:** falls back to the base chord for slash chords (`G/B` → `G`, `isBaseFallback: true`).
 * - **Piano:** builds authentic two-hand slash voicings (`G/B` → `MI 5: B` + `MD: D, G, B`, `isBaseFallback: false`).
 * - Returns `{ definition: null, isBaseFallback: false }` for unsupported exotic chords.
 */
export function resolveChordDiagram(
  rawSymbol: string,
): ResolvedChordDiagram<GuitarChordDefinition>
export function resolveChordDiagram(
  rawSymbol: string,
  instrument: 'guitar',
): ResolvedChordDiagram<GuitarChordDefinition>
export function resolveChordDiagram(
  rawSymbol: string,
  instrument: 'piano',
): ResolvedChordDiagram<PianoChordDefinition>
export function resolveChordDiagram(
  rawSymbol: string,
  instrument: InstrumentId,
): ResolvedChordDiagram<ChordDefinition>
export function resolveChordDiagram(
  rawSymbol: string,
  instrument: InstrumentId = 'guitar',
): ResolvedChordDiagram<ChordDefinition> {
  const parsed = parseCanonicalChordParts(rawSymbol)
  if (!parsed) {
    return { definition: null, isBaseFallback: false }
  }

  if (instrument === 'piano') {
    const baseDefinition =
      PIANO_CATALOG_BY_SYMBOL.get(parsed.baseCanonicalSymbol) ?? null
    if (!baseDefinition) {
      return { definition: null, isBaseFallback: false }
    }

    if (
      parsed.slashBassSemitone !== null &&
      parsed.slashBassSemitone !== parsed.rootSemitone
    ) {
      return {
        definition: buildPianoSlashChordDefinition(
          baseDefinition,
          parsed.slashBassSemitone,
        ),
        isBaseFallback: false,
      }
    }

    return {
      definition: baseDefinition,
      isBaseFallback: false,
    }
  }

  const definition =
    GUITAR_CATALOG_BY_SYMBOL.get(parsed.baseCanonicalSymbol) ?? null

  return {
    definition,
    isBaseFallback: definition !== null && parsed.slashBass !== null,
  }
}

/**
 * Filters a chord library locally by query, root, and quality.
 * Supports case-insensitive search plus flat/Unicode/alias normalization (`Bb` → `A#`, `Dsus` → `Dsus4`).
 */
export function filterChordLibrary(
  catalog: readonly ChordDefinition[],
  filters: ChordLibraryFilterState,
  instrument: InstrumentId = 'guitar',
): readonly ChordDefinition[] {
  const rawQuery = normalizeChordAccidentals(filters.query)
  const lowerQuery = rawQuery.toLowerCase()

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

    const capitalizedQuery =
      rawQuery.length > 0
        ? `${rawQuery[0].toUpperCase()}${rawQuery.slice(1)}`
        : rawQuery
    const resolvedQuery = resolveChordDiagram(capitalizedQuery, instrument)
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
