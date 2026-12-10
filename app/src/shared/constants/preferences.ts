export type ThemePreference = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'
export type AccentColor = 'violet' | 'indigo' | 'emerald' | 'amber' | 'coral'
export type ReaderFontScale = 'sm' | 'md' | 'lg' | 'xl'
export type StudioPanelMode = 'auto' | 'open' | 'closed'

export type PreferencesSyncStatus =
  | 'idle'
  | 'loading'
  | 'saving'
  | 'synced'
  | 'error'

export type PreferencesFailedPhase = 'subscribe' | 'write' | null

export interface SyncedUserPreferences {
  theme: ThemePreference
  accentColor: AccentColor
  readerFontScale: ReaderFontScale
  leftHandedChords: boolean
  detailChordsPanelMode: StudioPanelMode
  editorLeftPanelMode: StudioPanelMode
  editorRightPanelMode: StudioPanelMode
  playbackShowChords: boolean
  playbackShowChordDiagrams: boolean
  playbackScrollSpeed: number
  playbackHighlightEnabled: boolean
}

export type SyncedPreferenceKey = keyof SyncedUserPreferences

export const PREFERENCES_STORAGE_KEY = 'melodium:preferences' as const
export const LEGACY_THEME_STORAGE_KEY = 'theme' as const
export const LEGACY_DETAIL_STORAGE_KEY = 'melodium:chord-sheet-detail-ui' as const
export const LEGACY_EDITOR_STORAGE_KEY = 'melodium:chord-sheet-editor-ui' as const

export const THEME_PREFERENCES: readonly ThemePreference[] = [
  'system',
  'light',
  'dark',
] as const

export const ACCENT_COLORS: readonly AccentColor[] = [
  'violet',
  'indigo',
  'emerald',
  'amber',
  'coral',
] as const

export const STUDIO_PANEL_MODES: readonly StudioPanelMode[] = [
  'auto',
  'open',
  'closed',
] as const

export const DEFAULT_READER_FONT_SCALE: ReaderFontScale = 'md'

export const PLAYBACK_SCROLL_SPEED_MIN = 1 as const
export const PLAYBACK_SCROLL_SPEED_MAX = 10 as const
export const PLAYBACK_SCROLL_SPEED_STEP = 0.5 as const
export const DEFAULT_PLAYBACK_SCROLL_SPEED = 3 as const

export const READER_FONT_SCALES: readonly {
  id: ReaderFontScale
  label: string
  percentage: number
}[] = [
  { id: 'sm', label: '88%', percentage: 88 },
  { id: 'md', label: '100%', percentage: 100 },
  { id: 'lg', label: '119%', percentage: 119 },
  { id: 'xl', label: '138%', percentage: 138 },
] as const

export const SYNCED_PREFERENCE_KEYS: readonly SyncedPreferenceKey[] = [
  'theme',
  'accentColor',
  'readerFontScale',
  'leftHandedChords',
  'detailChordsPanelMode',
  'editorLeftPanelMode',
  'editorRightPanelMode',
  'playbackShowChords',
  'playbackShowChordDiagrams',
  'playbackScrollSpeed',
  'playbackHighlightEnabled',
] as const

export const DEFAULT_PREFERENCES: SyncedUserPreferences = {
  theme: 'system',
  accentColor: 'violet',
  readerFontScale: DEFAULT_READER_FONT_SCALE,
  leftHandedChords: false,
  detailChordsPanelMode: 'auto',
  editorLeftPanelMode: 'auto',
  editorRightPanelMode: 'auto',
  playbackShowChords: true,
  playbackShowChordDiagrams: false,
  playbackScrollSpeed: DEFAULT_PLAYBACK_SCROLL_SPEED,
  playbackHighlightEnabled: true,
}

export const THEME_COLOR_HEX: Record<ResolvedTheme, string> = {
  light: '#ffffff',
  dark: '#171717',
}

const VALID_THEME_SET = new Set<string>(THEME_PREFERENCES)
const VALID_ACCENT_SET = new Set<string>(ACCENT_COLORS)
const VALID_FONT_SCALE_SET = new Set<string>(
  READER_FONT_SCALES.map((scale) => scale.id),
)
const VALID_PANEL_MODE_SET = new Set<string>(STUDIO_PANEL_MODES)
const VALID_SYNCED_KEY_SET = new Set<string>(SYNCED_PREFERENCE_KEYS)

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === 'string' && VALID_THEME_SET.has(value)
}

export function isAccentColor(value: unknown): value is AccentColor {
  return typeof value === 'string' && VALID_ACCENT_SET.has(value)
}

export function isReaderFontScale(value: unknown): value is ReaderFontScale {
  return typeof value === 'string' && VALID_FONT_SCALE_SET.has(value)
}

