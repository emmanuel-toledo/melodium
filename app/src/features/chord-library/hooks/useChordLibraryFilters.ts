import { useState } from 'react'
import {
  debounce,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from 'nuqs'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  DEFAULT_INSTRUMENT,
  INSTRUMENT_IDS,
  MAJOR_MUSICAL_KEYS,
} from '@/shared/constants/instruments'
import type { ChordLibraryFilterState } from '@/shared/interfaces/chordDiagram.interface'
import type {
  ChordQualityFilter,
  ChordRootFilter,
  InstrumentId,
} from '@/shared/types/music.type'
import { CHORD_QUALITIES, getChordTheoryInfo } from '@/shared/utils/chordTheory'

const VALID_ROOT_FILTERS: readonly ChordRootFilter[] = [
  'all',
  ...MAJOR_MUSICAL_KEYS,
]

const VALID_QUALITY_FILTERS: readonly ChordQualityFilter[] = [
  'all',
  ...CHORD_QUALITIES.map((quality) => quality.id),
]

const filterParsers = {
  instrument: parseAsStringLiteral(INSTRUMENT_IDS).withDefault(
    DEFAULT_INSTRUMENT,
  ),
  q: parseAsString.withDefault(''),
  root: parseAsStringLiteral(VALID_ROOT_FILTERS).withDefault('all'),
  quality: parseAsStringLiteral(VALID_QUALITY_FILTERS).withDefault('all'),
}

function buildLibrarySearchParams(
  currentSearch: string,
  filters: {
    instrument: InstrumentId
    q: string
    root: ChordRootFilter
    quality: ChordQualityFilter
  },
  chord: string | null,
): string {
  const params = new URLSearchParams(currentSearch)

  if (filters.instrument === DEFAULT_INSTRUMENT) {
    params.delete('instrument')
  } else {
    params.set('instrument', filters.instrument)
  }

  if (filters.q === '') {
    params.delete('q')
  } else {
    params.set('q', filters.q)
  }

  if (filters.root === 'all') {
    params.delete('root')
  } else {
    params.set('root', filters.root)
  }

  if (filters.quality === 'all') {
    params.delete('quality')
  } else {
    params.set('quality', filters.quality)
  }

  if (chord) {
    params.set('chord', chord)
  } else {
    params.delete('chord')
  }

  const serialized = params.toString()
  return serialized ? `?${serialized}` : ''
}

/**
 * URL-synced filter & modal inspection state for `/chord-library` (`Spec 009 FR-4 / D5`):
 * - Filters (`instrument`, `q`, `root`, `quality`) use `nuqs` (`history: 'replace'`,
 *   `clearOnDefault: true`, `shallow: false`) so React Router's `location` stays synchronized
 *   without resetting scroll.
 * - Inspected modal chord (`chord`) uses React Router `navigate` (`replace: false`,
 *   `preventScrollReset: true`) with `location.key`-verified `navigate(-1)` close so browser
 *   Back closes the modal naturally, scroll position stays preserved, and external deep-links
 *   clear cleanly via `replace` without leaving Melodium.
 */
export function useChordLibraryFilters() {
  const location = useLocation()
  const navigate = useNavigate()

  const [queryFilters, setQueryFilters] = useQueryStates(filterParsers, {
    history: 'replace',
    clearOnDefault: true,
    shallow: false,
  })

  const [pushedFromState, setPushedFromState] = useState<{
    fromKey: string
    chord: string
  } | null>(null)

  const chordParam = (
    new URLSearchParams(location.search).get('chord') ?? ''
  ).trim()

  const setInstrument = (instrument: InstrumentId) => {
    void setQueryFilters({ instrument })
  }

  const setQuery = (q: string) => {
    void setQueryFilters(
      { q },
      { limitUrlUpdates: q === '' ? undefined : debounce(200) },
    )
  }

  const setRoot = (root: ChordRootFilter) => {
    void setQueryFilters({ root })
  }

  const setQuality = (quality: ChordQualityFilter) => {
    void setQueryFilters({ quality })
  }

  const clearRootAndQuality = () => {
    void setQueryFilters({ root: 'all', quality: 'all' })
  }

  const clearFilters = () => {
    void setQueryFilters({ q: '', root: 'all', quality: 'all' })
  }

  const openChord = (symbol: string) => {
    const trimmed = symbol.trim()
    if (!trimmed) return
    const hasInvalidExistingChord =
      chordParam.length > 0 && getChordTheoryInfo(chordParam) === null
    setPushedFromState(
      hasInvalidExistingChord
        ? null
        : { fromKey: location.key, chord: trimmed },
    )
    const search = buildLibrarySearchParams(
      location.search,
      queryFilters,
      trimmed,
    )
    void navigate(
      { pathname: location.pathname, search },
      { replace: hasInvalidExistingChord, preventScrollReset: true },
    )
  }

  const isVerifiedInSessionPush =
    pushedFromState !== null &&
    pushedFromState.chord === chordParam &&
    location.key !== pushedFromState.fromKey

  const closeChord = () => {
    const canPopBack = isVerifiedInSessionPush
    setPushedFromState(null)

    if (canPopBack) {
      void navigate(-1)
      return
    }

    const search = buildLibrarySearchParams(location.search, queryFilters, null)
    void navigate(
      { pathname: location.pathname, search },
      { replace: true, preventScrollReset: true },
    )
  }

  const filters: ChordLibraryFilterState = {
    query: queryFilters.q,
    root: queryFilters.root,
    quality: queryFilters.quality,
  }

  const hasActiveFilters =
    queryFilters.q.trim().length > 0 ||
    queryFilters.root !== 'all' ||
    queryFilters.quality !== 'all'

  return {
    instrument: queryFilters.instrument,
    filters,
    inspectedChordParam: chordParam,
    hasActiveFilters,
    openedInSession: isVerifiedInSessionPush,
    setInstrument,
    setQuery,
    setRoot,
    setQuality,
    clearRootAndQuality,
    clearFilters,
    openChord,
    closeChord,
  }
}
