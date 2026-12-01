import {
  debounce,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from 'nuqs'
import type { ChordSheetFilters } from '../interfaces/chordSheet.interface'
import type {
  ChordSheetKeyFilter,
  ChordSheetSort,
} from '../types/chordSheet.type'
import {
  ALL_KEYS_FILTER_VALUE,
  DEFAULT_SORT,
  MUSICAL_KEYS,
  NO_KEY_VALUE,
} from '../utils/chordSheetConstants'

const VALID_KEY_FILTERS: readonly ChordSheetKeyFilter[] = [
  ALL_KEYS_FILTER_VALUE,
  NO_KEY_VALUE,
  ...MUSICAL_KEYS,
]

const VALID_SORT_VALUES: readonly ChordSheetSort[] = [
  'created-desc',
  'created-asc',
  'name-asc',
  'name-desc',
]

const filterParsers = {
  q: parseAsString.withDefault(''),
  key: parseAsStringLiteral(VALID_KEY_FILTERS).withDefault(
    ALL_KEYS_FILTER_VALUE,
  ),
  sort: parseAsStringLiteral(VALID_SORT_VALUES).withDefault(DEFAULT_SORT),
}

/**
 * URL-backed filter & sort state (`?q=&key=&sort=`) via `nuqs` (FR-6, FR-7, D8).
 * - Uses `history: 'replace'` and `clearOnDefault: true`.
 * - Debounces typing in `q` (200ms) while clearing updates immediately.
 * - `clearFilters` resets only `q` and `key`, preserving `sort`.
 */
export function useChordSheetFilters() {
  const [filters, setFilters] = useQueryStates(filterParsers, {
    history: 'replace',
    clearOnDefault: true,
  })

  const setQuery = (q: string) => {
    void setFilters(
      { q },
      { limitUrlUpdates: q === '' ? undefined : debounce(200) },
    )
  }

  const setKey = (key: ChordSheetKeyFilter) => {
    void setFilters({ key })
  }

  const setSort = (sort: ChordSheetSort) => {
    void setFilters({ sort })
  }

  const clearFilters = () => {
    void setFilters({ q: '', key: ALL_KEYS_FILTER_VALUE })
  }

  const hasActiveFilters =
    filters.q.trim().length > 0 || filters.key !== ALL_KEYS_FILTER_VALUE

  const searchParams = new URLSearchParams()
  if (filters.q) searchParams.set('q', filters.q)
  if (filters.key !== ALL_KEYS_FILTER_VALUE) searchParams.set('key', filters.key)
  if (filters.sort !== DEFAULT_SORT) searchParams.set('sort', filters.sort)
  const serialized = searchParams.toString()
  const currentSearch = serialized ? `?${serialized}` : ''

  return {
    filters: filters as ChordSheetFilters,
    hasActiveFilters,
    currentSearch,
    setQuery,
    setKey,
    setSort,
    clearFilters,
  }
}
