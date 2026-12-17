import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import {
  DEFAULT_PREFERENCES,
  DEFAULT_READER_FONT_SCALE,
  formatPlaybackSpeed,
  isDefaultPreferences,
  isSyncedPreferenceKey,
  LEGACY_DETAIL_STORAGE_KEY,
  LEGACY_EDITOR_STORAGE_KEY,
  LEGACY_THEME_STORAGE_KEY,
  PLAYBACK_SCROLL_SPEED_MAX,
  PLAYBACK_SCROLL_SPEED_MIN,
  PLAYBACK_SCROLL_SPEED_STEP,
  PREFERENCES_STORAGE_KEY,
  READER_FONT_SCALES,
  sanitizePlaybackScrollSpeed,
  sanitizePreferences,
  SYNCED_PREFERENCE_KEYS,
  THEME_COLOR_HEX,
  type AccentColor,
  type PreferencesFailedPhase,
  type PreferencesSyncStatus,
  type ReaderFontScale,
  type ResolvedTheme,
  type StudioPanelMode,
  type SyncedPreferenceKey,
  type SyncedUserPreferences,
  type ThemePreference,
} from '@/shared/constants/preferences'
import type { ApiError } from '@/shared/interfaces/apiError.interface'
import { useSessionStore } from '@/shared/stores/session.store'

export {
  DEFAULT_PREFERENCES,
  formatPlaybackSpeed,
  isDefaultPreferences,
  PLAYBACK_SCROLL_SPEED_MAX,
  PLAYBACK_SCROLL_SPEED_MIN,
  PLAYBACK_SCROLL_SPEED_STEP,
  PREFERENCES_STORAGE_KEY,
  sanitizePlaybackScrollSpeed,
  sanitizePreferences,
}
export type {
  AccentColor,
  PreferencesFailedPhase,
  PreferencesSyncStatus,
  ReaderFontScale,
  ResolvedTheme,
  StudioPanelMode,
  SyncedPreferenceKey,
  SyncedUserPreferences,
  ThemePreference,
}

export interface PreferencesAnnouncement {
  id: number
  message: string
}

export interface PersistedPreferencesSlice extends SyncedUserPreferences {
  ownerUid: string | null
  pendingFields: SyncedPreferenceKey[]
  needsSeed: boolean
  /** True only when the user explicitly toggled ThemeToggle while signed out. */
  explicitUnauthTheme: boolean
}

export interface PreferencesState extends PersistedPreferencesSlice {
  /** Pure OS `prefers-color-scheme` resolution (never overwritten by manual theme override). */
  systemTheme: ResolvedTheme
  /** Effective theme currently applied to `<html class="dark">`. */
  resolvedTheme: ResolvedTheme
  syncStatus: PreferencesSyncStatus
  syncError: ApiError | null
  failedPhase: PreferencesFailedPhase
  /** Monotonic counter bumped strictly by user-initiated preference mutations (never remote hydration). */
  localChangeId: number
  /** Monotonic counter bumped when user clicks "Reintentar" in Settings. */
  retrySyncRequestId: number
  /** Store-backed polite `role="status"` message for zero-`useEffect` announcements (FR-13). */
  lastAnnouncement: PreferencesAnnouncement | null

  setTheme: (theme: ThemePreference) => void
  setAccentColor: (accentColor: AccentColor) => void
  setReaderFontScale: (readerFontScale: ReaderFontScale) => void
  increaseFontScale: () => void
  decreaseFontScale: () => void
  resetFontScale: () => void
  setLeftHandedChords: (leftHandedChords: boolean) => void
  setDetailChordsPanelMode: (mode: StudioPanelMode) => void
  toggleDetailChordsPanel: (currentOpen: boolean) => void
  setEditorLeftPanelMode: (mode: StudioPanelMode) => void
  setEditorRightPanelMode: (mode: StudioPanelMode) => void
  toggleEditorLeftPanel: (currentLeftOpen: boolean) => void
  toggleEditorRightPanel: (currentRightOpen: boolean) => void
  openEditorRightPanel: () => void
  setPlaybackShowChords: (playbackShowChords: boolean) => void
  setPlaybackShowChordDiagrams: (playbackShowChordDiagrams: boolean) => void
  setPlaybackScrollSpeed: (playbackScrollSpeed: number) => void
  setPlaybackHighlightEnabled: (playbackHighlightEnabled: boolean) => void
  resetPreferences: () => void
  announce: (message: string) => void
  clearAnnouncement: () => void

