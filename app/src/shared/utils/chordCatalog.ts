import type {
  ChordDefinition,
  ChordLibraryCardItem,
  ChordLibraryFilterState,
  ChordLibrarySearchResult,
  GuitarChordDefinition,
  PianoChordDefinition,
  ResolvedChordDiagram,
} from '@/shared/interfaces/chordDiagram.interface'
import type { InstrumentId } from '@/shared/types/music.type'
import {
  CHORD_QUALITIES,
  DEFAULT_CHORD_LIBRARY_FILTERS,
  normalizeChordAccidentals,
  parseCanonicalChordParts,
  QUALITY_SUFFIX,
  toCanonicalRoot,
  transposeChordSymbol,
} from '@/shared/utils/chordTheory'
import {
  getGuitarVoicingMidiNotes,
  GUITAR_CHORD_CATALOG,
} from '@/shared/utils/guitarChords'
import {
  buildPianoSlashChordDefinition,
  getPianoVoicingMidiNotes,
  PIANO_CHORD_CATALOG,
} from '@/shared/utils/pianoChords'

export {
  CHORD_QUALITIES,
  DEFAULT_CHORD_LIBRARY_FILTERS,
  normalizeChordAccidentals,
  transposeChordSymbol,
}

/** Multi-instrument registry (Spec 003 FR-19, Spec 008 FR-2, Spec 009 FR-2). */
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

const FLAT_ROOT_PREFIX_REGEX = /^([a-g])b(.*)$/i
const QUALITY_ONLY_QUERY_REGEX =
  /^(?:dim|aug|add\d*|sus[24]?|maj\d*|min\d*|m\d*|\d+|°|ø|\+|\/)/i
