import { describe, expect, it } from 'vitest'
import type { ChordSheet } from '@/features/chord-sheets/interfaces/chordSheet.interface'
import {
  filterAndSortChordSheets,
  normalizeSearchText,
} from '@/features/chord-sheets/utils/filterAndSortChordSheets'

function makeSheet(overrides: Partial<ChordSheet> & { id: string }): ChordSheet {
  return {
    type: 'chord-sheet',
    authorId: 'user-1',
    name: 'Sin título',
    instrument: 'guitar',
    key: null,
    tempo: null,
    capo: 0,
    content: 'Am G C F',
    createdAt: new Date(2026, 10, 1, 10, 0),
    updatedAt: new Date(2026, 10, 1, 10, 0),
    ...overrides,
  }
}

describe('filterAndSortChordSheets (FR-6 / EC-3 / EC-5 / EC-29)', () => {
  const sheets: ChordSheet[] = [
    makeSheet({
      id: 'b',
      name: 'Canción de Otoño',
      key: 'Am',
      createdAt: new Date(2026, 10, 10),
    }),
    makeSheet({
      id: 'a',
      name: 'Acústica en Sol',
      key: 'G',
      createdAt: new Date(2026, 10, 20),
    }),
    makeSheet({
      id: 'c',
      name: 'Bossa sin tonalidad',
      key: null,
      createdAt: new Date(2026, 10, 15),
    }),
    makeSheet({
      id: 'd',
      name: 'Acústica en Sol',
      key: 'G',
      createdAt: new Date(2026, 10, 20),
    }),
  ]

  it('normalizes Spanish accents and casing cleanly', () => {
    expect(normalizeSearchText('  Canción ACÚSTICA  ')).toBe('cancion acustica')
  })

  it('filters by name ignoring case and diacritics', () => {
    const result = filterAndSortChordSheets(sheets, {
      q: 'cancion',
      key: 'all',
      sort: 'created-desc',
    })
    expect(result.map((s) => s.id)).toEqual(['b'])

    const upper = filterAndSortChordSheets(sheets, {
      q: 'ACUSTICA',
      key: 'all',
      sort: 'created-desc',
    })
    expect(upper.map((s) => s.id)).toEqual(['a', 'd'])
  })

  it('filters by exact musical key or "none" (Sin tonalidad)', () => {
    const amOnly = filterAndSortChordSheets(sheets, {
      q: '',
      key: 'Am',
      sort: 'created-desc',
    })
    expect(amOnly.map((s) => s.id)).toEqual(['b'])

    const keyless = filterAndSortChordSheets(sheets, {
      q: '',
      key: 'none',
      sort: 'created-desc',
    })
    expect(keyless.map((s) => s.id)).toEqual(['c'])
  })

  it('sorts across all 4 modes with Spanish collation and deterministic tie-breaking', () => {
    expect(
      filterAndSortChordSheets(sheets, {
        q: '',
        key: 'all',
        sort: 'created-desc',
      }).map((s) => s.id),
    ).toEqual(['a', 'd', 'c', 'b'])

    expect(
      filterAndSortChordSheets(sheets, {
        q: '',
        key: 'all',
        sort: 'created-asc',
      }).map((s) => s.id),
    ).toEqual(['b', 'c', 'a', 'd'])

    expect(
      filterAndSortChordSheets(sheets, {
        q: '',
        key: 'all',
        sort: 'name-asc',
      }).map((s) => s.id),
    ).toEqual(['a', 'd', 'c', 'b'])

    expect(
      filterAndSortChordSheets(sheets, {
        q: '',
        key: 'all',
        sort: 'name-desc',
      }).map((s) => s.id),
    ).toEqual(['b', 'c', 'a', 'd'])
  })

  it('breaks name ties by createdAt desc before id asc', () => {
    const duplicates = [
      makeSheet({ id: 'old', name: 'Lamento', createdAt: new Date(2026, 9, 1) }),
      makeSheet({ id: 'new', name: 'Lamento', createdAt: new Date(2026, 10, 1) }),
    ]
    expect(
      filterAndSortChordSheets(duplicates, {
        q: '',
        key: 'all',
        sort: 'name-asc',
      }).map((s) => s.id),
    ).toEqual(['new', 'old'])
  })
})