  setSystemAndResolvedTheme: (
    systemTheme: ResolvedTheme,
    resolvedTheme: ResolvedTheme,
  ) => void
  hydrateFromRemote: (
    remote: SyncedUserPreferences,
    uid: string,
    protectedKeys?: ReadonlySet<SyncedPreferenceKey>,
  ) => void
  setOwnerUid: (uid: string | null) => void
  markFieldsSynced: (keys: readonly SyncedPreferenceKey[]) => void
  setNeedsSeed: (needsSeed: boolean) => void
  setExplicitUnauthTheme: (explicitUnauthTheme: boolean) => void
  setSyncState: (
    syncStatus: PreferencesSyncStatus,
    syncError?: ApiError | null,
    failedPhase?: PreferencesFailedPhase,
  ) => void
  requestRetrySync: () => void
  clearAuthenticatedPreferences: () => void
}

function safeGetItem(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null
  } catch {
    return null
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value)
    }
  } catch {
    /* Degrade cleanly to in-memory Zustand state under SecurityError / QuotaExceededError (EC-14). */
  }
}

function safeRemoveItem(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key)
    }
  } catch {
    /* Ignore blocked storage teardown errors. */
  }
}

function parseLegacyState(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as { state?: unknown } | null
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof parsed.state === 'object' &&
      parsed.state !== null
    ) {
      return parsed.state as Record<string, unknown>
    }
    return null
  } catch {
    return null
  }
}

function migrateLegacyStorageIfPresent(): string | null {
  const legacyThemeRaw = safeGetItem(LEGACY_THEME_STORAGE_KEY)
  const legacyDetailRaw = safeGetItem(LEGACY_DETAIL_STORAGE_KEY)
  const legacyEditorRaw = safeGetItem(LEGACY_EDITOR_STORAGE_KEY)

  if (
    legacyThemeRaw === null &&
    legacyDetailRaw === null &&
    legacyEditorRaw === null
  ) {
    return null
  }

  const themeState = parseLegacyState(legacyThemeRaw)
  const detailState = parseLegacyState(legacyDetailRaw)
  const editorState = parseLegacyState(legacyEditorRaw)

  const detailChordsPanelMode: StudioPanelMode =
    detailState?.hasCustomChordsLayout === true &&
    typeof detailState.chordsPanelOpen === 'boolean'
      ? detailState.chordsPanelOpen
        ? 'open'
        : 'closed'
      : 'auto'

  const editorLeftPanelMode: StudioPanelMode =
    editorState?.hasCustomPanelLayout === true &&
    typeof editorState.leftPanelOpen === 'boolean'
      ? editorState.leftPanelOpen
        ? 'open'
        : 'closed'
      : 'auto'

  const editorRightPanelMode: StudioPanelMode =
    editorState?.hasCustomPanelLayout === true &&
    typeof editorState.rightPanelOpen === 'boolean'
      ? editorState.rightPanelOpen
        ? 'open'
        : 'closed'
      : 'auto'

  const migrated = sanitizePreferences({
    theme: themeState?.theme,
    readerFontScale: detailState?.readerFontScale,
    detailChordsPanelMode,
    editorLeftPanelMode,
    editorRightPanelMode,
  })

  const payload = JSON.stringify({
    state: {
      ...migrated,
      ownerUid: null,
      pendingFields: [],
      needsSeed: false,
      explicitUnauthTheme: false,
    } satisfies PersistedPreferencesSlice,
    version: 0,
  })

  safeSetItem(PREFERENCES_STORAGE_KEY, payload)
  safeRemoveItem(LEGACY_THEME_STORAGE_KEY)
  safeRemoveItem(LEGACY_DETAIL_STORAGE_KEY)
  safeRemoveItem(LEGACY_EDITOR_STORAGE_KEY)

  return payload
}

/**
 * Safe `StateStorage` adapter performing one-time migration and cleanup of
 * legacy `localStorage` keys (`theme`, `melodium:chord-sheet-detail-ui`,
 * `melodium:chord-sheet-editor-ui`) while isolating `SecurityError` /
 * `QuotaExceededError` (Spec 007 FR-12 / D2 / EC-1 / EC-14).
 */
