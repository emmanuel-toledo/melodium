import { beforeEach, describe, expect, it } from 'vitest'
import {
  CHORD_SHEET_DETAIL_STORAGE_KEY,
  useChordSheetDetailStore,
} from '@/features/chord-sheets/stores/chordSheetDetail.store'

describe('useChordSheetDetailStore (Spec 006 FR-3, FR-7, EC-5)', () => {
  beforeEach(() => {
    localStorage.clear()
    useChordSheetDetailStore.getState().resetDetailPreferences()
  })

  it('starts with default reading preferences and persists manual toggles and font scale steps cleanly', () => {
    expect(useChordSheetDetailStore.getState()).toMatchObject({
      chordsPanelOpen: true,
      hasCustomChordsLayout: false,
      readerFontScale: 'md',
    })

    // Toggle desktop chords panel closed
    useChordSheetDetailStore.getState().toggleChordsPanel(true)
    expect(useChordSheetDetailStore.getState()).toMatchObject({
      chordsPanelOpen: false,
      hasCustomChordsLayout: true,
    })

    // Increase font scale md -> lg -> xl -> xl (clamped at upper bound)
    useChordSheetDetailStore.getState().increaseFontScale()
    expect(useChordSheetDetailStore.getState().readerFontScale).toBe('lg')
    useChordSheetDetailStore.getState().increaseFontScale()
    expect(useChordSheetDetailStore.getState().readerFontScale).toBe('xl')
    useChordSheetDetailStore.getState().increaseFontScale()
    expect(useChordSheetDetailStore.getState().readerFontScale).toBe('xl')

    // Decrease font scale xl -> lg -> md -> sm -> sm (clamped at lower bound)
    useChordSheetDetailStore.getState().decreaseFontScale()
    expect(useChordSheetDetailStore.getState().readerFontScale).toBe('lg')
    useChordSheetDetailStore.getState().decreaseFontScale()
    expect(useChordSheetDetailStore.getState().readerFontScale).toBe('md')
    useChordSheetDetailStore.getState().decreaseFontScale()
    expect(useChordSheetDetailStore.getState().readerFontScale).toBe('sm')
    useChordSheetDetailStore.getState().decreaseFontScale()
    expect(useChordSheetDetailStore.getState().readerFontScale).toBe('sm')

    const raw = localStorage.getItem(CHORD_SHEET_DETAIL_STORAGE_KEY)
    expect(raw).not.toBeNull()
    expect(JSON.parse(raw!).state).toEqual({
      chordsPanelOpen: false,
      hasCustomChordsLayout: true,
      readerFontScale: 'sm',
    })

    // Reset font scale returns to md; setFontScale sets explicitly
    useChordSheetDetailStore.getState().resetFontScale()
    expect(useChordSheetDetailStore.getState().readerFontScale).toBe('md')
    useChordSheetDetailStore.getState().setFontScale('xl')
    expect(useChordSheetDetailStore.getState().readerFontScale).toBe('xl')
  })

  it('falls back safely to defaults when localStorage contains corrupt or invalid fields (EC-5)', async () => {
    localStorage.setItem(
      CHORD_SHEET_DETAIL_STORAGE_KEY,
      JSON.stringify({
        state: {
          chordsPanelOpen: 'yes',
          hasCustomChordsLayout: 42,
          readerFontScale: 'giant',
        },
        version: 0,
      }),
    )

    await useChordSheetDetailStore.persist.rehydrate()

    expect(useChordSheetDetailStore.getState()).toMatchObject({
      chordsPanelOpen: true,
      hasCustomChordsLayout: false,
      readerFontScale: 'md',
    })
  })

  it('rehydrates valid persisted preferences across sessions', async () => {
    localStorage.setItem(
      CHORD_SHEET_DETAIL_STORAGE_KEY,
      JSON.stringify({
        state: {
          chordsPanelOpen: false,
          hasCustomChordsLayout: true,
          readerFontScale: 'lg',
        },
        version: 0,
      }),
    )

    await useChordSheetDetailStore.persist.rehydrate()

    expect(useChordSheetDetailStore.getState()).toMatchObject({
      chordsPanelOpen: false,
      hasCustomChordsLayout: true,
      readerFontScale: 'lg',
    })
  })
})
