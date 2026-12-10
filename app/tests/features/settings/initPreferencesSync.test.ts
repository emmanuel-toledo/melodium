import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_PREFERENCES } from '@/shared/constants/preferences'
import { usePreferencesStore } from '@/shared/stores/preferences.store'
import { useSessionStore } from '@/shared/stores/session.store'
import type { RemotePreferencesSnapshot } from '@/features/settings/apis/services/preferences.service'
import type { ApiError } from '@/shared/interfaces/apiError.interface'

const {
  toastErrorMock,
  setUserPreferencesMock,
  updateUserPreferencesMock,
  subscribeUserPreferencesMock,
} = vi.hoisted(() => ({
  toastErrorMock: vi.fn(),
  setUserPreferencesMock: vi.fn(),
  updateUserPreferencesMock: vi.fn(),
  subscribeUserPreferencesMock: vi.fn(),
}))

vi.mock('sonner', () => ({
  toast: {
    error: toastErrorMock,
  },
}))

vi.mock('@/features/settings/apis/services/preferences.service', () => ({
  getUserPreferences: vi.fn(),
  setUserPreferences: setUserPreferencesMock,
  updateUserPreferences: updateUserPreferencesMock,
  subscribeUserPreferences: subscribeUserPreferencesMock,
}))

import {
  initPreferencesSync,
  resetAndSyncPreferences,
} from '@/features/settings/utils/initPreferencesSync'