export function createMigratingPreferencesStorage(): StateStorage {
  return {
    getItem: (name) => {
      const existing = safeGetItem(name)
      if (existing !== null) {
        try {
          JSON.parse(existing)
          return existing
        } catch {
          safeRemoveItem(name)
        }
      }
      if (name === PREFERENCES_STORAGE_KEY) {
        return migrateLegacyStorageIfPresent()
      }
      return null
    },
    setItem: (name, value) => {
      safeSetItem(name, value)
    },
    removeItem: (name) => {
      safeRemoveItem(name)
    },
  }
}

function mergePendingFields(
  current: readonly SyncedPreferenceKey[],
  added: readonly SyncedPreferenceKey[],
  isAuthenticated: boolean,
): SyncedPreferenceKey[] {
  if (!isAuthenticated) return [...current]
  const set = new Set<SyncedPreferenceKey>(current)
  for (const key of added) set.add(key)
  return Array.from(set)
}

function sanitizePendingFields(raw: unknown): SyncedPreferenceKey[] {
  if (!Array.isArray(raw)) return []
  const unique = new Set<SyncedPreferenceKey>()
  for (const item of raw) {
    if (isSyncedPreferenceKey(item)) unique.add(item)
  }
  return Array.from(unique)
}

export function extractSyncedPreferences(
  state: SyncedUserPreferences,
): SyncedUserPreferences {
  return {
    theme: state.theme,
    accentColor: state.accentColor,
    readerFontScale: state.readerFontScale,
    leftHandedChords: state.leftHandedChords,
    detailChordsPanelMode: state.detailChordsPanelMode,
    editorLeftPanelMode: state.editorLeftPanelMode,
    editorRightPanelMode: state.editorRightPanelMode,
    playbackShowChords: state.playbackShowChords,
    playbackShowChordDiagrams: state.playbackShowChordDiagrams,
    playbackScrollSpeed: state.playbackScrollSpeed,
    playbackHighlightEnabled: state.playbackHighlightEnabled,
  }
}

