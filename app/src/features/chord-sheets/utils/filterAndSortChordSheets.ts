import type {
  ChordSheet,
  ChordSheetFilters,
} from '../interfaces/chordSheet.interface'
import type {
  ChordSheetSort,
  ChordSheetSortColumn,
  ChordSheetSortDirection,
  MusicalKey,
} from '../types/chordSheet.type'
import {
  ALL_INSTRUMENTS_FILTER_VALUE,
  ALL_KEYS_FILTER_VALUE,
  CHORD_SHEET_SORT_COLUMNS,
  MUSICAL_KEYS,
  NO_KEY_VALUE,
} from './chordSheetConstants'
import { formatInstrument } from './formatChordSheet'

const spanishCollator = new Intl.Collator('es', {
  sensitivity: 'base',
  numeric: true,
})

const MUSICAL_KEY_INDEX = new Map<MusicalKey, number>(
  MUSICAL_KEYS.map((key, index) => [key, index]),
)

const SORT_LOOKUP: Record<
  ChordSheetSort,
  { column: ChordSheetSortColumn; direction: ChordSheetSortDirection }
> = {
  'updated-desc': { column: 'updated', direction: 'desc' },
  'updated-asc': { column: 'updated', direction: 'asc' },
  'name-asc': { column: 'name', direction: 'asc' },
  'name-desc': { column: 'name', direction: 'desc' },
  'instrument-asc': { column: 'instrument', direction: 'asc' },
  'instrument-desc': { column: 'instrument', direction: 'desc' },
  'key-asc': { column: 'key', direction: 'asc' },
  'key-desc': { column: 'key', direction: 'desc' },
  'tempo-asc': { column: 'tempo', direction: 'asc' },
  'tempo-desc': { column: 'tempo', direction: 'desc' },
  'capo-asc': { column: 'capo', direction: 'asc' },
  'capo-desc': { column: 'capo', direction: 'desc' },
}

export function parseChordSheetSort(sort: ChordSheetSort): {
  column: ChordSheetSortColumn
  direction: ChordSheetSortDirection
} {
  return SORT_LOOKUP[sort]
}

export function toggleChordSheetColumnSort(
  currentSort: ChordSheetSort,
  column: ChordSheetSortColumn,
): ChordSheetSort {
  const current = parseChordSheetSort(currentSort)
  if (current.column === column) {
    const nextDirection: ChordSheetSortDirection =
      current.direction === 'asc' ? 'desc' : 'asc'
    return `${column}-${nextDirection}`
  }

  const defaultDirection =
    CHORD_SHEET_SORT_COLUMNS.find((item) => item.id === column)
      ?.defaultDirection ?? 'asc'
  return `${column}-${defaultDirection}`
}

/** Strips diacritics and lowercases text for accent-insensitive Spanish search (EC-3). */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

/** Compares nullable numeric values with `null` always sorted last in both `asc` and `desc` (Spec 005 FR-6). */
function compareNullableNumber(
  a: number | null,
  b: number | null,
  direction: ChordSheetSortDirection,
): number {
  if (a === null && b === null) return 0
  if (a === null) return 1
  if (b === null) return -1
  return direction === 'asc' ? a - b : b - a
}

/**
 * Filters chord sheets by name (case/accent-insensitive) and key (`all`, `none`,
 * or exact `MusicalKey`), then sorts deterministically across all 12 column modes
 * using typed underlying values and nulls-last semantics (Spec 005 FR-6).
 */
export function filterAndSortChordSheets(
  sheets: readonly ChordSheet[],
  filters: ChordSheetFilters,
): ChordSheet[] {
  const normalizedQuery = normalizeSearchText(filters.q)

  const filtered = sheets.filter((sheet) => {
    if (
      normalizedQuery.length > 0 &&
      !normalizeSearchText(sheet.name).includes(normalizedQuery)
    ) {
      return false
    }

    if (
      filters.instrument !== ALL_INSTRUMENTS_FILTER_VALUE &&
      sheet.instrument !== filters.instrument
    ) {
      return false
    }

    if (filters.key === NO_KEY_VALUE) {
      return sheet.key === null
    }
    if (filters.key !== ALL_KEYS_FILTER_VALUE) {
      return sheet.key === filters.key
    }

    return true
  })

  const { column, direction } = parseChordSheetSort(filters.sort)

  return [...filtered].sort((a, b) => {
    let comparison = 0

    switch (column) {
      case 'name':
        comparison =
          direction === 'asc'
            ? spanishCollator.compare(a.name, b.name)
            : spanishCollator.compare(b.name, a.name)
        break
      case 'instrument':
        comparison =
          direction === 'asc'
            ? spanishCollator.compare(
                formatInstrument(a.instrument),
                formatInstrument(b.instrument),
              )
            : spanishCollator.compare(
                formatInstrument(b.instrument),
                formatInstrument(a.instrument),
              )
        break
      case 'key': {
        const aIndex =
          a.key === null ? null : (MUSICAL_KEY_INDEX.get(a.key) ?? null)
        const bIndex =
          b.key === null ? null : (MUSICAL_KEY_INDEX.get(b.key) ?? null)
        comparison = compareNullableNumber(aIndex, bIndex, direction)
        break
      }
      case 'tempo':
        comparison = compareNullableNumber(a.tempo, b.tempo, direction)
        break
      case 'capo': {
        const aCapo = a.instrument === 'piano' ? null : a.capo
        const bCapo = b.instrument === 'piano' ? null : b.capo
        comparison = compareNullableNumber(aCapo, bCapo, direction)
        break
      }
      case 'updated':
        comparison =
          direction === 'asc'
            ? a.updatedAt.getTime() - b.updatedAt.getTime()
            : b.updatedAt.getTime() - a.updatedAt.getTime()
        break
    }

    if (comparison !== 0) return comparison

    // Deterministic tie-breaker: most recently modified, then newest created, then ID ascending.
    const updatedTie = b.updatedAt.getTime() - a.updatedAt.getTime()
    if (updatedTie !== 0) return updatedTie

    const createdTie = b.createdAt.getTime() - a.createdAt.getTime()
    if (createdTie !== 0) return createdTie

    return a.id.localeCompare(b.id)
  })
}