export function isStudioPanelMode(value: unknown): value is StudioPanelMode {
  return typeof value === 'string' && VALID_PANEL_MODE_SET.has(value)
}

export function isSyncedPreferenceKey(
  value: unknown,
): value is SyncedPreferenceKey {
  return typeof value === 'string' && VALID_SYNCED_KEY_SET.has(value)
}

export function isPlaybackScrollSpeed(value: unknown): value is number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return false
  if (
    value < PLAYBACK_SCROLL_SPEED_MIN ||
    value > PLAYBACK_SCROLL_SPEED_MAX
  ) {
    return false
  }
  return Math.round(value * 2) === value * 2
}

export function sanitizePlaybackScrollSpeed(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return DEFAULT_PLAYBACK_SCROLL_SPEED
  }
  const clamped = Math.min(
    PLAYBACK_SCROLL_SPEED_MAX,
    Math.max(PLAYBACK_SCROLL_SPEED_MIN, value),
  )
  return Math.round(clamped * 2) / 2
}

export function formatPlaybackSpeed(speed: number): string {
  const safe = sanitizePlaybackScrollSpeed(speed)
  return Number.isInteger(safe) ? String(safe) : safe.toFixed(1)
}

export function sanitizePreferences(raw: unknown): SyncedUserPreferences {
  const input =
    typeof raw === 'object' && raw !== null
      ? (raw as Record<string, unknown>)
      : {}

  return {
    theme: isThemePreference(input.theme)
      ? input.theme
      : DEFAULT_PREFERENCES.theme,
    accentColor: isAccentColor(input.accentColor)
      ? input.accentColor
      : DEFAULT_PREFERENCES.accentColor,
    readerFontScale: isReaderFontScale(input.readerFontScale)
      ? input.readerFontScale
      : DEFAULT_PREFERENCES.readerFontScale,
    leftHandedChords:
      typeof input.leftHandedChords === 'boolean'
        ? input.leftHandedChords
        : DEFAULT_PREFERENCES.leftHandedChords,
    detailChordsPanelMode: isStudioPanelMode(input.detailChordsPanelMode)
      ? input.detailChordsPanelMode
      : DEFAULT_PREFERENCES.detailChordsPanelMode,
    editorLeftPanelMode: isStudioPanelMode(input.editorLeftPanelMode)
      ? input.editorLeftPanelMode
      : DEFAULT_PREFERENCES.editorLeftPanelMode,
    editorRightPanelMode: isStudioPanelMode(input.editorRightPanelMode)
      ? input.editorRightPanelMode
      : DEFAULT_PREFERENCES.editorRightPanelMode,
    playbackShowChords:
      typeof input.playbackShowChords === 'boolean'
        ? input.playbackShowChords
        : DEFAULT_PREFERENCES.playbackShowChords,
    playbackShowChordDiagrams:
      typeof input.playbackShowChordDiagrams === 'boolean'
        ? input.playbackShowChordDiagrams
        : DEFAULT_PREFERENCES.playbackShowChordDiagrams,
    playbackScrollSpeed: isPlaybackScrollSpeed(input.playbackScrollSpeed)
      ? input.playbackScrollSpeed
      : DEFAULT_PREFERENCES.playbackScrollSpeed,
    playbackHighlightEnabled:
      typeof input.playbackHighlightEnabled === 'boolean'
        ? input.playbackHighlightEnabled
        : DEFAULT_PREFERENCES.playbackHighlightEnabled,
  }
}

export function isDefaultPreferences(prefs: SyncedUserPreferences): boolean {
  return (
    prefs.theme === DEFAULT_PREFERENCES.theme &&
    prefs.accentColor === DEFAULT_PREFERENCES.accentColor &&
    prefs.readerFontScale === DEFAULT_PREFERENCES.readerFontScale &&
    prefs.leftHandedChords === DEFAULT_PREFERENCES.leftHandedChords &&
    prefs.detailChordsPanelMode === DEFAULT_PREFERENCES.detailChordsPanelMode &&
    prefs.editorLeftPanelMode === DEFAULT_PREFERENCES.editorLeftPanelMode &&
    prefs.editorRightPanelMode === DEFAULT_PREFERENCES.editorRightPanelMode &&
    prefs.playbackShowChords === DEFAULT_PREFERENCES.playbackShowChords &&
    prefs.playbackShowChordDiagrams ===
      DEFAULT_PREFERENCES.playbackShowChordDiagrams &&
    prefs.playbackScrollSpeed === DEFAULT_PREFERENCES.playbackScrollSpeed &&
    prefs.playbackHighlightEnabled === DEFAULT_PREFERENCES.playbackHighlightEnabled
  )
}