let announcementCounter = 0

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      ...DEFAULT_PREFERENCES,
      ownerUid: null,
      pendingFields: [],
      needsSeed: false,
      explicitUnauthTheme: false,
      systemTheme: 'light',
      resolvedTheme: 'light',
      syncStatus: 'idle',
      syncError: null,
      failedPhase: null,
      localChangeId: 0,
      retrySyncRequestId: 0,
      lastAnnouncement: null,

      setTheme: (theme) =>
        set((state) => {
          const session = useSessionStore.getState()
          const isLoginPath =
            typeof window !== 'undefined' &&
            /^\/login\/?$/.test(window.location.pathname)
          const isAuth =
            session.isAuthenticated ||
            (state.ownerUid !== null && !(session.loading && isLoginPath))
          if (state.theme === theme && (isAuth || state.explicitUnauthTheme)) {
            return state
          }
          return {
            theme,
            explicitUnauthTheme: isAuth ? state.explicitUnauthTheme : true,
            pendingFields: mergePendingFields(
              state.pendingFields,
              ['theme'],
              isAuth,
            ),
            localChangeId: state.localChangeId + 1,
          }
        }),

      setAccentColor: (accentColor) =>
        set((state) => {
          if (state.accentColor === accentColor) return state
          const isAuth =
            useSessionStore.getState().isAuthenticated || state.ownerUid !== null
          return {
            accentColor,
            pendingFields: mergePendingFields(
              state.pendingFields,
              ['accentColor'],
              isAuth,
            ),
            localChangeId: state.localChangeId + 1,
          }
        }),

      setReaderFontScale: (readerFontScale) =>
        set((state) => {
          if (state.readerFontScale === readerFontScale) return state
          const isAuth =
            useSessionStore.getState().isAuthenticated || state.ownerUid !== null
          return {
            readerFontScale,
            pendingFields: mergePendingFields(
              state.pendingFields,
              ['readerFontScale'],
              isAuth,
            ),
            localChangeId: state.localChangeId + 1,
          }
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
          const nextScale = READER_FONT_SCALES[nextIndex].id
          if (nextScale === state.readerFontScale) return state
          const isAuth =
            useSessionStore.getState().isAuthenticated || state.ownerUid !== null
          return {
            readerFontScale: nextScale,
            pendingFields: mergePendingFields(
              state.pendingFields,
              ['readerFontScale'],
              isAuth,
            ),
            localChangeId: state.localChangeId + 1,
          }
        }),

      decreaseFontScale: () =>
        set((state) => {
          const currentIndex = READER_FONT_SCALES.findIndex(
            (item) => item.id === state.readerFontScale,
          )
          const nextIndex = Math.max(
            0,
            (currentIndex === -1 ? 1 : currentIndex) - 1,
          )
          const nextScale = READER_FONT_SCALES[nextIndex].id
          if (nextScale === state.readerFontScale) return state
          const isAuth =
            useSessionStore.getState().isAuthenticated || state.ownerUid !== null
          return {
            readerFontScale: nextScale,
            pendingFields: mergePendingFields(
              state.pendingFields,
              ['readerFontScale'],
              isAuth,
            ),
            localChangeId: state.localChangeId + 1,
          }
        }),

      resetFontScale: () =>
        set((state) => {
          if (state.readerFontScale === DEFAULT_READER_FONT_SCALE) return state
          const isAuth =
            useSessionStore.getState().isAuthenticated || state.ownerUid !== null
          return {
            readerFontScale: DEFAULT_READER_FONT_SCALE,
            pendingFields: mergePendingFields(
              state.pendingFields,
              ['readerFontScale'],
              isAuth,
            ),
            localChangeId: state.localChangeId + 1,
          }
        }),

      setLeftHandedChords: (leftHandedChords) =>
        set((state) => {
          if (state.leftHandedChords === leftHandedChords) return state
          const isAuth =
            useSessionStore.getState().isAuthenticated || state.ownerUid !== null
          return {
            leftHandedChords,
            pendingFields: mergePendingFields(
              state.pendingFields,
              ['leftHandedChords'],
              isAuth,
            ),
            localChangeId: state.localChangeId + 1,
          }
        }),

      setDetailChordsPanelMode: (detailChordsPanelMode) =>
        set((state) => {
          if (state.detailChordsPanelMode === detailChordsPanelMode) return state
          const isAuth =
            useSessionStore.getState().isAuthenticated || state.ownerUid !== null
          return {
            detailChordsPanelMode,
            pendingFields: mergePendingFields(
              state.pendingFields,
              ['detailChordsPanelMode'],
              isAuth,
            ),
            localChangeId: state.localChangeId + 1,
          }
        }),

      toggleDetailChordsPanel: (currentOpen) =>
        set((state) => {
          const nextMode: StudioPanelMode = currentOpen ? 'closed' : 'open'
          if (state.detailChordsPanelMode === nextMode) return state
          const isAuth =
            useSessionStore.getState().isAuthenticated || state.ownerUid !== null
          return {
            detailChordsPanelMode: nextMode,
            pendingFields: mergePendingFields(
              state.pendingFields,
              ['detailChordsPanelMode'],
              isAuth,
            ),
            localChangeId: state.localChangeId + 1,
          }
        }),

      setEditorLeftPanelMode: (editorLeftPanelMode) =>
        set((state) => {
          if (state.editorLeftPanelMode === editorLeftPanelMode) return state
          const isAuth =
            useSessionStore.getState().isAuthenticated || state.ownerUid !== null
          return {
            editorLeftPanelMode,
            pendingFields: mergePendingFields(
              state.pendingFields,
              ['editorLeftPanelMode'],
              isAuth,
            ),
            localChangeId: state.localChangeId + 1,
          }
        }),

      setEditorRightPanelMode: (editorRightPanelMode) =>
        set((state) => {
          if (state.editorRightPanelMode === editorRightPanelMode) return state
          const isAuth =
            useSessionStore.getState().isAuthenticated || state.ownerUid !== null
          return {
            editorRightPanelMode,
            pendingFields: mergePendingFields(
              state.pendingFields,
              ['editorRightPanelMode'],
              isAuth,
            ),
            localChangeId: state.localChangeId + 1,
          }
        }),

      toggleEditorLeftPanel: (currentLeftOpen) =>
        set((state) => {
          const nextMode: StudioPanelMode = currentLeftOpen ? 'closed' : 'open'
          if (state.editorLeftPanelMode === nextMode) return state
          const isAuth =
            useSessionStore.getState().isAuthenticated || state.ownerUid !== null
          return {
            editorLeftPanelMode: nextMode,
            pendingFields: mergePendingFields(
              state.pendingFields,
              ['editorLeftPanelMode'],
              isAuth,
            ),
            localChangeId: state.localChangeId + 1,
          }
        }),

      toggleEditorRightPanel: (currentRightOpen) =>
        set((state) => {
          const nextMode: StudioPanelMode = currentRightOpen ? 'closed' : 'open'
          if (state.editorRightPanelMode === nextMode) return state
          const isAuth =
            useSessionStore.getState().isAuthenticated || state.ownerUid !== null
          return {
            editorRightPanelMode: nextMode,
            pendingFields: mergePendingFields(
              state.pendingFields,
              ['editorRightPanelMode'],
              isAuth,
            ),
            localChangeId: state.localChangeId + 1,
          }
        }),

      openEditorRightPanel: () =>
        set((state) => {
          if (state.editorRightPanelMode === 'open') return state
          const isAuth =
            useSessionStore.getState().isAuthenticated || state.ownerUid !== null
          return {
            editorRightPanelMode: 'open',
            pendingFields: mergePendingFields(
              state.pendingFields,
              ['editorRightPanelMode'],
              isAuth,
            ),
            localChangeId: state.localChangeId + 1,
          }
        }),

      setPlaybackShowChords: (playbackShowChords) =>
        set((state) => {
          if (state.playbackShowChords === playbackShowChords) return state
          const isAuth =
            useSessionStore.getState().isAuthenticated || state.ownerUid !== null
          return {
            playbackShowChords,
            pendingFields: mergePendingFields(
              state.pendingFields,
              ['playbackShowChords'],
              isAuth,
            ),
            localChangeId: state.localChangeId + 1,
          }
        }),

      setPlaybackShowChordDiagrams: (playbackShowChordDiagrams) =>
        set((state) => {
          if (state.playbackShowChordDiagrams === playbackShowChordDiagrams) {
            return state
          }
          const isAuth =
            useSessionStore.getState().isAuthenticated || state.ownerUid !== null
          return {
            playbackShowChordDiagrams,
            pendingFields: mergePendingFields(
              state.pendingFields,
              ['playbackShowChordDiagrams'],
              isAuth,
            ),
            localChangeId: state.localChangeId + 1,
          }
        }),

      setPlaybackScrollSpeed: (playbackScrollSpeed) =>
        set((state) => {
          const nextSpeed = sanitizePlaybackScrollSpeed(playbackScrollSpeed)
          if (state.playbackScrollSpeed === nextSpeed) return state
          const isAuth =
            useSessionStore.getState().isAuthenticated || state.ownerUid !== null
          return {
            playbackScrollSpeed: nextSpeed,
            pendingFields: mergePendingFields(
              state.pendingFields,
              ['playbackScrollSpeed'],
              isAuth,
            ),
            localChangeId: state.localChangeId + 1,
          }
        }),

      setPlaybackHighlightEnabled: (playbackHighlightEnabled) =>
        set((state) => {
          if (state.playbackHighlightEnabled === playbackHighlightEnabled) {
            return state
          }
          const isAuth =
            useSessionStore.getState().isAuthenticated || state.ownerUid !== null
          return {
            playbackHighlightEnabled,
            pendingFields: mergePendingFields(
              state.pendingFields,
              ['playbackHighlightEnabled'],
              isAuth,
            ),
            localChangeId: state.localChangeId + 1,
          }
        }),

      resetPreferences: () =>
        set((state) => {
          const isAuth =
            useSessionStore.getState().isAuthenticated || state.ownerUid !== null
          if (
            isDefaultPreferences(state) &&
            !state.explicitUnauthTheme &&
            (!isAuth || state.pendingFields.length === 0)
          ) {
            return state
          }
          return {
            ...DEFAULT_PREFERENCES,
            explicitUnauthTheme: false,
            pendingFields: isAuth ? [...SYNCED_PREFERENCE_KEYS] : [],
            localChangeId: state.localChangeId + 1,
          }
        }),

      announce: (message) =>
        set(() => {
          announcementCounter += 1
          return { lastAnnouncement: { id: announcementCounter, message } }
        }),

      clearAnnouncement: () =>
        set((state) =>
          state.lastAnnouncement === null ? state : { lastAnnouncement: null },
        ),

      setSystemAndResolvedTheme: (systemTheme, resolvedTheme) =>
        set((state) =>
          state.systemTheme === systemTheme &&
          state.resolvedTheme === resolvedTheme
            ? state
            : { systemTheme, resolvedTheme },
        ),

      hydrateFromRemote: (remote, uid, protectedKeys) =>
        set((state) => {
          const sameOwner = state.ownerUid === null || state.ownerUid === uid
          const dirtySet = new Set<SyncedPreferenceKey>(
            sameOwner ? state.pendingFields : [],
          )
          if (sameOwner && protectedKeys) {
            for (const key of protectedKeys) dirtySet.add(key)
          }

          return {
            theme: dirtySet.has('theme') ? state.theme : remote.theme,
            accentColor: dirtySet.has('accentColor')
              ? state.accentColor
              : remote.accentColor,
            readerFontScale: dirtySet.has('readerFontScale')
              ? state.readerFontScale
              : remote.readerFontScale,
            leftHandedChords: dirtySet.has('leftHandedChords')
              ? state.leftHandedChords
              : remote.leftHandedChords,
            detailChordsPanelMode: dirtySet.has('detailChordsPanelMode')
              ? state.detailChordsPanelMode
              : remote.detailChordsPanelMode,
            editorLeftPanelMode: dirtySet.has('editorLeftPanelMode')
              ? state.editorLeftPanelMode
              : remote.editorLeftPanelMode,
            editorRightPanelMode: dirtySet.has('editorRightPanelMode')
              ? state.editorRightPanelMode
              : remote.editorRightPanelMode,
            playbackShowChords: dirtySet.has('playbackShowChords')
              ? state.playbackShowChords
              : remote.playbackShowChords,
            playbackShowChordDiagrams: dirtySet.has('playbackShowChordDiagrams')
              ? state.playbackShowChordDiagrams
              : remote.playbackShowChordDiagrams,
            playbackScrollSpeed: dirtySet.has('playbackScrollSpeed')
              ? state.playbackScrollSpeed
              : remote.playbackScrollSpeed,
            playbackHighlightEnabled: dirtySet.has('playbackHighlightEnabled')
              ? state.playbackHighlightEnabled
              : remote.playbackHighlightEnabled,
            ownerUid: uid,
            pendingFields: sameOwner ? state.pendingFields : [],
            needsSeed: false,
          }
        }),

      setOwnerUid: (ownerUid) => set({ ownerUid }),

      markFieldsSynced: (keys) =>
        set((state) => {
          const flushed = new Set<SyncedPreferenceKey>(keys)
          const remaining = state.pendingFields.filter(
            (key) => !flushed.has(key),
          )
          return { pendingFields: remaining }
        }),

      setNeedsSeed: (needsSeed) => set({ needsSeed }),

      setExplicitUnauthTheme: (explicitUnauthTheme) =>
        set({ explicitUnauthTheme }),

      setSyncState: (syncStatus, syncError = null, failedPhase = null) =>
        set({ syncStatus, syncError, failedPhase }),

      requestRetrySync: () =>
        set((state) => ({ retrySyncRequestId: state.retrySyncRequestId + 1 })),

      clearAuthenticatedPreferences: () =>
        set((state) => ({
          ...DEFAULT_PREFERENCES,
          theme: state.theme,
          ownerUid: null,
          pendingFields: [],
          needsSeed: false,
          explicitUnauthTheme: false,
          syncStatus: 'idle',
          syncError: null,
          failedPhase: null,
          lastAnnouncement: null,
        })),
    }),
    {
      name: PREFERENCES_STORAGE_KEY,
      storage: createJSONStorage(() => createMigratingPreferencesStorage()),
      partialize: (state): PersistedPreferencesSlice => ({
        theme: state.theme,
        accentColor: state.accentColor,
        readerFontScale: state.readerFontScale,
        leftHandedChords: state.leftHandedChords,
        detailChordsPanelMode: state.detailChordsPanelMode,
        editorLeftPanelMode: state.editorLeftPanelMode,
        editorRightPanelMode: state.editorRightPanelMode,
        playbackShowChords: state.playbackShowChords,
        playbackShowChordDiagrams: state.playbackShowChordDiagrams,
        playbackScrollSpeed: state.playbackScrollSpeed,
        playbackHighlightEnabled: state.playbackHighlightEnabled,
        ownerUid: state.ownerUid,
        pendingFields: state.pendingFields,
        needsSeed: state.needsSeed,
        explicitUnauthTheme: state.explicitUnauthTheme,
      }),
      merge: (persisted, current) => {
        const raw =
          typeof persisted === 'object' && persisted !== null
            ? (persisted as Record<string, unknown>)
            : {}
        const sanitized = sanitizePreferences(raw)
        return {
          ...current,
          ...sanitized,
          ownerUid:
            typeof raw.ownerUid === 'string' && raw.ownerUid.length > 0
              ? raw.ownerUid
              : null,
          pendingFields: sanitizePendingFields(raw.pendingFields),
          needsSeed: typeof raw.needsSeed === 'boolean' ? raw.needsSeed : false,
          explicitUnauthTheme:
            typeof raw.explicitUnauthTheme === 'boolean'
              ? raw.explicitUnauthTheme
              : false,
        }
      },
    },
  ),
)

