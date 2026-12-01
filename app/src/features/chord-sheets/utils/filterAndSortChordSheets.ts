import type {
  ChordSheet,
  ChordSheetFilters,
} from '../interfaces/chordSheet.interface'
import { ALL_KEYS_FILTER_VALUE, NO_KEY_VALUE } from './chordSheetConstants'

const spanishCollator = new Intl.Collator('es', {
  sensitivity: 'base',
  numeric: true,
})

/** Strips diacritics and lowercases text for accent-insensitive Spanish search (EC-3). */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

/**
 * Filters chord sheets by name (case/accent-insensitive) and key (`all`, `none`,
 * or exact `MusicalKey`), then sorts deterministically across all 4 modes (FR-6, D2).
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

    if (filters.key === NO_KEY_VALUE) {
      return sheet.key === null
    }
    if (filters.key !== ALL_KEYS_FILTER_VALUE) {
      return sheet.key === filters.key
    }

    return true
  })

  return [...filtered].sort((a, b) => {
    let comparison = 0

    switch (filters.sort) {
      case 'created-desc':
        comparison = b.createdAt.getTime() - a.createdAt.getTime()
        break
      case 'created-asc':
        comparison = a.createdAt.getTime() - b.createdAt.getTime()
        break
      case 'name-asc':
        comparison = spanishCollator.compare(a.name, b.name)
        break
      case 'name-desc':
        comparison = spanishCollator.compare(b.name, a.name)
        break
    }

    if (comparison !== 0) return comparison

    // Deterministic tie-breaker: newest first, then document ID ascending.
    const createdTie = b.createdAt.getTime() - a.createdAt.getTime()
    if (createdTie !== 0) return createdTie

    return a.id.localeCompare(b.id)
  })
}
