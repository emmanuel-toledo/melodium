import type {
  ChordSheetInstrumentFilter,
  ChordSheetKeyFilter,
  ChordSheetSort,
  CompositionType,
  InstrumentId,
  MusicalKey,
} from '../types/chordSheet.type'

export interface ChordSheet {
  id: string
  type: CompositionType
  authorId: string
  name: string
  instrument: InstrumentId
  key: MusicalKey | null
  tempo: number | null
  capo: number
  content: string
  createdAt: Date
  updatedAt: Date
}

export interface CreateChordSheetInput {
  name: string
  instrument: InstrumentId
  key: MusicalKey | null
  tempo: number | null
  capo: number
  content: string
}

export type UpdateChordSheetInput = CreateChordSheetInput

export interface ChordSheetFilters {
  q: string
  instrument: ChordSheetInstrumentFilter
  key: ChordSheetKeyFilter
  sort: ChordSheetSort
}

/** Router location state forwarded from List so Detail's back link restores active filters (D8). */
export interface ChordSheetNavState {
  fromSearch?: string
}