export function resolveTheme(
  preference: ThemePreference,
  prefersDark: boolean,
): ResolvedTheme {
  if (preference === 'system') return prefersDark ? 'dark' : 'light'
  return preference
}

export function applyTheme(
  resolved: ResolvedTheme,
  preference: ThemePreference = 'system',
): void {
  const root = document.documentElement
  root.classList.toggle('dark', resolved === 'dark')
  root.style.colorScheme = resolved

  const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]')
  if (colorSchemeMeta) {
    colorSchemeMeta.setAttribute(
      'content',
      preference === 'system' ? 'light dark' : resolved,
    )
  }

  const themeColorMeta = document.querySelector('meta[name="theme-color"]')
  if (themeColorMeta) {
    themeColorMeta.setAttribute('content', THEME_COLOR_HEX[resolved])
  }
}

export function applyAccentColor(accentColor: AccentColor): void {
  document.documentElement.dataset.accent = accentColor
}

let disposePreferencesDom: (() => void) | null = null
let activeColorSchemeMedia: MediaQueryList | null = null

function getPrefersDark(): boolean {
  if (activeColorSchemeMedia) {
    return activeColorSchemeMedia.matches
  }
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function'
  ) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  }
  return false
}

/**
 * Synchronizes `<html class="dark">`, `colorScheme`, `<meta name="color-scheme">`,
 * `<meta name="theme-color">`, auth-gated `data-accent`, `systemTheme`, and
 * `resolvedTheme` for the current (or provided) route pathname.
 */
