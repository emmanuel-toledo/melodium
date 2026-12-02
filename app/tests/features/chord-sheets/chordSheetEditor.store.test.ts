import { beforeEach, describe, expect, it } from 'vitest'
import {
  CHORD_SHEET_EDITOR_STORAGE_KEY,
  useChordSheetEditorStore,
} from '@/features/chord-sheets/stores/chordSheetEditor.store'

describe('useChordSheetEditorStore (Spec 003 v1.4.0 FR-18, D34)', () => {
  beforeEach(() => {
    localStorage.clear()
    useChordSheetEditorStore.getState().resetPanelPreferences()
  })

  it('starts with both panels open and persists manual toggles cleanly', () => {
    expect(useChordSheetEditorStore.getState()).toMatchObject({
      leftPanelOpen: true,
      rightPanelOpen: true,
      hasCustomPanelLayout: false,
    })

    // Toggling left panel preserves sibling right state and records custom preference
    useChordSheetEditorStore.getState().toggleLeftPanel(true, true)
    expect(useChordSheetEditorStore.getState()).toMatchObject({
      leftPanelOpen: false,
      rightPanelOpen: true,
      hasCustomPanelLayout: true,
    })

    // Toggling right panel preserves sibling left state
    useChordSheetEditorStore.getState().toggleRightPanel(false, true)
    expect(useChordSheetEditorStore.getState()).toMatchObject({
      leftPanelOpen: false,
      rightPanelOpen: false,
      hasCustomPanelLayout: true,
    })

    const raw = localStorage.getItem(CHORD_SHEET_EDITOR_STORAGE_KEY)
    expect(raw).not.toBeNull()
    expect(JSON.parse(raw!).state).toEqual({
      leftPanelOpen: false,
      rightPanelOpen: false,
      hasCustomPanelLayout: true,
    })

    // openRightPanel expands right while preserving current left visibility
    useChordSheetEditorStore.getState().openRightPanel(false)
    expect(useChordSheetEditorStore.getState()).toMatchObject({
      leftPanelOpen: false,
      rightPanelOpen: true,
      hasCustomPanelLayout: true,
    })
  })

  it('falls back safely to defaults when localStorage contains corrupt or mistyped fields (EC-40)', async () => {
    localStorage.setItem(
      CHORD_SHEET_EDITOR_STORAGE_KEY,
      JSON.stringify({
        state: {
          leftPanelOpen: 'invalid',
          rightPanelOpen: 123,
          hasCustomPanelLayout: null,
        },
        version: 0,
      }),
    )

    await useChordSheetEditorStore.persist.rehydrate()

    expect(useChordSheetEditorStore.getState()).toMatchObject({
      leftPanelOpen: true,
      rightPanelOpen: true,
      hasCustomPanelLayout: false,
    })
  })

  it('rehydrates valid persisted boolean preferences across sessions', async () => {
    localStorage.setItem(
      CHORD_SHEET_EDITOR_STORAGE_KEY,
      JSON.stringify({
        state: {
          leftPanelOpen: false,
          rightPanelOpen: true,
          hasCustomPanelLayout: true,
        },
        version: 0,
      }),
    )

    await useChordSheetEditorStore.persist.rehydrate()

    expect(useChordSheetEditorStore.getState()).toMatchObject({
      leftPanelOpen: false,
      rightPanelOpen: true,
      hasCustomPanelLayout: true,
    })
  })
})
