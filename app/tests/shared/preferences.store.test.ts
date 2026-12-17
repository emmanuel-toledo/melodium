import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_PREFERENCES,
  formatPlaybackSpeed,
  isDefaultPreferences,
  isPlaybackScrollSpeed,
  LEGACY_DETAIL_STORAGE_KEY,
  LEGACY_EDITOR_STORAGE_KEY,
  LEGACY_THEME_STORAGE_KEY,
  PREFERENCES_STORAGE_KEY,
  sanitizePlaybackScrollSpeed,
  sanitizePreferences,
} from '@/shared/constants/preferences'
import {
  applyAccentColor,
  applyTheme,
  createMigratingPreferencesStorage,
  extractSyncedPreferences,
  initPreferencesDom,
  resolveTheme,
  syncPreferencesDom,
  usePreferencesStore,
} from '@/shared/stores/preferences.store'
import { useSessionStore } from '@/shared/stores/session.store'

function mockColorSchemeMedia(initialDark: boolean) {
  let matches = initialDark
  const listeners = new Set<() => void>()

  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        get matches() {
          return query === '(prefers-color-scheme: dark)' ? matches : false
        },
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: (_event: string, cb: () => void) => {
          listeners.add(cb)
        },
        removeEventListener: (_event: string, cb: () => void) => {
          listeners.delete(cb)
        },
        dispatchEvent: vi.fn(),
      }) as unknown as MediaQueryList,
  )

  return {
    setDark(next: boolean) {
      matches = next
      listeners.forEach((cb) => cb())
    },
    listenerCount: () => listeners.size,
  }
}