export function syncPreferencesDom(pathnameOverride?: string): void {
  if (typeof document === 'undefined') return

  const state = usePreferencesStore.getState()
  const session = useSessionStore.getState()
  const pathname =
    pathnameOverride ??
    (typeof window !== 'undefined' ? window.location.pathname : '/')
  const isLoginPath = /^\/login\/?$/.test(pathname)
  const shouldApplyUserAccent =
    !isLoginPath &&
    (session.isAuthenticated || (session.loading && state.ownerUid !== null))
  const prefersDark = getPrefersDark()
  const systemTheme: ResolvedTheme = prefersDark ? 'dark' : 'light'
  const resolved = resolveTheme(state.theme, prefersDark)

  applyTheme(resolved, state.theme)
  applyAccentColor(shouldApplyUserAccent ? state.accentColor : 'violet')

  if (state.systemTheme !== systemTheme || state.resolvedTheme !== resolved) {
    usePreferencesStore
      .getState()
      .setSystemAndResolvedTheme(systemTheme, resolved)
  }
}

/**
 * Synchronizes `<html class="dark">`, `colorScheme`, `<meta name="color-scheme">`,
 * `<meta name="theme-color">`, auth-gated `data-accent`, `systemTheme`,
 * `resolvedTheme`, `prefers-color-scheme`, and cross-tab `window.storage`
 * updates outside React (zero `useEffect`).
 */
export function initPreferencesDom(): () => void {
  if (disposePreferencesDom) return disposePreferencesDom

  const media =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null
  activeColorSchemeMedia = media

  const sync = () => {
    syncPreferencesDom()
  }

  sync()
  const unsubscribePrefs = usePreferencesStore.subscribe(sync)
  const unsubscribeSession = useSessionStore.subscribe(sync)
  const onMediaChange = () => sync()
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== PREFERENCES_STORAGE_KEY) return
    void usePreferencesStore.persist.rehydrate()
    sync()
  }

  media?.addEventListener('change', onMediaChange)
  window.addEventListener('storage', onStorage)

  disposePreferencesDom = () => {
    unsubscribePrefs()
    unsubscribeSession()
    media?.removeEventListener('change', onMediaChange)
    window.removeEventListener('storage', onStorage)
    activeColorSchemeMedia = null
    disposePreferencesDom = null
  }
  return disposePreferencesDom
}
