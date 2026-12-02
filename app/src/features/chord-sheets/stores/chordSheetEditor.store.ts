import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const CHORD_SHEET_EDITOR_STORAGE_KEY = 'melodium:chord-sheet-editor-ui'

export interface ChordSheetEditorUiState {
  leftPanelOpen: boolean
  rightPanelOpen: boolean
  /** Becomes true after the user explicitly toggles or opens a panel, overriding initial `lg` adaptation. */
  hasCustomPanelLayout: boolean
  toggleLeftPanel: (currentLeftOpen: boolean, currentRightOpen: boolean) => void
  toggleRightPanel: (currentLeftOpen: boolean, currentRightOpen: boolean) => void
  openRightPanel: (currentLeftOpen: boolean) => void
  resetPanelPreferences: () => void
}

const DEFAULT_PANEL_STATE = {
  leftPanelOpen: true,
  rightPanelOpen: true,
  hasCustomPanelLayout: false,
} as const

/**
 * Feature-scoped persisted UI state for the 3-panel chord sheet studio editor
 * (Spec 003 v1.4.0 FR-18, D34). Validates stored values on hydration so corrupt
 * `localStorage` data falls back cleanly without throwing or requiring `useEffect`.
 */
export const useChordSheetEditorStore = create<ChordSheetEditorUiState>()(
  persist(
    (set) => ({
      ...DEFAULT_PANEL_STATE,
      toggleLeftPanel: (currentLeftOpen, currentRightOpen) =>
        set({
          leftPanelOpen: !currentLeftOpen,
          rightPanelOpen: currentRightOpen,
          hasCustomPanelLayout: true,
        }),
      toggleRightPanel: (currentLeftOpen, currentRightOpen) =>
        set({
          leftPanelOpen: currentLeftOpen,
          rightPanelOpen: !currentRightOpen,
          hasCustomPanelLayout: true,
        }),
      openRightPanel: (currentLeftOpen) =>
        set({
          leftPanelOpen: currentLeftOpen,
          rightPanelOpen: true,
          hasCustomPanelLayout: true,
        }),
      resetPanelPreferences: () => set({ ...DEFAULT_PANEL_STATE }),
    }),
    {
      name: CHORD_SHEET_EDITOR_STORAGE_KEY,
      partialize: (state) => ({
        leftPanelOpen: state.leftPanelOpen,
        rightPanelOpen: state.rightPanelOpen,
        hasCustomPanelLayout: state.hasCustomPanelLayout,
      }),
      merge: (persisted, current) => {
        const stored = persisted as
          | Partial<
              Pick<
                ChordSheetEditorUiState,
                'leftPanelOpen' | 'rightPanelOpen' | 'hasCustomPanelLayout'
              >
            >
          | undefined

        return {
          ...current,
          leftPanelOpen:
            typeof stored?.leftPanelOpen === 'boolean'
              ? stored.leftPanelOpen
              : DEFAULT_PANEL_STATE.leftPanelOpen,
          rightPanelOpen:
            typeof stored?.rightPanelOpen === 'boolean'
              ? stored.rightPanelOpen
              : DEFAULT_PANEL_STATE.rightPanelOpen,
          hasCustomPanelLayout:
            typeof stored?.hasCustomPanelLayout === 'boolean'
              ? stored.hasCustomPanelLayout
              : DEFAULT_PANEL_STATE.hasCustomPanelLayout,
        }
      },
    },
  ),
)
