import { describe, expect, it } from 'vitest'
import type { ChordSheet } from '@/features/chord-sheets/interfaces/chordSheet.interface'
import {
  filterAndSortChordSheets,
  normalizeSearchText,
  parseChordSheetSort,
  toggleChordSheetColumnSort,
} from '@/features/chord-sheets/utils/filterAndSortChordSheets'

function makeSheet(
  overrides: Partial<ChordSheet> & { id: string },
): ChordSheet {
  return {
    type: 'chord-sheet',
    authorId: 'user-1',
    name: 'Sin título',
    instrument: 'guitar',
    key: null,
    tempo: null,
    capo: 0,
    content: '[Am] [G] [C] [F]',
    createdAt: new Date(2026, 10, 1, 10, 0),
    updatedAt: new Date(2026, 10, 1, 10, 0),
    ...overrides,
  }
}

describe('filterAndSortChordSheets (Spec 005 FR-6 / EC-1 / EC-4)', () => {
  const sheets: ChordSheet[] = [
    makeSheet({
      id: 'b',
      name: 'Canción de Otoño',
      key: 'Am',
      tempo: 120,
      capo: 2,
      createdAt: new Date(2026, 10, 10),
      updatedAt: new Date(2026, 10, 12),
    }),
    makeSheet({
      id: 'a',
      name: 'Acústica en Sol',
      key: 'G',
      tempo: 80,
      capo: 10,
      createdAt: new Date(2026, 10, 20),
      updatedAt: new Date(2026, 10, 25),
    }),
    makeSheet({
      id: 'c',
      name: 'Bossa sin tonalidad',
      key: null,
      tempo: null,
      capo: 0,
      createdAt: new Date(2026, 10, 15),
      updatedAt: new Date(2026, 10, 18),
    }),
    makeSheet({
      id: 'd',
      name: 'Acústica en Sol',
      key: 'C',
      tempo: 95,
      capo: 0,
      createdAt: new Date(2026, 10, 20),
      updatedAt: new Date(2026, 10, 25),
    }),
  ]

  it('normalizes Spanish accents and casing cleanly', () => {
    expect(normalizeSearchText('  Canción ACÚSTICA  ')).toBe('cancion acustica')
  })

  it('parses and toggles column sorts with column-specific default directions', () => {
    expect(parseChordSheetSort('updated-desc')).toEqual({
      column: 'updated',
      direction: 'desc',
    })
    expect(parseChordSheetSort('tempo-asc')).toEqual({
      column: 'tempo',
      direction: 'asc',
    })

    // Toggling active column flips asc <-> desc
    expect(toggleChordSheetColumnSort('updated-desc', 'updated')).toBe(
      'updated-asc',
    )
    expect(toggleChordSheetColumnSort('updated-asc', 'updated')).toBe(
      'updated-desc',
    )
    expect(toggleChordSheetColumnSort('name-asc', 'name')).toBe('name-desc')
    expect(toggleChordSheetColumnSort('name-desc', 'name')).toBe('name-asc')

    // Activating an inactive column uses its default direction (desc for updated, asc for others)
    expect(toggleChordSheetColumnSort('updated-desc', 'name')).toBe('name-asc')
    expect(toggleChordSheetColumnSort('updated-desc', 'tempo')).toBe(
      'tempo-asc',
    )
    expect(toggleChordSheetColumnSort('updated-desc', 'capo')).toBe('capo-asc')
    expect(toggleChordSheetColumnSort('name-asc', 'updated')).toBe(
      'updated-desc',
    )
  })

  it('filters by name ignoring case and diacritics', () => {
    const result = filterAndSortChordSheets(sheets, {
      q: 'cancion',
      instrument: 'all',
      key: 'all',
      sort: 'updated-desc',
    })
    expect(result.map((s) => s.id)).toEqual(['b'])

    const upper = filterAndSortChordSheets(sheets, {
      q: 'ACUSTICA',
      instrument: 'all',
      key: 'all',
      sort: 'updated-desc',
    })
    // Deterministic id asc tie-breaker when updatedAt, createdAt, and name match
    expect(upper.map((s) => s.id)).toEqual(['a', 'd'])
  })

  it('filters by instrument (guitar | piano | all) and sorts piano sheets nulls-last under capo', () => {
    const mixed: ChordSheet[] = [
      ...sheets,
      makeSheet({
        id: 'p1',
        name: 'Balada en Piano',
        instrument: 'piano',
        key: 'C',
        tempo: 72,
        capo: 0,
        createdAt: new Date(2026, 10, 22),
        updatedAt: new Date(2026, 10, 28),
      }),
    ]

    expect(
      filterAndSortChordSheets(mixed, {
        q: '',
        instrument: 'piano',
        key: 'all',
        sort: 'updated-desc',
      }).map((s) => s.id),
    ).toEqual(['p1'])

    expect(
      filterAndSortChordSheets(mixed, {
        q: '',
        instrument: 'guitar',
        key: 'all',
        sort: 'updated-desc',
      }).map((s) => s.id),
    ).toEqual(['a', 'd', 'c', 'b'])

    // Instrument sort distinguishes Guitarra vs Piano
    expect(
      filterAndSortChordSheets(mixed, {
        q: '',
        instrument: 'all',
        key: 'all',
        sort: 'instrument-asc',
      }).map((s) => s.id),
    ).toEqual(['a', 'd', 'c', 'b', 'p1'])
    expect(
      filterAndSortChordSheets(mixed, {
        q: '',
        instrument: 'all',
        key: 'all',
        sort: 'instrument-desc',
      }).map((s) => s.id),
    ).toEqual(['p1', 'a', 'd', 'c', 'b'])

    // Piano rows always sort last under capo-asc AND capo-desc (Spec 008 FR-9 / D8)
    expect(
      filterAndSortChordSheets(mixed, {
        q: '',
        instrument: 'all',
        key: 'all',
        sort: 'capo-asc',
      }).map((s) => s.id),
    ).toEqual(['d', 'c', 'b', 'a', 'p1'])
    expect(
      filterAndSortChordSheets(mixed, {
        q: '',
        instrument: 'all',
        key: 'all',
        sort: 'capo-desc',
      }).map((s) => s.id),
    ).toEqual(['a', 'b', 'd', 'c', 'p1'])
  })

  it('filters by exact musical key or "none" (Sin tonalidad)', () => {
    const amOnly = filterAndSortChordSheets(sheets, {
      q: '',
      instrument: 'all',
      key: 'Am',
      sort: 'updated-desc',
    })
    expect(amOnly.map((s) => s.id)).toEqual(['b'])

    const keyless = filterAndSortChordSheets(sheets, {
      q: '',
      instrument: 'all',
      key: 'none',
      sort: 'updated-desc',
    })
    expect(keyless.map((s) => s.id)).toEqual(['c'])
  })

  it('sorts by updatedAt asc/desc and name asc/desc with Spanish collation', () => {
    expect(
      filterAndSortChordSheets(sheets, {
        q: '',
        instrument: 'all',
        key: 'all',
        sort: 'updated-desc',
      }).map((s) => s.id),
    ).toEqual(['a', 'd', 'c', 'b'])

    expect(
      filterAndSortChordSheets(sheets, {
        q: '',
        instrument: 'all',
        key: 'all',
        sort: 'updated-asc',
      }).map((s) => s.id),
    ).toEqual(['b', 'c', 'a', 'd'])

    expect(
      filterAndSortChordSheets(sheets, {
        q: '',
        instrument: 'all',
        key: 'all',
        sort: 'name-asc',
      }).map((s) => s.id),
    ).toEqual(['a', 'd', 'c', 'b'])

    expect(
      filterAndSortChordSheets(sheets, {
        q: '',
        instrument: 'all',
        key: 'all',
        sort: 'name-desc',
      }).map((s) => s.id),
    ).toEqual(['b', 'c', 'a', 'd'])
  })

  it('sorts by instrument asc/desc deterministically', () => {
    expect(
      filterAndSortChordSheets(sheets, {
        q: '',
        instrument: 'all',
        key: 'all',
        sort: 'instrument-asc',
      }).map((s) => s.id),
    ).toEqual(['a', 'd', 'c', 'b'])

    expect(
      filterAndSortChordSheets(sheets, {
        q: '',
        instrument: 'all',
        key: 'all',
        sort: 'instrument-desc',
      }).map((s) => s.id),
    ).toEqual(['a', 'd', 'c', 'b'])
  })

  it('sorts by musical key in canonical order with null keys always last', () => {
    // Canonical order: C (0), G (7), Am (21), null (last)
    expect(
      filterAndSortChordSheets(sheets, {
        q: '',
        instrument: 'all',
        key: 'all',
        sort: 'key-asc',
      }).map((s) => s.id),
    ).toEqual(['d', 'a', 'b', 'c'])

    // Descending: Am, G, C, null (still last!)
    expect(
      filterAndSortChordSheets(sheets, {
        q: '',
        instrument: 'all',
        key: 'all',
        sort: 'key-desc',
      }).map((s) => s.id),
    ).toEqual(['b', 'a', 'd', 'c'])
  })

  it('sorts by numeric BPM with null tempo always last in both directions', () => {
    // Numeric: 80 < 95 < 120, null last
    expect(
      filterAndSortChordSheets(sheets, {
        q: '',
        instrument: 'all',
        key: 'all',
        sort: 'tempo-asc',
      }).map((s) => s.id),
    ).toEqual(['a', 'd', 'b', 'c'])

    // Numeric desc: 120 > 95 > 80, null still last
    expect(
      filterAndSortChordSheets(sheets, {
        q: '',
        instrument: 'all',
        key: 'all',
        sort: 'tempo-desc',
      }).map((s) => s.id),
    ).toEqual(['b', 'd', 'a', 'c'])
  })

  it('sorts by numeric capo fret (0 < 2 < 10)', () => {
    // Ties on capo=0 broken by updatedAt desc ('d' before 'c')
    expect(
      filterAndSortChordSheets(sheets, {
        q: '',
        instrument: 'all',
        key: 'all',
        sort: 'capo-asc',
      }).map((s) => s.id),
    ).toEqual(['d', 'c', 'b', 'a'])

    expect(
      filterAndSortChordSheets(sheets, {
        q: '',
        instrument: 'all',
        key: 'all',
        sort: 'capo-desc',
      }).map((s) => s.id),
    ).toEqual(['a', 'b', 'd', 'c'])
  })

  it('breaks ties by updatedAt desc, then createdAt desc, then id asc', () => {
    const ties = [
      makeSheet({
        id: 'old-created',
        name: 'Lamento',
        tempo: null,
        createdAt: new Date(2026, 9, 1),
        updatedAt: new Date(2026, 10, 5),
      }),
      makeSheet({
        id: 'new-created',
        name: 'Lamento',
        tempo: null,
        createdAt: new Date(2026, 10, 1),
        updatedAt: new Date(2026, 10, 5),
      }),
      makeSheet({
        id: 'newest-updated',
        name: 'Lamento',
        tempo: null,
        createdAt: new Date(2026, 8, 1),
        updatedAt: new Date(2026, 10, 10),
      }),
    ]

    expect(
      filterAndSortChordSheets(ties, {
        q: '',
        instrument: 'all',
        key: 'all',
        sort: 'tempo-asc',
      }).map((s) => s.id),
    ).toEqual(['newest-updated', 'new-created', 'old-created'])
  })
})