async function flushMicrotasks() {
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

describe('initPreferencesSync (Spec 007 FR-12)', () => {
  let dispose: (() => void) | null = null

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    window.history.replaceState({}, '', '/settings')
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
    dispose?.()
    dispose = null
  })

  it('EC-13: attaches immediately if session is already authenticated on startup and hydrates remote doc without echo writes', async () => {
    const unsubMock = vi.fn()
    let onDataCb: ((snap: RemotePreferencesSnapshot) => void) | undefined
    subscribeUserPreferencesMock.mockImplementation((_uid, onData) => {
      onDataCb = onData
      return unsubMock
    })

    useSessionStore.setState({
      isAuthenticated: true,
      profile: {
        id: 'uid-1',
        displayName: 'Ana',
        email: 'ana@example.com',
        photoURL: null,
      },
    })

    dispose = initPreferencesSync()
    expect(initPreferencesSync()).toBe(dispose)
    await flushMicrotasks()

    expect(subscribeUserPreferencesMock).toHaveBeenCalledWith(
      'uid-1',
      expect.any(Function),
      expect.any(Function),
    )

    // Ignore pending-writes echo
    onDataCb?.({
      exists: true,
      data: { ...DEFAULT_PREFERENCES, accentColor: 'coral' },
      hasPendingWrites: true,
    })
    expect(usePreferencesStore.getState().accentColor).toBe('violet')

    // Confirmed server snapshot hydrates without triggering writes
    onDataCb?.({
      exists: true,
      data: {
        ...DEFAULT_PREFERENCES,
        theme: 'dark',
        accentColor: 'emerald',
        leftHandedChords: true,
      },
      hasPendingWrites: false,
    })

    expect(usePreferencesStore.getState().theme).toBe('dark')
    expect(usePreferencesStore.getState().accentColor).toBe('emerald')
    expect(usePreferencesStore.getState().leftHandedChords).toBe(true)
    expect(usePreferencesStore.getState().syncStatus).toBe('synced')
    expect(setUserPreferencesMock).not.toHaveBeenCalled()
    expect(updateUserPreferencesMock).not.toHaveBeenCalled()

    dispose()
    dispose = null
    expect(unsubMock).toHaveBeenCalledTimes(1)
  })

  it('EC-1 / EC-11: seeds Firestore on first login (!snap.exists()) and retries offline seed cleanly', async () => {
    let onDataCb: ((snap: RemotePreferencesSnapshot) => void) | undefined
    subscribeUserPreferencesMock.mockImplementation((_uid, onData) => {
      onDataCb = onData
      return vi.fn()
    })

    usePreferencesStore.setState({ ...DEFAULT_PREFERENCES, theme: 'dark' })
    setUserPreferencesMock.mockRejectedValueOnce({
      status: 503,
      code: 'unavailable',
      message: 'Offline',
    })

    dispose = initPreferencesSync()
    useSessionStore.setState({
      isAuthenticated: true,
      profile: { id: 'uid-new', displayName: null, email: null, photoURL: null },
    })
    await flushMicrotasks()

    onDataCb?.({ exists: false, data: null, hasPendingWrites: false })
    await flushMicrotasks()

    expect(setUserPreferencesMock).toHaveBeenCalledWith('uid-new', {
      ...DEFAULT_PREFERENCES,
      theme: 'dark',
    })
    expect(usePreferencesStore.getState().syncStatus).toBe('error')
    expect(usePreferencesStore.getState().needsSeed).toBe(true)
    expect(toastErrorMock).toHaveBeenCalledTimes(1)

    // Retry once back online
    setUserPreferencesMock.mockResolvedValueOnce(undefined)
    usePreferencesStore.getState().requestRetrySync()
    await flushMicrotasks()

    expect(usePreferencesStore.getState().syncStatus).toBe('synced')
    expect(usePreferencesStore.getState().needsSeed).toBe(false)
    expect(usePreferencesStore.getState().lastAnnouncement?.message).toBe(
      'Preferencias sincronizadas.',
    )
  })

  it('EC-4 / EC-5 / EC-6 / EC-7: protects pre-snapshot & in-flight edits via pendingFields, uses partial updateDoc, and coalesces rapid writes', async () => {
    let onDataCb: ((snap: RemotePreferencesSnapshot) => void) | undefined
    subscribeUserPreferencesMock.mockImplementation((_uid, onData) => {
      onDataCb = onData
      return vi.fn()
    })

    const deferred: { resolve?: () => void } = {}
    updateUserPreferencesMock
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            deferred.resolve = resolve
          }),
      )
      .mockResolvedValue(undefined)

    dispose = initPreferencesSync()
    useSessionStore.setState({
      isAuthenticated: true,
      profile: { id: 'uid-2', displayName: null, email: null, photoURL: null },
    })
    await flushMicrotasks()

    // Initial confirmed remote doc
    onDataCb?.({
      exists: true,
      data: DEFAULT_PREFERENCES,
      hasPendingWrites: false,
    })

    // User edits accentColor -> starts first partial updateDoc
    usePreferencesStore.getState().setAccentColor('amber')
    await flushMicrotasks()
    expect(updateUserPreferencesMock).toHaveBeenCalledTimes(1)
    expect(updateUserPreferencesMock).toHaveBeenCalledWith('uid-2', {
      accentColor: 'amber',
    })

    // Rapid second & third edits while first write is in flight
    usePreferencesStore.getState().setLeftHandedChords(true)
    usePreferencesStore.getState().setReaderFontScale('xl')

    // Stale server snapshot arrives mid-flight -> must NOT revert in-flight or pending keys
    onDataCb?.({
      exists: true,
      data: { ...DEFAULT_PREFERENCES, theme: 'dark' },
      hasPendingWrites: false,
    })
    expect(usePreferencesStore.getState().accentColor).toBe('amber')
    expect(usePreferencesStore.getState().leftHandedChords).toBe(true)
    expect(usePreferencesStore.getState().readerFontScale).toBe('xl')
    expect(usePreferencesStore.getState().theme).toBe('dark')

    // Complete first write -> trailing coalesced write flushes remaining pending fields
    deferred.resolve?.()
    await flushMicrotasks()

    expect(updateUserPreferencesMock).toHaveBeenCalledTimes(2)
    expect(updateUserPreferencesMock).toHaveBeenLastCalledWith('uid-2', {
      leftHandedChords: true,
      readerFontScale: 'xl',
    })
    expect(usePreferencesStore.getState().pendingFields).toEqual([])
    expect(usePreferencesStore.getState().syncStatus).toBe('synced')
  })

  it('falls back to full setDoc when partial updateDoc rejects with 404 not-found', async () => {
    let onDataCb: ((snap: RemotePreferencesSnapshot) => void) | undefined
    subscribeUserPreferencesMock.mockImplementation((_uid, onData) => {
      onDataCb = onData
      return vi.fn()
    })
    updateUserPreferencesMock.mockRejectedValueOnce({
      status: 404,
      code: 'not-found',
      message: 'Missing',
    })
    setUserPreferencesMock.mockResolvedValueOnce(undefined)

    dispose = initPreferencesSync()
    useSessionStore.setState({
      isAuthenticated: true,
      profile: { id: 'uid-404', displayName: null, email: null, photoURL: null },
    })
    await flushMicrotasks()

    onDataCb?.({
      exists: true,
      data: DEFAULT_PREFERENCES,
      hasPendingWrites: false,
    })

    usePreferencesStore.getState().setTheme('dark')
    await flushMicrotasks()

    expect(setUserPreferencesMock).toHaveBeenCalledWith('uid-404', {
      ...DEFAULT_PREFERENCES,
      theme: 'dark',
    })
    expect(usePreferencesStore.getState().syncStatus).toBe('synced')
  })

  it('EC-9: suppresses error toast outside /settings and re-subscribes cleanly on subscribe-phase retry', async () => {
    window.history.replaceState({}, '', '/chord-sheets/song-1')
    let onDataCb: ((snap: RemotePreferencesSnapshot) => void) | undefined
    let onErrorCb: ((err: ApiError) => void) | undefined
    subscribeUserPreferencesMock.mockImplementation((_uid, onData, onError) => {
      onDataCb = onData
      onErrorCb = onError
      return vi.fn()
    })

    dispose = initPreferencesSync()
    useSessionStore.setState({
      isAuthenticated: true,
      profile: { id: 'uid-off', displayName: null, email: null, photoURL: null },
    })
    await flushMicrotasks()

    onErrorCb?.({
      status: 503,
      code: 'unavailable',
      message: 'Offline',
    })
    expect(usePreferencesStore.getState().syncStatus).toBe('error')
    expect(usePreferencesStore.getState().failedPhase).toBe('subscribe')
    expect(toastErrorMock).not.toHaveBeenCalled()

    // User navigates to /settings and clicks Retry -> re-subscribes
    window.history.replaceState({}, '', '/settings')
    usePreferencesStore.getState().requestRetrySync()
    await flushMicrotasks()

    expect(subscribeUserPreferencesMock).toHaveBeenCalledTimes(2)
    onDataCb?.({
      exists: true,
      data: DEFAULT_PREFERENCES,
      hasPendingWrites: false,
    })
    expect(usePreferencesStore.getState().syncStatus).toBe('synced')
    expect(usePreferencesStore.getState().lastAnnouncement?.message).toBe(
      'Preferencias sincronizadas.',
    )
  })

  it('EC-2 / EC-10: resetAndSyncPreferences writes full defaults without duplicate error toast and sign-out clears non-theme prefs', async () => {
    let onDataCb: ((snap: RemotePreferencesSnapshot) => void) | undefined
    subscribeUserPreferencesMock.mockImplementation((_uid, onData) => {
      onDataCb = onData
      return vi.fn()
    })

    dispose = initPreferencesSync()
    useSessionStore.setState({
      isAuthenticated: true,
      profile: { id: 'uid-reset', displayName: null, email: null, photoURL: null },
    })
    await flushMicrotasks()

    onDataCb?.({
      exists: true,
      data: {
        ...DEFAULT_PREFERENCES,
        theme: 'dark',
        accentColor: 'coral',
        leftHandedChords: true,
      },
      hasPendingWrites: false,
    })

    // Offline reset returns 'offline' and suppresses generic sync error toast
    setUserPreferencesMock.mockRejectedValueOnce({
      status: 503,
      code: 'unavailable',
      message: 'Offline',
    })
    const offlineResult = await resetAndSyncPreferences()
    expect(offlineResult).toBe('offline')
    expect(toastErrorMock).not.toHaveBeenCalled()
    expect(usePreferencesStore.getState().accentColor).toBe('violet')

    // Online reset returns 'synced'
    setUserPreferencesMock.mockResolvedValueOnce(undefined)
    usePreferencesStore.setState({ accentColor: 'emerald', theme: 'dark' })
    const onlineResult = await resetAndSyncPreferences()
    expect(onlineResult).toBe('synced')

    // Sign-out preserves ONLY theme and clears accent/zurdo/panels + ownerUid
    usePreferencesStore.setState({
      theme: 'dark',
      accentColor: 'coral',
      leftHandedChords: true,
      detailChordsPanelMode: 'closed',
    })
    useSessionStore.setState({ isAuthenticated: false, profile: null })
    await flushMicrotasks()

    expect(usePreferencesStore.getState().theme).toBe('dark')
    expect(usePreferencesStore.getState().accentColor).toBe('violet')
    expect(usePreferencesStore.getState().leftHandedChords).toBe(false)
    expect(usePreferencesStore.getState().detailChordsPanelMode).toBe('auto')
    expect(usePreferencesStore.getState().ownerUid).toBeNull()
  })

  it('EC-12: cancels pending dynamic import cleanly if session signs out before subscription attaches', async () => {
    dispose = initPreferencesSync()
    useSessionStore.setState({
      isAuthenticated: true,
      profile: { id: 'uid-race', displayName: null, email: null, photoURL: null },
    })
    // Immediate sign-out before microtasks settle
    useSessionStore.setState({ isAuthenticated: false, profile: null })
    await flushMicrotasks()

    expect(subscribeUserPreferencesMock).not.toHaveBeenCalled()
    expect(usePreferencesStore.getState().syncStatus).toBe('idle')
  })

  it('EC-8 / EC-9: flushes reload-persisted pendingFields on initial snapshot, announces failed write retry, and handles uninitialized reset', async () => {
    // Before initPreferencesSync, resetAndSyncPreferences resolves cleanly as synced
    expect(await resetAndSyncPreferences()).toBe('synced')

    let onDataCb: ((snap: RemotePreferencesSnapshot) => void) | undefined
    let onErrorCb: ((err: ApiError) => void) | undefined
    subscribeUserPreferencesMock.mockImplementation((_uid, onData, onError) => {
      onDataCb = onData
      onErrorCb = onError
      return vi.fn()
    })

    // Simulate reload mid-save: ownerUid matches & pendingFields has ['accentColor']
    usePreferencesStore.setState({
      ...DEFAULT_PREFERENCES,
      ownerUid: 'uid-reload',
      accentColor: 'emerald',
      pendingFields: ['accentColor'],
    })
    updateUserPreferencesMock.mockRejectedValueOnce({
      status: 503,
      code: 'unavailable',
      message: 'Offline',
    })

    dispose = initPreferencesSync()
    useSessionStore.setState({
      isAuthenticated: true,
      profile: {
        id: 'uid-reload',
        displayName: null,
        email: null,
        photoURL: null,
      },
    })
    await flushMicrotasks()

    // Initial remote snapshot has stale 'violet' -> emerald stays protected & attempts flush (which fails)
    onDataCb?.({
      exists: true,
      data: DEFAULT_PREFERENCES,
      hasPendingWrites: false,
    })
    await flushMicrotasks()
    expect(usePreferencesStore.getState().accentColor).toBe('emerald')
    expect(usePreferencesStore.getState().syncStatus).toBe('error')

    // Retry write fails again -> announces syncError
    updateUserPreferencesMock.mockRejectedValueOnce({
      status: 503,
      code: 'unavailable',
      message: 'Still offline',
    })
    usePreferencesStore.getState().requestRetrySync()
    await flushMicrotasks()
    expect(usePreferencesStore.getState().lastAnnouncement?.message).toBe(
      'Error al sincronizar preferencias.',
    )

    // Subscribe error followed by failing subscribe retry -> announces syncError
    onErrorCb?.({ status: 503, code: 'unavailable', message: 'Sub failed' })
    usePreferencesStore.getState().requestRetrySync()
    await flushMicrotasks()
    onErrorCb?.({ status: 503, code: 'unavailable', message: 'Sub failed 2' })
    expect(usePreferencesStore.getState().lastAnnouncement?.message).toBe(
      'Error al sincronizar preferencias.',
    )
  })

  it('EC-5 / EC-6: defers pre-snapshot edits until initial snapshot settles and protects same-field mutations during an in-flight write', async () => {
    let onDataCb: ((snap: RemotePreferencesSnapshot) => void) | undefined
    subscribeUserPreferencesMock.mockImplementation((_uid, onData) => {
      onDataCb = onData
      return vi.fn()
    })

    const deferredWrite1: { resolve?: () => void } = {}
    updateUserPreferencesMock
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            deferredWrite1.resolve = resolve
          }),
      )
      .mockResolvedValue(undefined)

    dispose = initPreferencesSync()
    useSessionStore.setState({
      isAuthenticated: true,
      profile: {
        id: 'uid-same-field',
        displayName: null,
        email: null,
        photoURL: null,
      },
    })
    await flushMicrotasks()

    // Pre-snapshot edit (EC-6): must NOT clobber remote doc with premature setDoc
    usePreferencesStore.getState().setTheme('light')
    await flushMicrotasks()
    expect(setUserPreferencesMock).not.toHaveBeenCalled()
    expect(updateUserPreferencesMock).not.toHaveBeenCalled()

    // Initial remote snapshot brings remote accentColor='amber' & old theme='system'
    onDataCb?.({
      exists: true,
      data: { ...DEFAULT_PREFERENCES, theme: 'system', accentColor: 'amber' },
      hasPendingWrites: false,
    })
    await flushMicrotasks()

    // Remote accentColor hydrated; local theme='light' survived & started Write 1 via updateDoc
    expect(usePreferencesStore.getState().accentColor).toBe('amber')
    expect(usePreferencesStore.getState().theme).toBe('light')
    expect(updateUserPreferencesMock).toHaveBeenCalledTimes(1)
    expect(updateUserPreferencesMock).toHaveBeenCalledWith('uid-same-field', {
      theme: 'light',
    })

    // While Write 1 ('light') is still in flight, user clicks ThemeToggle again -> 'dark'
    usePreferencesStore.getState().setTheme('dark')

    // Write 1 ('light') resolves -> must NOT clear 'theme' from pendingFields!
    deferredWrite1.resolve?.()
    // Even if Firestore echoes Write 1's server snapshot ('light'), 'dark' must NOT revert
    onDataCb?.({
      exists: true,
      data: { ...DEFAULT_PREFERENCES, theme: 'light', accentColor: 'amber' },
      hasPendingWrites: false,
    })
    await flushMicrotasks()

    expect(usePreferencesStore.getState().theme).toBe('dark')
    expect(updateUserPreferencesMock).toHaveBeenCalledTimes(2)
    expect(updateUserPreferencesMock).toHaveBeenLastCalledWith(
      'uid-same-field',
      { theme: 'dark' },
    )
    expect(usePreferencesStore.getState().pendingFields).toEqual([])
    expect(usePreferencesStore.getState().syncStatus).toBe('synced')
  })

  it('Spec 010 EC-12: upgrades legacy 8-field/11-field docs via full 12-field setDoc on next write and preserves genuine 403 error propagation', async () => {
    let onDataCb: ((snap: RemotePreferencesSnapshot) => void) | undefined
    subscribeUserPreferencesMock.mockImplementation((_uid, onData) => {
      onDataCb = onData
      return vi.fn()
    })
    setUserPreferencesMock.mockResolvedValueOnce(undefined)

    dispose = initPreferencesSync()
    useSessionStore.setState({
      isAuthenticated: true,
      profile: {
        id: 'uid-legacy',
        displayName: null,
        email: null,
        photoURL: null,
      },
    })
    await flushMicrotasks()

    // Legacy 8-field snapshot arrives without local pendingFields -> does NOT write on read
    onDataCb?.({
      exists: true,
      data: { ...DEFAULT_PREFERENCES, theme: 'dark' },
      hasPendingWrites: false,
      needsSchemaBackfill: true,
    })
    await flushMicrotasks()
    expect(setUserPreferencesMock).not.toHaveBeenCalled()
    expect(updateUserPreferencesMock).not.toHaveBeenCalled()

    // Next user edit upgrades the document via full 11-field setDoc
    usePreferencesStore.getState().setPlaybackScrollSpeed(5.5)
    await flushMicrotasks()

    expect(setUserPreferencesMock).toHaveBeenCalledTimes(1)
    expect(setUserPreferencesMock).toHaveBeenCalledWith('uid-legacy', {
      ...DEFAULT_PREFERENCES,
      theme: 'dark',
      playbackScrollSpeed: 5.5,
    })
    expect(updateUserPreferencesMock).not.toHaveBeenCalled()
    expect(usePreferencesStore.getState().syncStatus).toBe('synced')

    // Subsequent edit uses partial updateDoc and propagates genuine 403 without masking via setDoc
    updateUserPreferencesMock.mockRejectedValueOnce({
      status: 403,
      code: 'permission-denied',
      message: 'Denied',
    })
    usePreferencesStore.getState().setPlaybackShowChords(false)
    await flushMicrotasks()

    expect(updateUserPreferencesMock).toHaveBeenCalledWith('uid-legacy', {
      playbackShowChords: false,
    })
    expect(setUserPreferencesMock).toHaveBeenCalledTimes(1)
    expect(usePreferencesStore.getState().syncStatus).toBe('error')
    expect(usePreferencesStore.getState().syncError?.status).toBe(403)
  })
})