const LOWERCASE_MAJ_PREFIX_QUERY_REGEX = /^[a-g][#b]?maj$/i

/**
 * Returns an instrument-scoped canonical storage key for voicing state so:
 * - Guitar and Piano voicing positions never collide when toggling viewing instruments.
 * - Enharmonic/alias spellings (`Bb` ↔ `A#`, `Dsus` ↔ `Dsus4`) stay synchronized across
 *   `Biblioteca`, `En esta hoja`, `ChordDiagramModal`, and `ChordPreviewHoverCard`.
 * - Distinct slash chords (`G` vs `G/B`) retain independent voicing selections.
 */
export function getVoicingStorageKey(
  instrument: InstrumentId,
  rawSymbol: string,
): string {
  const parsed = parseCanonicalChordParts(rawSymbol)
  if (!parsed) {
    return `${instrument}:${normalizeChordAccidentals(rawSymbol)}`
  }
  const hasDistinctSlash =
    parsed.slashBass !== null &&
    parsed.slashBassSemitone !== null &&
    parsed.slashBassSemitone !== parsed.rootSemitone
  const canonicalKey = hasDistinctSlash
    ? `${parsed.baseCanonicalSymbol}/${parsed.slashBass}`
    : parsed.baseCanonicalSymbol
  return `${instrument}:${canonicalKey}`
}

/**
 * Resolves a written chord symbol against the requested instrument catalog:
 * - Normalizes flats, Unicode accidentals (`Bb` → `A#`, `F♯m` → `F#m`), lowercase mobile
 *   slash symbols (`g/b` → `G/B`), and exact aliases (`Dsus` → `Dsus4`).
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
  const hasDistinctSlash =
    parsed.slashBassSemitone !== null &&
    parsed.slashBassSemitone !== parsed.rootSemitone

  return {
    definition,
    isBaseFallback: definition !== null && hasDistinctSlash,
  }
}

/**
 * Returns the exact sounding MIDI notes for a chord definition's active voicing
 * across any supported instrument (`Spec 009 FR-8`).
 */
export function getVoicingMidiNotes(
  definition: ChordDefinition,
  voicingIndex: number,
  capo = 0,
): readonly number[] {
  const count = definition.voicings.length
  if (count === 0) return []
  const safeIndex = ((voicingIndex % count) + count) % count

  if (definition.instrument === 'piano') {
    return getPianoVoicingMidiNotes(definition.voicings[safeIndex])
  }
  return getGuitarVoicingMidiNotes(definition.voicings[safeIndex], capo)
}

/**
 * Filters a chord library locally by query, root, and quality (canonical definitions).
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
  let exactCanonicalSymbol: string | null = null

  if (lowerQuery) {
    const resolvedQuery = resolveChordDiagram(rawQuery, instrument)
    // Preserve explicit uppercase `M` vs lowercase `m` exact tokens (`CM7` → `Cmaj7` vs `Cm7` → `Cm7`).
    const hasExplicitUppercaseM = /^[A-Ga-g][#b]?M/.test(rawQuery)
    if (resolvedQuery.definition && hasExplicitUppercaseM) {
      exactCanonicalSymbol = resolvedQuery.definition.symbol.toLowerCase()
      normalizedQueryVariants.add(exactCanonicalSymbol)
    } else {
      normalizedQueryVariants.add(lowerQuery)

      if (lowerQuery === '°') {
        normalizedQueryVariants.add('dim')
      } else if (lowerQuery === '+') {
        normalizedQueryVariants.add('aug')
      }

      const flatMatch = FLAT_ROOT_PREFIX_REGEX.exec(rawQuery)
      if (flatMatch) {
        const sharpRoot = toCanonicalRoot(`${flatMatch[1].toUpperCase()}b`)
        if (sharpRoot) {
          normalizedQueryVariants.add(
            `${sharpRoot}${flatMatch[2]}`.toLowerCase(),
          )
        }
      }

      // Only add the resolved canonical alias when the query is NOT an incomplete
      // lowercase `maj` prefix (e.g. `"Cmaj"` / `"Bbmaj"`), which narrows toward
      // `maj7` instead of widening to every chord starting with the base root.
      if (
        resolvedQuery.definition &&
        !LOWERCASE_MAJ_PREFIX_QUERY_REGEX.test(rawQuery)
      ) {
        normalizedQueryVariants.add(
          resolvedQuery.definition.symbol.toLowerCase(),
        )
      }
    }
  }

  const isQualityOnlyQuery = QUALITY_ONLY_QUERY_REGEX.test(rawQuery)
  const startsWithNoteLetter = !isQualityOnlyQuery && /^[A-Ga-g]/.test(rawQuery)

  return catalog.filter((chord) => {
    if (filters.root !== 'all' && chord.root !== filters.root) {
      return false
    }
    if (filters.quality !== 'all' && chord.quality !== filters.quality) {
      return false
    }
    if (normalizedQueryVariants.size > 0) {
      const symbolLower = chord.symbol.toLowerCase()
      if (exactCanonicalSymbol !== null) {
        return symbolLower === exactCanonicalSymbol
      }
      let matchesQuery = false
      for (const variant of normalizedQueryVariants) {
        if (startsWithNoteLetter) {
          if (!symbolLower.startsWith(variant)) continue
          // Prevent minor-prefix queries like `"Am"` from matching major-7 `"Amaj7"`.
          if (
            variant.endsWith('m') &&
            !variant.includes('maj') &&
            symbolLower.startsWith(`${variant}aj`)
          ) {
            continue
          }
          matchesQuery = true
          break
        }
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

/**
 * Full-page Chord Library search engine (`Spec 009 FR-4`):
 * - Uses standard English chord notation (`C`..`B`, flats, aliases, `CM7` vs `Cm7`).
 * - Preserves flat display typography (`"bb"` → `"Bb"` with `equivalentSymbol: "A#"`).
 * - Resolves case-insensitive dynamic slash chords (`"g/b"`, `"bb/d"`, `"am/g"`)
 *   and surfaces `hiddenSlashMatch` when excluded only by active `root` or `quality`.
 */
export function searchChordLibrary(
  instrument: InstrumentId,
  filters: ChordLibraryFilterState,
): ChordLibrarySearchResult {
  const catalog = CHORD_CATALOG_BY_INSTRUMENT[instrument]
  const rawQuery = normalizeChordAccidentals(filters.query)

  if (rawQuery.includes('/')) {
    const parsed = parseCanonicalChordParts(rawQuery)
    if (!parsed) {
      return {
        items: [],
        isDynamicSlashResult: false,
        hiddenSlashMatch: null,
      }
    }

    const resolved = resolveChordDiagram(rawQuery, instrument)
    if (!resolved.definition) {
      return {
        items: [],
        isDynamicSlashResult: false,
        hiddenSlashMatch: null,
      }
    }

    const hasDistinctSlash =
      parsed.slashBassSemitone !== null &&
      parsed.slashBassSemitone !== parsed.rootSemitone
    const displaySymbol =
      hasDistinctSlash && parsed.writtenSlashBass
        ? `${parsed.baseDisplaySymbol}/${parsed.writtenSlashBass}`
        : parsed.baseDisplaySymbol
    const canonicalSymbol =
      hasDistinctSlash && parsed.slashBass
        ? `${parsed.baseCanonicalSymbol}/${parsed.slashBass}`
        : parsed.baseCanonicalSymbol

    const slashItem: ChordLibraryCardItem = {
      displaySymbol,
      canonicalSymbol,
      equivalentSymbol:
        displaySymbol !== canonicalSymbol ? canonicalSymbol : undefined,
      definition: resolved.definition,
      isBaseFallback: resolved.isBaseFallback,
      isDynamicSlash: hasDistinctSlash,
    }

    const matchesRoot =
      filters.root === 'all' || resolved.definition.root === filters.root
    const matchesQuality =
      filters.quality === 'all' ||
      resolved.definition.quality === filters.quality

    if (matchesRoot && matchesQuality) {
      return {
        items: [slashItem],
        isDynamicSlashResult: hasDistinctSlash,
        hiddenSlashMatch: null,
      }
    }

    return {
      items: [],
      isDynamicSlashResult: false,
      hiddenSlashMatch: slashItem,
    }
  }

  const matchedDefinitions = filterChordLibrary(catalog, filters, instrument)
  const flatPrefixMatch = FLAT_ROOT_PREFIX_REGEX.exec(rawQuery)
  const flatDisplayRoot = flatPrefixMatch
    ? `${flatPrefixMatch[1].toUpperCase()}b`
    : null
  const flatCanonicalRoot = flatDisplayRoot
    ? toCanonicalRoot(flatDisplayRoot)
    : null

  const items: ChordLibraryCardItem[] = matchedDefinitions.map((definition) => {
    if (
      flatDisplayRoot !== null &&
      flatCanonicalRoot !== null &&
      definition.root === flatCanonicalRoot
    ) {
      const flatSymbol = `${flatDisplayRoot}${QUALITY_SUFFIX[definition.quality]}`
      return {
        displaySymbol: flatSymbol,
        canonicalSymbol: definition.symbol,
        equivalentSymbol:
          flatSymbol !== definition.symbol ? definition.symbol : undefined,
        definition,
        isBaseFallback: false,
        isDynamicSlash: false,
      }
    }

    return {
      displaySymbol: definition.symbol,
      canonicalSymbol: definition.symbol,
      definition,
      isBaseFallback: false,
      isDynamicSlash: false,
    }
  })

  return {
    items,
    isDynamicSlashResult: false,
    hiddenSlashMatch: null,
  }
}