describe('preferences.store & preferences constants', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.className = ''
    document.documentElement.style.colorScheme = ''
    delete document.documentElement.dataset.accent
    document.head.innerHTML =
      '<meta name="color-scheme" content="light dark" /><meta name="theme-color" content="#ffffff" />'
    useSessionStore.setState({
      isAuthenticated: false,
      loading: false,
      profile: null,
      signingOut: false,
      logoutRequestId: 0,
    })
    usePreferencesStore.setState({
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
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('sanitizes invalid or missing fields cleanly and evaluates isDefaultPreferences strictly on all 11 synced fields', () => {
    expect(sanitizePreferences(null)).toEqual(DEFAULT_PREFERENCES)
    expect(
      sanitizePreferences({
        theme: 'bogus',
        accentColor: 'neon',
        readerFontScale: 'xxl',
        leftHandedChords: 'yes',
        detailChordsPanelMode: 'pinned',
        editorLeftPanelMode: 123,
        editorRightPanelMode: null,
        playbackShowChords: 'yes',
        playbackShowChordDiagrams: 'yes',
        playbackScrollSpeed: 3.25,
        playbackHighlightEnabled: 0,
      }),
    ).toEqual(DEFAULT_PREFERENCES)

    // Playback speed helpers
    expect(isPlaybackScrollSpeed(1)).toBe(true)
    expect(isPlaybackScrollSpeed(3.5)).toBe(true)
    expect(isPlaybackScrollSpeed(10)).toBe(true)
    expect(isPlaybackScrollSpeed(0.5)).toBe(false)
    expect(isPlaybackScrollSpeed(10.5)).toBe(false)
    expect(isPlaybackScrollSpeed(3.25)).toBe(false)
    expect(isPlaybackScrollSpeed('3')).toBe(false)
    expect(isPlaybackScrollSpeed(Number.NaN)).toBe(false)

    expect(sanitizePlaybackScrollSpeed(Number.NaN)).toBe(3)
    expect(sanitizePlaybackScrollSpeed(0)).toBe(1)
    expect(sanitizePlaybackScrollSpeed(12)).toBe(10)
    expect(sanitizePlaybackScrollSpeed(3.4)).toBe(3.5)
    expect(formatPlaybackSpeed(3)).toBe('3')
    expect(formatPlaybackSpeed(3.5)).toBe('3.5')
    expect(formatPlaybackSpeed(10)).toBe('10')

    expect(isDefaultPreferences(DEFAULT_PREFERENCES)).toBe(true)
    expect(
      isDefaultPreferences({ ...DEFAULT_PREFERENCES, leftHandedChords: true }),
    ).toBe(false)
    expect(
      isDefaultPreferences({
        ...DEFAULT_PREFERENCES,
        detailChordsPanelMode: 'closed',
      }),
    ).toBe(false)
    expect(
      isDefaultPreferences({
        ...DEFAULT_PREFERENCES,
        playbackShowChords: false,
      }),
    ).toBe(false)
    expect(
      isDefaultPreferences({
        ...DEFAULT_PREFERENCES,
        playbackShowChordDiagrams: true,
      }),
    ).toBe(false)
    expect(
      isDefaultPreferences({
        ...DEFAULT_PREFERENCES,
        playbackScrollSpeed: 5.5,
      }),
    ).toBe(false)
    expect(
      isDefaultPreferences({
        ...DEFAULT_PREFERENCES,
        playbackHighlightEnabled: false,
      }),
    ).toBe(false)

    // Exercise unauthenticated setters + toggle(true) branches
    useSessionStore.setState({ isAuthenticated: false })
    const s = usePreferencesStore.getState()
    s.setTheme('light')
    s.setAccentColor('indigo')
    s.setReaderFontScale('lg')
    s.increaseFontScale()
    s.decreaseFontScale()
    s.resetFontScale()
    s.setLeftHandedChords(true)
    s.setDetailChordsPanelMode('open')
    s.toggleDetailChordsPanel(true)
    s.setEditorLeftPanelMode('open')
    s.toggleEditorLeftPanel(true)
    s.setEditorRightPanelMode('open')
    s.toggleEditorRightPanel(true)
    s.openEditorRightPanel()
    s.setPlaybackShowChords(false)
    s.setPlaybackShowChordDiagrams(true)
    s.setPlaybackScrollSpeed(6.5)
    s.setPlaybackHighlightEnabled(false)
    s.resetPreferences()
    expect(usePreferencesStore.getState().pendingFields).toEqual([])
  })

  it('updates all 11 preferences optimistically, tracks pendingFields when authenticated, and resets cleanly', () => {
    useSessionStore.setState({ isAuthenticated: true })

    const store = usePreferencesStore.getState()
    store.setTheme('dark')
    store.setAccentColor('amber')
    store.setReaderFontScale('lg')
    store.increaseFontScale()
    store.decreaseFontScale()
    store.resetFontScale()
    store.setLeftHandedChords(true)
    store.setDetailChordsPanelMode('closed')
    store.toggleDetailChordsPanel(false)
    store.setEditorLeftPanelMode('closed')
    store.toggleEditorLeftPanel(false)
    store.setEditorRightPanelMode('closed')
    store.toggleEditorRightPanel(false)
    store.openEditorRightPanel()
    store.setPlaybackShowChords(false)
    store.setPlaybackShowChordDiagrams(true)
    store.setPlaybackScrollSpeed(7.4)
    store.setPlaybackHighlightEnabled(false)
    store.announce('Announcement')

    const updated = usePreferencesStore.getState()
    expect(extractSyncedPreferences(updated)).toEqual({
      theme: 'dark',
      accentColor: 'amber',
      readerFontScale: 'md',
      leftHandedChords: true,
      detailChordsPanelMode: 'open',
      editorLeftPanelMode: 'open',
      editorRightPanelMode: 'open',
      playbackShowChords: false,
      playbackShowChordDiagrams: true,
      playbackScrollSpeed: 7.5,
      playbackHighlightEnabled: false,
    })
    expect(updated.pendingFields).toEqual(
      expect.arrayContaining([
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
      ]),
    )
    expect(updated.lastAnnouncement?.message).toBe('Announcement')

    store.clearAnnouncement()
    expect(usePreferencesStore.getState().lastAnnouncement).toBeNull()

    // Edge no-ops on font scale bounds
    usePreferencesStore.getState().setReaderFontScale('xl')
    const idAtXl = usePreferencesStore.getState().localChangeId
    usePreferencesStore.getState().increaseFontScale()
    expect(usePreferencesStore.getState().localChangeId).toBe(idAtXl)

    usePreferencesStore.getState().setReaderFontScale('sm')
    const idAtSm = usePreferencesStore.getState().localChangeId
    usePreferencesStore.getState().decreaseFontScale()
    expect(usePreferencesStore.getState().localChangeId).toBe(idAtSm)

    usePreferencesStore.getState().resetFontScale()
    const idAtMd = usePreferencesStore.getState().localChangeId
    usePreferencesStore.getState().resetFontScale()
    expect(usePreferencesStore.getState().localChangeId).toBe(idAtMd)

    usePreferencesStore.getState().resetPreferences()
    expect(extractSyncedPreferences(usePreferencesStore.getState())).toEqual(
      DEFAULT_PREFERENCES,
    )

    // Equality short-circuiting prevents redundant no-op mutations & localChangeId bumps
    const prevChangeId = usePreferencesStore.getState().localChangeId
    usePreferencesStore.getState().setTheme('system')
    usePreferencesStore.getState().setAccentColor('violet')
    usePreferencesStore.getState().setReaderFontScale('md')
    usePreferencesStore.getState().setLeftHandedChords(false)
    usePreferencesStore.getState().setDetailChordsPanelMode('auto')
    usePreferencesStore.getState().setEditorLeftPanelMode('auto')
    usePreferencesStore.getState().setEditorRightPanelMode('auto')
    usePreferencesStore.getState().setPlaybackShowChords(true)
    usePreferencesStore.getState().setPlaybackShowChordDiagrams(false)
    usePreferencesStore.getState().setPlaybackScrollSpeed(3)
    usePreferencesStore.getState().setPlaybackHighlightEnabled(true)
    expect(usePreferencesStore.getState().localChangeId).toBe(prevChangeId)

    usePreferencesStore.getState().markFieldsSynced(['theme', 'accentColor'])
    expect(usePreferencesStore.getState().pendingFields).not.toContain('theme')

    usePreferencesStore.getState().requestRetrySync()
    expect(usePreferencesStore.getState().retrySyncRequestId).toBe(1)
  })

  it('hydrates from remote while preserving protected dirty keys and resets non-theme prefs on sign-out', () => {
    useSessionStore.setState({ isAuthenticated: true })
    usePreferencesStore.setState({
      ...DEFAULT_PREFERENCES,
      ownerUid: 'uid-a',
      accentColor: 'coral',
      pendingFields: ['accentColor'],
    })

    usePreferencesStore.getState().hydrateFromRemote(
      {
        theme: 'dark',
        accentColor: 'emerald',
        readerFontScale: 'xl',
        leftHandedChords: true,
        detailChordsPanelMode: 'closed',
        editorLeftPanelMode: 'closed',
        editorRightPanelMode: 'open',
        playbackShowChords: false,
        playbackShowChordDiagrams: true,
        playbackScrollSpeed: 6.5,
        playbackHighlightEnabled: false,
      },
      'uid-a',
      new Set(['accentColor']),
    )

    const hydrated = usePreferencesStore.getState()
    expect(hydrated.accentColor).toBe('coral')
    expect(hydrated.theme).toBe('dark')
    expect(hydrated.leftHandedChords).toBe(true)
    expect(hydrated.detailChordsPanelMode).toBe('closed')
    expect(hydrated.playbackShowChords).toBe(false)
    expect(hydrated.playbackShowChordDiagrams).toBe(true)
    expect(hydrated.playbackScrollSpeed).toBe(6.5)
    expect(hydrated.playbackHighlightEnabled).toBe(false)

    // Cross-owner hydrateFromRemote drops previous owner's pendingFields and applies new user's data
    usePreferencesStore.setState({
      ...DEFAULT_PREFERENCES,
      ownerUid: 'uid-a',
      accentColor: 'coral',
      pendingFields: ['accentColor'],
    })
    usePreferencesStore.getState().hydrateFromRemote(
      { ...DEFAULT_PREFERENCES, accentColor: 'emerald' },
      'uid-b',
      new Set(['accentColor']),
    )
    expect(usePreferencesStore.getState().ownerUid).toBe('uid-b')
    expect(usePreferencesStore.getState().accentColor).toBe('emerald')
    expect(usePreferencesStore.getState().pendingFields).toEqual([])

    // Clear authenticated preferences preserves ONLY theme for /login continuity and clears lastAnnouncement & explicitUnauthTheme
    usePreferencesStore.setState({
      theme: 'dark',
      accentColor: 'emerald',
      leftHandedChords: true,
      explicitUnauthTheme: true,
      lastAnnouncement: { id: 9, message: 'Stale' },
    })
    usePreferencesStore.getState().clearAuthenticatedPreferences()
    const afterLogout = usePreferencesStore.getState()
    expect(afterLogout.theme).toBe('dark')
    expect(afterLogout.accentColor).toBe('violet')
    expect(afterLogout.leftHandedChords).toBe(false)
    expect(afterLogout.detailChordsPanelMode).toBe('auto')
    expect(afterLogout.playbackShowChords).toBe(true)
    expect(afterLogout.playbackShowChordDiagrams).toBe(false)
    expect(afterLogout.playbackScrollSpeed).toBe(3)
    expect(afterLogout.playbackHighlightEnabled).toBe(true)
    expect(afterLogout.ownerUid).toBeNull()
    expect(afterLogout.pendingFields).toEqual([])
    expect(afterLogout.lastAnnouncement).toBeNull()
    expect(afterLogout.explicitUnauthTheme).toBe(false)
  })

  it('EC-1: migrates legacy localStorage keys once into melodium:preferences and deletes legacy keys', () => {
    localStorage.clear()
    localStorage.setItem(
      LEGACY_THEME_STORAGE_KEY,
      JSON.stringify({ state: { theme: 'dark' }, version: 0 }),
    )
    localStorage.setItem(
      LEGACY_DETAIL_STORAGE_KEY,
      JSON.stringify({
        state: {
          chordsPanelOpen: false,
          hasCustomChordsLayout: true,
          readerFontScale: 'lg',
        },
        version: 0,
      }),
    )
    localStorage.setItem(
      LEGACY_EDITOR_STORAGE_KEY,
      JSON.stringify({
        state: {
          leftPanelOpen: false,
          rightPanelOpen: true,
          hasCustomPanelLayout: true,
        },
        version: 0,
      }),
    )

    const storage = createMigratingPreferencesStorage()
    const raw = storage.getItem(PREFERENCES_STORAGE_KEY)
    expect(raw).not.toBeNull()

    const parsed = JSON.parse(raw as string) as {
      state: Record<string, unknown>
    }
    expect(parsed.state.theme).toBe('dark')
    expect(parsed.state.readerFontScale).toBe('lg')
    expect(parsed.state.detailChordsPanelMode).toBe('closed')
    expect(parsed.state.editorLeftPanelMode).toBe('closed')
    expect(parsed.state.editorRightPanelMode).toBe('open')

    expect(localStorage.getItem(LEGACY_THEME_STORAGE_KEY)).toBeNull()
    expect(localStorage.getItem(LEGACY_DETAIL_STORAGE_KEY)).toBeNull()
    expect(localStorage.getItem(LEGACY_EDITOR_STORAGE_KEY)).toBeNull()
    expect(localStorage.getItem(PREFERENCES_STORAGE_KEY)).not.toBeNull()
  })

  it('EC-14: tolerates corrupt primary & legacy JSON and blocked localStorage (SecurityError / QuotaExceededError)', () => {
    localStorage.clear()
    localStorage.setItem(PREFERENCES_STORAGE_KEY, '{corrupt-primary-json')
    localStorage.setItem(LEGACY_THEME_STORAGE_KEY, '{not-valid-json')
    const storage = createMigratingPreferencesStorage()
    const migrated = JSON.parse(
      storage.getItem(PREFERENCES_STORAGE_KEY) as string,
    ) as { state: Record<string, unknown> }
    expect(migrated.state.theme).toBe('system')

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError')
    })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })

    expect(storage.getItem(PREFERENCES_STORAGE_KEY)).toBeNull()
    expect(() => storage.setItem(PREFERENCES_STORAGE_KEY, '{}')).not.toThrow()
    expect(() => storage.removeItem(PREFERENCES_STORAGE_KEY)).not.toThrow()
  })

  it('initPreferencesDom tracks systemTheme independently of resolvedTheme, updates meta tags, gates accent by auth, and handles storage events', () => {
    const media = mockColorSchemeMedia(true)
    const dispose = initPreferencesDom()

    // Idempotent second call returns same cleanup
    expect(initPreferencesDom()).toBe(dispose)
    expect(media.listenerCount()).toBe(1)

    // Unauthenticated: dark OS -> dark class & meta theme-color, accent forced to violet
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.dataset.accent).toBe('violet')
    expect(
      document
        .querySelector('meta[name="theme-color"]')
        ?.getAttribute('content'),
    ).toBe('#171717')
    expect(
      document
        .querySelector('meta[name="color-scheme"]')
        ?.getAttribute('content'),
    ).toBe('light dark')
    expect(usePreferencesStore.getState().systemTheme).toBe('dark')
    expect(usePreferencesStore.getState().resolvedTheme).toBe('dark')

    // User pins light while OS is dark: systemTheme stays 'dark', resolvedTheme becomes 'light' (EC-19, EC-20)
    usePreferencesStore.getState().setTheme('light')
    expect(usePreferencesStore.getState().systemTheme).toBe('dark')
    expect(usePreferencesStore.getState().resolvedTheme).toBe('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(
      document
        .querySelector('meta[name="theme-color"]')
        ?.getAttribute('content'),
    ).toBe('#ffffff')
    expect(
      document
        .querySelector('meta[name="color-scheme"]')
        ?.getAttribute('content'),
    ).toBe('light')

    // Zero-FOUC reload: while session is loading off /login with matching ownerUid, keep cached accentColor
    usePreferencesStore.setState({ accentColor: 'emerald', ownerUid: 'uid-1' })
    useSessionStore.setState({ isAuthenticated: false, loading: true })
    expect(document.documentElement.dataset.accent).toBe('emerald')
    useSessionStore.setState({ isAuthenticated: false, loading: false })
    expect(document.documentElement.dataset.accent).toBe('violet')

    // Authenticate -> accent applies to DOM
    usePreferencesStore.setState({ accentColor: 'emerald' })
    useSessionStore.setState({ isAuthenticated: true, loading: false })
    expect(document.documentElement.dataset.accent).toBe('emerald')

    // OS changes to light -> systemTheme updates even while pinned
    media.setDark(false)
    expect(usePreferencesStore.getState().systemTheme).toBe('light')

    // Cross-tab storage event ignores unrelated keys and rehydrates melodium:preferences (EC-15)
    window.dispatchEvent(new StorageEvent('storage', { key: 'unrelated-key' }))
    expect(usePreferencesStore.getState().accentColor).toBe('emerald')

    localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({
        state: {
          ...DEFAULT_PREFERENCES,
          theme: 'dark',
          accentColor: 'coral',
          ownerUid: 'uid-1',
          pendingFields: ['theme', 'invalid-key', 123],
          needsSeed: true,
        },
        version: 0,
      }),
    )
    window.dispatchEvent(
      new StorageEvent('storage', { key: PREFERENCES_STORAGE_KEY }),
    )
    expect(usePreferencesStore.getState().accentColor).toBe('coral')
    expect(usePreferencesStore.getState().pendingFields).toEqual(['theme'])
    expect(usePreferencesStore.getState().needsSeed).toBe(true)
    expect(document.documentElement.dataset.accent).toBe('coral')

    // Rehydrate from legacy 7-field localStorage snapshot fills missing playback fields with defaults
    localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({
        state: {
          theme: 'light',
          accentColor: 'indigo',
          readerFontScale: 'lg',
          leftHandedChords: true,
          detailChordsPanelMode: 'closed',
          editorLeftPanelMode: 'open',
          editorRightPanelMode: 'auto',
          ownerUid: 'uid-legacy',
          pendingFields: [],
          needsSeed: false,
        },
        version: 0,
      }),
    )
    window.dispatchEvent(
      new StorageEvent('storage', { key: PREFERENCES_STORAGE_KEY }),
    )
    expect(usePreferencesStore.getState().accentColor).toBe('indigo')
    expect(usePreferencesStore.getState().playbackShowChords).toBe(true)
    expect(usePreferencesStore.getState().playbackShowChordDiagrams).toBe(false)
    expect(usePreferencesStore.getState().playbackScrollSpeed).toBe(3)
    expect(usePreferencesStore.getState().playbackHighlightEnabled).toBe(true)

    // Rehydrate with corrupt/non-object state recovers cleanly
    localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ state: { ownerUid: '', pendingFields: 'bad', needsSeed: 'nope' }, version: 0 }),
    )
    window.dispatchEvent(
      new StorageEvent('storage', { key: PREFERENCES_STORAGE_KEY }),
    )
    expect(usePreferencesStore.getState().ownerUid).toBeNull()
    expect(usePreferencesStore.getState().pendingFields).toEqual([])
    expect(usePreferencesStore.getState().needsSeed).toBe(false)

    // Cross-tab localStorage.clear() (event.key === null) resets non-default state to defaults safely
    usePreferencesStore.setState({
      accentColor: 'emerald',
      ownerUid: 'uid-x',
    })
    localStorage.clear()
    window.dispatchEvent(new StorageEvent('storage', { key: null }))
    expect(usePreferencesStore.getState().accentColor).toBe('violet')
    expect(usePreferencesStore.getState().ownerUid).toBeNull()

    // syncPreferencesDom respects explicit pathname override (/login forces violet; / applies user accent)
    useSessionStore.setState({ isAuthenticated: true, loading: false })
    usePreferencesStore.setState({ accentColor: 'amber' })
    syncPreferencesDom('/login')
    expect(document.documentElement.dataset.accent).toBe('violet')
    syncPreferencesDom('/')
    expect(document.documentElement.dataset.accent).toBe('amber')

    // Helper coverage
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('light', true)).toBe('light')
    applyTheme('dark', 'dark')
    applyAccentColor('indigo')
    expect(document.documentElement.dataset.accent).toBe('indigo')

    dispose()
    expect(media.listenerCount()).toBe(0)
  })

  it('tracks explicitUnauthTheme on /login during session.loading, avoids redundant resetPreferences bumps, and tolerates missing matchMedia', () => {
    // 1. Unauthenticated setTheme marks explicitUnauthTheme
    useSessionStore.setState({ isAuthenticated: false, loading: false })
    usePreferencesStore.getState().setTheme('dark')
    expect(usePreferencesStore.getState().explicitUnauthTheme).toBe(true)

    // resetPreferences clears explicitUnauthTheme and resets to defaults
    usePreferencesStore.getState().resetPreferences()
    expect(usePreferencesStore.getState().theme).toBe('system')
    expect(usePreferencesStore.getState().explicitUnauthTheme).toBe(false)

    // No-op resetPreferences when already at clean defaults does not bump localChangeId
    const baselineChangeId = usePreferencesStore.getState().localChangeId
    usePreferencesStore.getState().resetPreferences()
    expect(usePreferencesStore.getState().localChangeId).toBe(baselineChangeId)

    // 2. While session.loading === true on /login with stale ownerUid, setTheme STILL sets explicitUnauthTheme
    window.history.pushState({}, '', '/login')
    usePreferencesStore.setState({ ownerUid: 'uid-stale', theme: 'system' })
    useSessionStore.setState({ isAuthenticated: false, loading: true })
    usePreferencesStore.getState().setTheme('light')
    expect(usePreferencesStore.getState().explicitUnauthTheme).toBe(true)
    window.history.pushState({}, '', '/')

    // 3. Authenticated setTheme never sets explicitUnauthTheme
    usePreferencesStore.setState({ explicitUnauthTheme: false, theme: 'system' })
    useSessionStore.setState({ isAuthenticated: true, loading: false })
    usePreferencesStore.getState().setTheme('dark')
    expect(usePreferencesStore.getState().explicitUnauthTheme).toBe(false)

    // 4. initPreferencesDom degrades safely when window.matchMedia is missing
    const originalMatchMedia = window.matchMedia
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: undefined,
    })
    try {
      const dispose = initPreferencesDom()
      expect(usePreferencesStore.getState().systemTheme).toBe('light')
      dispose()
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      })
    }
  })
})
