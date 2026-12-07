import type {
  AccentColor,
  ReaderFontScale,
  StudioPanelMode,
  ThemePreference,
} from '@/shared/constants/preferences'

export interface ThemeCardOption {
  id: ThemePreference
  label: string
  description: string
}

export interface AccentColorOption {
  id: AccentColor
  label: string
  lightSwatch: string
  darkSwatch: string
}

export interface FontScaleOption {
  id: ReaderFontScale
  label: string
  percentage: number
}

export interface StudioPanelModeOption {
  id: StudioPanelMode
  label: string
}

export type StudioPanelField =
  | 'detailChordsPanelMode'
  | 'editorLeftPanelMode'
  | 'editorRightPanelMode'

export type StudioPanelModuleId = 'chord-sheets'

export interface StudioPanelOption {
  field: StudioPanelField
  label: string
  description: string
}

export interface StudioPanelGroup {
  id: StudioPanelModuleId
  moduleLabel: string
  panels: readonly StudioPanelOption[]
}
