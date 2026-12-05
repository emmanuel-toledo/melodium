import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ChordSheetReaderFontScale } from '../types/chordSheet.type'
import {
  DEFAULT_READER_FONT_SCALE,
  READER_FONT_SCALES,
} from '../utils/chordSheetConstants'

export const CHORD_SHEET_DETAIL_STORAGE_KEY = 'melodium:chord-sheet-detail-ui'

const VALID_FONT_SCALES = new Set<string>(
  READER_FONT_SCALES.map((item) => item.id),
)

export interface ChordSheetDetailUiState {
  chordsPanelOpen: boolean
  /** Becomes true after the user explicitly toggles the desktop chords panel, overriding initial `lg` adaptation. */
  hasCustomChordsLayout: boolean
  readerFontScale: ChordSheetReaderFontScale
  toggleChordsPanel: (currentOpen: boolean) => void
  increaseFontScale: () => void
  decreaseFontScale: () => void
  resetFontScale: () => void
  setFontScale: (scale: ChordSheetReaderFontScale) => void
  resetDetailPreferences: () => void
}

const DEFAULT_DETAIL_STATE = {
  chordsPanelOpen: true,
  hasCustomChordsLayout: false,
  readerFontScale: DEFAULT_READER_FONT_SCALE,
} as const

/**
 * Feature-scoped persisted UI state for the 2-panel Detail Live Reading Studio
 * (Spec 006 FR-3, FR-7, EC-5). Validates stored values on hydration so corrupt
 * `localStorage` data falls back cleanly without throwing or requiring `useEffect`.
 */
export const useChordSheetDetailStore = create<ChordSheetDetailUiState>()(
  persist(
    (set) => ({
      ...DEFAULT_DETAIL_STATE,
      toggleChordsPanel: (currentOpen) =>
        set({
          chordsPanelOpen: !currentOpen,
          hasCustomChordsLayout: true,
        }),
      increaseFontScale: () =>
        set((state) => {
          const currentIndex = READER_FONT_SCALES.findIndex(
            (item) => item.id === state.readerFontScale,
          )
          const nextIndex = Math.min(
            READER_FONT_SCALES.length - 1,
            Math.max(0, currentIndex) + 1,
          )
          return { readerFontScale: READER_FONT_SCALES[nextIndex].id }
        }),
      decreaseFontScale: () =>
        set((state) => {
          const currentIndex = READER_FONT_SCALES.findIndex(
            (item) => item.id === state.readerFontScale,
          )
          const nextIndex = Math.max(0, (currentIndex === -1 ? 1 : currentIndex) - 1)
          return { readerFontScale: READER_FONT_SCALES[nextIndex].id }
        }),
      resetFontScale: () => set({ readerFontScale: DEFAULT_READER_FONT_SCALE }),
      setFontScale: (scale) => set({ readerFontScale: scale }),
      resetDetailPreferences: () => set({ ...DEFAULT_DETAIL_STATE }),
    }),
    {
      name: CHORD_SHEET_DETAIL_STORAGE_KEY,
      partialize: (state) => ({
        chordsPanelOpen: state.chordsPanelOpen,
        hasCustomChordsLayout: state.hasCustomChordsLayout,
        readerFontScale: state.readerFontScale,
      }),
      merge: (persisted, current) => {
        const stored = persisted as
          | Partial<
              Pick<
                ChordSheetDetailUiState,
                'chordsPanelOpen' | 'hasCustomChordsLayout' | 'readerFontScale'
              >
            >
          | undefined

        return {
          ...current,
          chordsPanelOpen:
            typeof stored?.chordsPanelOpen === 'boolean'
              ? stored.chordsPanelOpen
              : DEFAULT_DETAIL_STATE.chordsPanelOpen,
          hasCustomChordsLayout:
            typeof stored?.hasCustomChordsLayout === 'boolean'
              ? stored.hasCustomChordsLayout
              : DEFAULT_DETAIL_STATE.hasCustomChordsLayout,
          readerFontScale:
            typeof stored?.readerFontScale === 'string' &&
            VALID_FONT_SCALES.has(stored.readerFontScale)
              ? (stored.readerFontScale as ChordSheetReaderFontScale)
              : DEFAULT_DETAIL_STATE.readerFontScale,
        }
      },
    },
  ),
)
