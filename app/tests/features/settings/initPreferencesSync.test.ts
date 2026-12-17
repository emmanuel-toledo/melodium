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

describe('initPreferencesSync', () => {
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

    // Explicitly toggled theme while unauthenticated seeds that theme on first login
    usePreferencesStore.setState({
      ...DEFAULT_PREFERENCES,
      theme: 'dark',
      explicitUnauthTheme: true,
    })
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

    // Simulate reload mid-save: auth is still resolving (loading: true) while ownerUid matches & pendingFields has ['accentColor']
    useSessionStore.setState({
      isAuthenticated: false,
      loading: true,
      profile: null,
    })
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

  it('upgrades legacy 8-field/11-field docs via full 12-field setDoc on next write and preserves genuine 403 error propagation', async () => {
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

  it('EC-8 / EC-9: clears stale preferences on cold-start expired session, direct uid-A -> uid-B switch, and seeds brand-new User B with theme "system" unless explicitly toggled while signed out', async () => {
    let onDataCb: ((snap: RemotePreferencesSnapshot) => void) | undefined
    subscribeUserPreferencesMock.mockImplementation((_uid, onData) => {
      onDataCb = onData
      return vi.fn()
    })
    setUserPreferencesMock.mockResolvedValue(undefined)

    // 1. Cold-start expired session (loading: false, isAuthenticated: false) with stale ownerUid
    useSessionStore.setState({ isAuthenticated: false, loading: false, profile: null })
    usePreferencesStore.setState({
      ...DEFAULT_PREFERENCES,
      ownerUid: 'uid-expired',
      accentColor: 'amber',
      leftHandedChords: true,
      theme: 'dark',
    })

    dispose = initPreferencesSync()
    expect(usePreferencesStore.getState().ownerUid).toBeNull()
    expect(usePreferencesStore.getState().accentColor).toBe('violet')
    expect(usePreferencesStore.getState().leftHandedChords).toBe(false)
    // Visual theme stays dark on /login, but explicitUnauthTheme is false
    expect(usePreferencesStore.getState().theme).toBe('dark')
    expect(usePreferencesStore.getState().explicitUnauthTheme).toBe(false)

    // 2. Brand-new User B signs in without toggling ThemeToggle while signed out -> seeds 'system' (no dark bleed from Account A)
    useSessionStore.setState({
      isAuthenticated: true,
      loading: false,
      profile: { id: 'uid-b', displayName: null, email: null, photoURL: null },
    })
    await flushMicrotasks()

    onDataCb?.({ exists: false, data: null, hasPendingWrites: false })
    await flushMicrotasks()

    expect(setUserPreferencesMock).toHaveBeenCalledWith('uid-b', {
      ...DEFAULT_PREFERENCES,
      theme: 'system',
    })
    expect(usePreferencesStore.getState().theme).toBe('system')

    // 3. Direct uid-b -> uid-c transition clears uid-b's non-theme preferences immediately
    usePreferencesStore.setState({
      ...DEFAULT_PREFERENCES,
      ownerUid: 'uid-b',
      accentColor: 'coral',
      leftHandedChords: true,
    })
    useSessionStore.setState({
      isAuthenticated: true,
      loading: false,
      profile: { id: 'uid-c', displayName: null, email: null, photoURL: null },
    })
    await flushMicrotasks()

    expect(usePreferencesStore.getState().accentColor).toBe('violet')
    expect(usePreferencesStore.getState().leftHandedChords).toBe(false)
  })

  it('serializes concurrent resetAndSyncPreferences during an in-flight write, cleans up snapshot on error before Retry, handles pre-service Reset offline, and ignores stale generation rejections', async () => {
    let onDataCb: ((snap: RemotePreferencesSnapshot) => void) | undefined
    let onErrorCb: ((err: ApiError) => void) | undefined
    const unsub1 = vi.fn()
    const unsub2 = vi.fn()
    subscribeUserPreferencesMock
      .mockImplementationOnce((_uid, onData, onError) => {
        onDataCb = onData
        onErrorCb = onError
        return unsub1
      })
      .mockImplementationOnce((_uid, onData, onError) => {
        onDataCb = onData
        onErrorCb = onError
        return unsub2
      })

    let resolveInFlight!: () => void
    updateUserPreferencesMock.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveInFlight = resolve
        }),
    )
    setUserPreferencesMock.mockResolvedValue(undefined)

    // Pre-init / unattached reset while authenticated marks syncStatus='error' & returns 'offline' (account-reset EC-4)
    useSessionStore.setState({
      isAuthenticated: true,
      loading: false,
      profile: { id: 'uid-pre', displayName: null, email: null, photoURL: null },
    })
    const earlyReset = await resetAndSyncPreferences()
    expect(earlyReset).toBe('offline')
    expect(usePreferencesStore.getState().syncStatus).toBe('error')
    expect(usePreferencesStore.getState().failedPhase).toBe('write')

    // Start sync for uid-serial
    useSessionStore.setState({ isAuthenticated: false, loading: false, profile: null })
    dispose = initPreferencesSync()
    useSessionStore.setState({
      isAuthenticated: true,
      loading: false,
      profile: { id: 'uid-serial', displayName: null, email: null, photoURL: null },
    })
    await flushMicrotasks()

    onDataCb?.({
      exists: true,
      data: { ...DEFAULT_PREFERENCES, accentColor: 'emerald' },
      hasPendingWrites: false,
    })
    await flushMicrotasks()

    // Trigger in-flight updateDoc, then immediately trigger Reset while write is still pending
    usePreferencesStore.getState().setAccentColor('amber')
    await flushMicrotasks()
    expect(updateUserPreferencesMock).toHaveBeenCalledTimes(1)

    usePreferencesStore.getState().resetPreferences()
    const resetPromise = resetAndSyncPreferences()

    resolveInFlight()
    const resetOutcome = await resetPromise
    expect(resetOutcome).toBe('synced')
    expect(setUserPreferencesMock).toHaveBeenCalledWith(
      'uid-serial',
      DEFAULT_PREFERENCES,
    )
    expect(toastErrorMock).not.toHaveBeenCalled()

    // Subscribe error invokes cleanupSnapshot (unsub1) so Retry always re-subscribes even after a Reset
    onErrorCb?.({ status: 503, code: 'unavailable', message: 'Network lost' })
    expect(unsub1).toHaveBeenCalledTimes(1)
    expect(usePreferencesStore.getState().failedPhase).toBe('subscribe')

    usePreferencesStore.getState().requestRetrySync()
    await flushMicrotasks()
    expect(subscribeUserPreferencesMock).toHaveBeenCalledTimes(2)

    // Stale generation write rejection after sign-out does NOT corrupt signed-out state or toast
    let rejectStale!: (err: ApiError) => void
    updateUserPreferencesMock.mockImplementationOnce(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectStale = reject
        }),
    )
    onDataCb?.({
      exists: true,
      data: DEFAULT_PREFERENCES,
      hasPendingWrites: false,
    })
    await flushMicrotasks()
    toastErrorMock.mockClear()

    usePreferencesStore.getState().setLeftHandedChords(true)
    await flushMicrotasks()
    // User signs out while write is in flight
    useSessionStore.setState({ isAuthenticated: false, loading: false, profile: null })
    await flushMicrotasks()

    rejectStale({ status: 503, code: 'unavailable', message: 'Late failure' })
    await flushMicrotasks()

    expect(usePreferencesStore.getState().syncStatus).toBe('idle')
    expect(toastErrorMock).not.toHaveBeenCalled()
  })

  it('recovers after onSnapshot error when Reset succeeds (re-attaches listener & unlocks subsequent partial writes), protects pre-snapshot theme edits without tainting pendingFields, and retries failed pre-snapshot Reset via fullWrite', async () => {
    let onDataCb: ((snap: RemotePreferencesSnapshot) => void) | undefined
    let onErrorCb: ((err: ApiError) => void) | undefined
    subscribeUserPreferencesMock.mockImplementation((_uid, onData, onError) => {
      onDataCb = onData
      onErrorCb = onError
      return vi.fn()
    })
    setUserPreferencesMock.mockResolvedValue(undefined)
    updateUserPreferencesMock.mockResolvedValue(undefined)

    dispose = initPreferencesSync()
    useSessionStore.setState({
      isAuthenticated: true,
      loading: false,
      profile: { id: 'uid-recover', displayName: null, email: null, photoURL: null },
    })
    await flushMicrotasks()

    // 1. Initial onSnapshot errors before first snapshot ever settled
    onErrorCb?.({ status: 503, code: 'unavailable', message: 'Offline' })
    expect(usePreferencesStore.getState().syncStatus).toBe('error')
    expect(usePreferencesStore.getState().failedPhase).toBe('subscribe')

    // Reset fails first while still pre-snapshot -> pendingFullWriteRetry arms Retry for fullWrite
    setUserPreferencesMock.mockRejectedValueOnce({
      status: 503,
      code: 'unavailable',
      message: 'Still offline',
    })
    expect(await resetAndSyncPreferences()).toBe('offline')
    expect(usePreferencesStore.getState().failedPhase).toBe('write')

    // User clicks Reset again when online -> fullWrite succeeds, sets initialSnapshotSettled=true & re-attaches listener!
    setUserPreferencesMock.mockResolvedValueOnce(undefined)
    expect(await resetAndSyncPreferences()).toBe('synced')
    expect(subscribeUserPreferencesMock).toHaveBeenCalledTimes(2)

    // Subsequent single-field edit now flushes via updateDoc immediately (no longer blocked by !initialSnapshotSettled)
    usePreferencesStore.getState().setAccentColor('indigo')
    await flushMicrotasks()
    expect(updateUserPreferencesMock).toHaveBeenCalledWith('uid-recover', {
      accentColor: 'indigo',
    })

    // 2. Pre-snapshot failed Reset followed by requestRetrySync() (when snapshot is still attached) retries fullWrite
    dispose()
    dispose = null
    subscribeUserPreferencesMock.mockClear()
    setUserPreferencesMock.mockClear()
    updateUserPreferencesMock.mockClear()

    dispose = initPreferencesSync()
    useSessionStore.setState({
      isAuthenticated: true,
      loading: false,
      profile: { id: 'uid-retry-reset', displayName: null, email: null, photoURL: null },
    })
    await flushMicrotasks()
    setUserPreferencesMock.mockRejectedValueOnce({
      status: 503,
      code: 'unavailable',
      message: 'Offline',
    })
    expect(await resetAndSyncPreferences()).toBe('offline')
    expect(usePreferencesStore.getState().failedPhase).toBe('write')

    setUserPreferencesMock.mockResolvedValueOnce(undefined)
    usePreferencesStore.getState().requestRetrySync()
    await flushMicrotasks()
    expect(setUserPreferencesMock).toHaveBeenCalledTimes(2)
    expect(usePreferencesStore.getState().syncStatus).toBe('synced')

    // 3. Brand-new account (!exists) preserves explicit pre-snapshot theme edit AND resets non-edited stale theme without tainting pendingFields
    dispose()
    dispose = null
    setUserPreferencesMock.mockClear()

    useSessionStore.setState({ isAuthenticated: false, loading: false, profile: null })
    usePreferencesStore.setState({
      ...DEFAULT_PREFERENCES,
      theme: 'dark',
      ownerUid: null,
      pendingFields: [],
      explicitUnauthTheme: false,
    })
    dispose = initPreferencesSync()
    useSessionStore.setState({
      isAuthenticated: true,
      loading: false,
      profile: { id: 'uid-fresh-1', displayName: null, email: null, photoURL: null },
    })
    await flushMicrotasks()
    // Pre-snapshot local theme edit adds 'theme' to pendingFields
    usePreferencesStore.getState().setTheme('light')
    onDataCb?.({ exists: false, data: null, hasPendingWrites: false })
    await flushMicrotasks()
    expect(setUserPreferencesMock).toHaveBeenCalledWith('uid-fresh-1', {
      ...DEFAULT_PREFERENCES,
      theme: 'light',
    })

    // Brand-new account without explicitUnauthTheme & without 'theme' in pendingFields resets stale theme to 'system' cleanly without tainting pendingFields
    usePreferencesStore.setState({
      ...DEFAULT_PREFERENCES,
      theme: 'dark',
      ownerUid: 'uid-old',
      pendingFields: [],
      explicitUnauthTheme: false,
    })
    setUserPreferencesMock.mockImplementationOnce(() => new Promise(() => {}))
    useSessionStore.setState({
      isAuthenticated: true,
      loading: false,
      profile: { id: 'uid-fresh-2', displayName: null, email: null, photoURL: null },
    })
    await flushMicrotasks()
    onDataCb?.({ exists: false, data: null, hasPendingWrites: false })
    expect(usePreferencesStore.getState().theme).toBe('system')
    expect(usePreferencesStore.getState().pendingFields).toEqual([])
  })

  it('isolates Reset outcome & trailing suppressErrorToast, resets announceNextSyncOutcome on sign-out, and awaits inFlightWritePromise when snapshot arrives mid-write', async () => {
    let onDataCb: ((snap: RemotePreferencesSnapshot) => void) | undefined
    subscribeUserPreferencesMock.mockImplementation((_uid, onData) => {
      onDataCb = onData
      return vi.fn()
    })

    dispose = initPreferencesSync()
    useSessionStore.setState({
      isAuthenticated: true,
      loading: false,
      profile: { id: 'uid-iso', displayName: null, email: null, photoURL: null },
    })
    await flushMicrotasks()

    onDataCb?.({
      exists: true,
      data: { ...DEFAULT_PREFERENCES, accentColor: 'emerald' },
      hasPendingWrites: false,
    })
    await flushMicrotasks()

    // 1. In-flight Reset succeeds while a trailing normal edit arrives & fails ->
    // Reset returns its OWN 'synced' outcome, and the trailing edit STILL shows its error toast!
    let resolveReset!: () => void
    setUserPreferencesMock.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveReset = resolve
        }),
    )
    updateUserPreferencesMock.mockRejectedValueOnce({
      status: 503,
      code: 'unavailable',
      message: 'Trailing write offline',
    })

    const resetPromise = resetAndSyncPreferences()
    await flushMicrotasks()
    // Trailing normal edit while Reset is in flight
    usePreferencesStore.getState().setAccentColor('coral')
    resolveReset()

    const resetOutcome = await resetPromise
    await flushMicrotasks()
    expect(resetOutcome).toBe('synced')
    expect(toastErrorMock).toHaveBeenCalledTimes(1)

    // 2. announceNextSyncOutcome resets on sign-out/UID switch (no stale announcement for Account B)
    usePreferencesStore.setState({ failedPhase: 'subscribe', syncStatus: 'error' })
    usePreferencesStore.getState().requestRetrySync()
    useSessionStore.setState({ isAuthenticated: false, loading: false, profile: null })
    await flushMicrotasks()
    usePreferencesStore.setState({ lastAnnouncement: null })

    useSessionStore.setState({
      isAuthenticated: true,
      loading: false,
      profile: { id: 'uid-b-clean', displayName: null, email: null, photoURL: null },
    })
    await flushMicrotasks()
    onDataCb?.({
      exists: true,
      data: DEFAULT_PREFERENCES,
      hasPendingWrites: false,
    })
    expect(usePreferencesStore.getState().lastAnnouncement).toBeNull()

    // 3. When Retry triggers snapshot arrival while a write is already in flight, announce waits for inFlightWritePromise
    let resolveInFlight!: () => void
    setUserPreferencesMock.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveInFlight = resolve
        }),
    )
    usePreferencesStore.setState({
      syncStatus: 'error',
      failedPhase: 'subscribe',
    })
    usePreferencesStore.getState().requestRetrySync()
    await flushMicrotasks()
    // Start an in-flight fullWrite before the retry snapshot arrives
    const inFlightReset = resetAndSyncPreferences()
    await flushMicrotasks()
    onDataCb?.({
      exists: true,
      data: DEFAULT_PREFERENCES,
      hasPendingWrites: false,
    })
    expect(usePreferencesStore.getState().lastAnnouncement?.message).toBe(
      'Reintentando sincronización…',
    )
    resolveInFlight()
    await inFlightReset
    await flushMicrotasks()
    expect(usePreferencesStore.getState().lastAnnouncement?.message).toBe(
      'Preferencias sincronizadas.',
    )
  })

  it('EC-6: handles real dynamic import() failure cleanly by setting subscribe error and showing scoped toast', async () => {
    vi.resetModules()
    vi.doMock('@/features/settings/apis/services/preferences.service', () => {
      throw new Error('Failed to fetch dynamically imported module')
    })

    try {
      const [{ initPreferencesSync: freshInit }, { useSessionStore: freshSession }, { usePreferencesStore: freshPrefs }] =
        await Promise.all([
          import('@/features/settings/utils/initPreferencesSync'),
          import('@/shared/stores/session.store'),
          import('@/shared/stores/preferences.store'),
        ])

      window.history.replaceState({}, '', '/settings')
      freshSession.setState({
        isAuthenticated: false,
        loading: false,
        profile: null,
        signingOut: false,
        logoutRequestId: 0,
      })
      freshPrefs.setState({
        ...DEFAULT_PREFERENCES,
        ownerUid: null,
        pendingFields: [],
        needsSeed: false,
        syncStatus: 'idle',
        syncError: null,
        failedPhase: null,
      })

      const freshDispose = freshInit()
      try {
        freshSession.setState({
          isAuthenticated: true,
          loading: false,
          profile: {
            id: 'uid-chunk-err',
            displayName: null,
            email: null,
            photoURL: null,
          },
        })
        await flushMicrotasks()

        expect(freshPrefs.getState().syncStatus).toBe('error')
        expect(freshPrefs.getState().failedPhase).toBe('subscribe')
        expect(freshPrefs.getState().syncError?.message).toBe(
          'No pudimos cargar el servicio de sincronización.',
        )
        expect(toastErrorMock).toHaveBeenCalledTimes(1)
      } finally {
        freshDispose()
      }
    } finally {
      vi.doUnmock('@/features/settings/apis/services/preferences.service')
      vi.resetModules()
    }
  })
})
