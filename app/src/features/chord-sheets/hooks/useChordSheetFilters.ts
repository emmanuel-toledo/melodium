import {
  debounce,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from 'nuqs'
import type { ChordSheetFilters } from '../interfaces/chordSheet.interface'
import type {
  ChordSheetInstrumentFilter,
  ChordSheetKeyFilter,
  ChordSheetSort,
  ChordSheetSortColumn,
} from '../types/chordSheet.type'
import {
  ALL_INSTRUMENTS_FILTER_VALUE,
  ALL_KEYS_FILTER_VALUE,
  DEFAULT_SORT,
  INSTRUMENT_IDS,
  MUSICAL_KEYS,
  NO_KEY_VALUE,
} from '../utils/chordSheetConstants'
import {
  parseChordSheetSort,
  toggleChordSheetColumnSort,
} from '../utils/filterAndSortChordSheets'

const VALID_INSTRUMENT_FILTERS: readonly ChordSheetInstrumentFilter[] = [
  ALL_INSTRUMENTS_FILTER_VALUE,
  ...INSTRUMENT_IDS,
]

const VALID_KEY_FILTERS: readonly ChordSheetKeyFilter[] = [
  ALL_KEYS_FILTER_VALUE,
  NO_KEY_VALUE,
  ...MUSICAL_KEYS,
]

const VALID_SORT_VALUES: readonly ChordSheetSort[] = [
  'updated-desc',
  'updated-asc',
  'name-asc',
  'name-desc',
  'instrument-asc',
  'instrument-desc',
  'key-asc',
  'key-desc',
  'tempo-asc',
  'tempo-desc',
  'capo-asc',
  'capo-desc',
]

const filterParsers = {
  q: parseAsString.withDefault(''),
  instrument: parseAsStringLiteral(VALID_INSTRUMENT_FILTERS).withDefault(
    ALL_INSTRUMENTS_FILTER_VALUE,
  ),
  key: parseAsStringLiteral(VALID_KEY_FILTERS).withDefault(
    ALL_KEYS_FILTER_VALUE,
  ),
  sort: parseAsStringLiteral(VALID_SORT_VALUES).withDefault(DEFAULT_SORT),
}

/**
 * URL-backed filter & column sort state (`?q=&key=&sort=`) via `nuqs` (Spec 005 FR-7).
 * - Uses `history: 'replace'` and `clearOnDefault: true`.
 * - Debounces typing in `q` (200ms) while clearing updates immediately.
 * - `clearFilters` resets only `q` and `key`, preserving `sort`.
 */
export function useChordSheetFilters() {
  const [filters, setFilters] = useQueryStates(filterParsers, {
    history: 'replace',
    clearOnDefault: true,
  })

  const { column: sortColumn, direction: sortDirection } = parseChordSheetSort(
    filters.sort,
  )

  const setQuery = (q: string) => {
    void setFilters(
      { q },
      { limitUrlUpdates: q === '' ? undefined : debounce(200) },
    )
  }

  const setInstrument = (instrument: ChordSheetInstrumentFilter) => {
    void setFilters({ instrument })
  }

  const setKey = (key: ChordSheetKeyFilter) => {
    void setFilters({ key })
  }

  const setSort = (sort: ChordSheetSort) => {
    void setFilters({ sort })
  }

  const toggleColumnSort = (column: ChordSheetSortColumn) => {
    void setFilters({
      sort: toggleChordSheetColumnSort(filters.sort, column),
    })
  }

  const clearFilters = () => {
    void setFilters({
      q: '',
      instrument: ALL_INSTRUMENTS_FILTER_VALUE,
      key: ALL_KEYS_FILTER_VALUE,
    })
  }

  const hasActiveFilters =
    filters.q.trim().length > 0 ||
    filters.instrument !== ALL_INSTRUMENTS_FILTER_VALUE ||
    filters.key !== ALL_KEYS_FILTER_VALUE

  const searchParams = new URLSearchParams()
  if (filters.q.trim().length > 0) searchParams.set('q', filters.q)
  if (filters.instrument !== ALL_INSTRUMENTS_FILTER_VALUE) {
    searchParams.set('instrument', filters.instrument)
  }
  if (filters.key !== ALL_KEYS_FILTER_VALUE) searchParams.set('key', filters.key)
  if (filters.sort !== DEFAULT_SORT) searchParams.set('sort', filters.sort)
  const serialized = searchParams.toString()
  const currentSearch = serialized ? `?${serialized}` : ''

  return {
    filters: filters as ChordSheetFilters,
    sortColumn,
    sortDirection,
    hasActiveFilters,
    currentSearch,
    setQuery,
    setInstrument,
    setKey,
    setSort,
    toggleColumnSort,
    clearFilters,
  }
}
