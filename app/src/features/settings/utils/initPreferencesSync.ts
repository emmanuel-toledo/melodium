import { toast } from 'sonner'
import {
  extractSyncedPreferences,
  usePreferencesStore,
  type SyncedPreferenceKey,
  type SyncedUserPreferences,
} from '@/shared/stores/preferences.store'
import { useSessionStore } from '@/shared/stores/session.store'
import type { ApiError } from '@/shared/interfaces/apiError.interface'

const SETTINGS_ROUTE_PATH = '/settings'
const SYNC_ERROR_TOAST_ID = 'settings-sync-error'
const SYNC_ERROR_TOAST_MESSAGE =
  'No pudimos sincronizar tus preferencias. Tus cambios siguen activos en este dispositivo.'
const ANNOUNCE_RETRYING = 'Reintentando sincronización…'
const ANNOUNCE_SYNCED = 'Preferencias sincronizadas.'
const ANNOUNCE_SYNC_ERROR = 'Error al sincronizar preferencias.'

type PreferencesServiceModule =
  typeof import('../apis/services/preferences.service')

let disposeSync: (() => void) | null = null
let suppressNextSubscriberFlush = false
let announceNextSyncOutcome = false
let activeFlush:
  | ((options?: {
      suppressErrorToast?: boolean
      fullWrite?: boolean
    }) => Promise<'synced' | 'offline'>)
  | null = null

function isOnSettingsRoute(): boolean {
  if (typeof window === 'undefined') return false
  const { pathname } = window.location
  return pathname === SETTINGS_ROUTE_PATH || pathname.startsWith(`${SETTINGS_ROUTE_PATH}/`)
}

function showScopedSyncErrorToast(): void {
  if (!isOnSettingsRoute()) return
  toast.error(SYNC_ERROR_TOAST_MESSAGE, {
    id: SYNC_ERROR_TOAST_ID,
  })
}

/**
 * Resets all 11 synced preferences locally (0ms) and flushes the default full
 * payload to Firestore while suppressing the generic error toast so the caller
 * can display one unified toast (`settings-reset-success` or `settings-reset-offline`).
 */
export async function resetAndSyncPreferences(): Promise<'synced' | 'offline'> {
  suppressNextSubscriberFlush = true
  try {
    usePreferencesStore.getState().resetPreferences()
  } finally {
    suppressNextSubscriberFlush = false
  }
  if (!activeFlush) {
    if (useSessionStore.getState().isAuthenticated) {
      usePreferencesStore.getState().setSyncState(
        'error',
        {
          status: 0,
          message: SYNC_ERROR_TOAST_MESSAGE,
        },
        'write',
      )
      return 'offline'
    }
    return 'synced'
  }
  return activeFlush({ suppressErrorToast: true, fullWrite: true })
}

/**
 * Wires real-time Firestore cross-device preference sync outside React (zero
 * `useEffect`, mirroring `initAuthSession()`):
 * - Checks initial `useSessionStore.getState()` immediately on boot.
 * - Clears stale authenticated preferences on cold-start expired sessions or direct UID changes.
 * - Dynamically imports `preferences.service` only when authenticated.
 * - Guards async dynamic import, snapshots, and writes with `sessionGeneration`.
 * - Protects pre-snapshot, in-flight, and reload-persisted edits via `pendingFields`.
 * - Serializes concurrent flushes so Reset never drops or returns prematurely.
 * - Uses field-level `updateDoc` for single-field edits & full `setDoc` for seed/backfill/reset.
 */
export function initPreferencesSync(): () => void {
  if (disposeSync) return disposeSync

  let sessionGeneration = 0
  let activeUid: string | null = null
  let unsubscribeSnapshot: (() => void) | null = null
  let loadedService: PreferencesServiceModule | null = null
  let initialSnapshotSettled = false
  let hasRemoteDoc = false
  let needsSchemaBackfill = false
  let pendingFullWriteRetry = false
  let isWriting = false
  let inFlightWritePromise: Promise<'synced' | 'offline'> | null = null
  let pendingTrailingFlush = false
  let pendingTrailingFullWrite = false
  let pendingTrailingSuppressErrorToast = false
  let trailingWaiters: Array<(result: 'synced' | 'offline') => void> = []
  let inFlightKeys = new Set<SyncedPreferenceKey>()
  let lastHandledLocalChangeId = usePreferencesStore.getState().localChangeId
  let lastHandledRetryId = usePreferencesStore.getState().retrySyncRequestId

  const resolveTrailingWaiters = (result: 'synced' | 'offline') => {
    const waiters = trailingWaiters
    trailingWaiters = []
    for (const resolve of waiters) {
      resolve(result)
    }
  }

  const cleanupSnapshot = () => {
    if (unsubscribeSnapshot) {
      unsubscribeSnapshot()
      unsubscribeSnapshot = null
    }
  }

  const flushPendingWrites = async (options?: {
    suppressErrorToast?: boolean
    fullWrite?: boolean
  }): Promise<'synced' | 'offline'> => {
    const uid = activeUid
    const service = loadedService
    const generation = sessionGeneration

    if (!uid || !service) {
      if (useSessionStore.getState().isAuthenticated) {
        if (options?.fullWrite) {
          usePreferencesStore.getState().setSyncState(
            'error',
            {
              status: 0,
              message: SYNC_ERROR_TOAST_MESSAGE,
            },
            'write',
          )
        }
        return 'offline'
      }
      return 'synced'
    }

    if (!initialSnapshotSettled && !options?.fullWrite) {
      return 'synced'
    }

    const currentState = usePreferencesStore.getState()
    const keysToWrite = currentState.pendingFields
    const shouldFullWrite =
      Boolean(options?.fullWrite) ||
      currentState.needsSeed ||
      !hasRemoteDoc ||
      (needsSchemaBackfill && keysToWrite.length > 0)

    if (!shouldFullWrite && keysToWrite.length === 0) {
      if (currentState.syncStatus !== 'synced' && hasRemoteDoc) {
        currentState.setSyncState('synced', null, null)
      }
      return 'synced'
    }

    if (isWriting) {
      pendingTrailingFlush = true
      if (shouldFullWrite) pendingTrailingFullWrite = true
      if (options?.suppressErrorToast) {
        pendingTrailingSuppressErrorToast = true
      }
      if (options?.fullWrite || inFlightWritePromise) {
        return new Promise<'synced' | 'offline'>((resolve) => {
          trailingWaiters.push(resolve)
        })
      }
      return 'synced'
    }

    const runWrite = async (): Promise<'synced' | 'offline'> => {
      isWriting = true
      pendingTrailingFlush = false
      pendingTrailingFullWrite = false
      pendingTrailingSuppressErrorToast = false
      const snapshotPrefs = extractSyncedPreferences(currentState)
      const keysBatch: SyncedPreferenceKey[] = shouldFullWrite
        ? (Object.keys(snapshotPrefs) as SyncedPreferenceKey[])
        : [...keysToWrite]
      inFlightKeys = new Set(keysBatch)
      currentState.setSyncState('saving', null, null)

      let outcome: 'synced' | 'offline' = 'synced'

      try {
        if (shouldFullWrite) {
          await service.setUserPreferences(uid, snapshotPrefs)
        } else {
          const patch: Partial<SyncedUserPreferences> = {}
          for (const key of keysBatch) {
            ;(patch as Record<SyncedPreferenceKey, unknown>)[key] =
              snapshotPrefs[key]
          }
          try {
            await service.updateUserPreferences(uid, patch)
          } catch (updateError) {
            const apiErr = updateError as ApiError
            if (apiErr.status === 404) {
              await service.setUserPreferences(uid, snapshotPrefs)
            } else {
              throw updateError
            }
          }
        }

        if (generation !== sessionGeneration) return 'synced'

        hasRemoteDoc = true
        needsSchemaBackfill = false
        if (shouldFullWrite) {
          initialSnapshotSettled = true
          pendingFullWriteRetry = false
        }
        const postWrite = usePreferencesStore.getState()
        const stillMatchingKeys = keysBatch.filter(
          (key) => postWrite[key] === snapshotPrefs[key],
        )
        if (stillMatchingKeys.length > 0) {
          postWrite.markFieldsSynced(stillMatchingKeys)
        }
        postWrite.setNeedsSeed(false)
        postWrite.setOwnerUid(uid)

        // If Reset succeeded after a prior `onSnapshot` error, re-attach the
        // real-time listener so cross-device sync resumes automatically.
        if (shouldFullWrite && unsubscribeSnapshot === null) {
          attachSnapshotListener(uid, generation, service)
        }
      } catch (error) {
        if (generation !== sessionGeneration) return 'offline'

        outcome = 'offline'
        if (shouldFullWrite) {
          pendingFullWriteRetry = true
        }
        const apiError = error as ApiError
        usePreferencesStore.getState().setSyncState('error', apiError, 'write')
        if (!options?.suppressErrorToast && !pendingTrailingSuppressErrorToast) {
          showScopedSyncErrorToast()
        }
      }

      if (generation !== sessionGeneration) return outcome

      inFlightKeys = new Set()
      isWriting = false
      inFlightWritePromise = null

      const hasTrailingRequest =
        pendingTrailingFlush ||
        (outcome === 'synced' &&
          usePreferencesStore.getState().pendingFields.length > 0)

      if (hasTrailingRequest) {
        const nextFull = pendingTrailingFullWrite
        const nextSuppress = pendingTrailingSuppressErrorToast
        const nextWaiters = trailingWaiters
        trailingWaiters = []
        pendingTrailingFlush = false
        pendingTrailingFullWrite = false
        pendingTrailingSuppressErrorToast = false

        const trailingResult = await flushPendingWrites({
          suppressErrorToast: nextSuppress,
          fullWrite: nextFull,
        })
        for (const resolve of nextWaiters) {
          resolve(trailingResult)
        }
        return options?.fullWrite ? outcome : trailingResult
      }

      if (outcome === 'synced') {
        usePreferencesStore.getState().setSyncState('synced', null, null)
      }
      resolveTrailingWaiters(outcome)
      return outcome
    }

    const promise = runWrite()
    inFlightWritePromise = promise
    return promise
  }

  activeFlush = flushPendingWrites

  const attachSnapshotListener = (
    uid: string,
    generation: number,
    service: PreferencesServiceModule,
  ) => {
    cleanupSnapshot()
    unsubscribeSnapshot = service.subscribeUserPreferences(
      uid,
      (snapshot) => {
        if (generation !== sessionGeneration) return
        if (snapshot.hasPendingWrites) return

        initialSnapshotSettled = true
        const store = usePreferencesStore.getState()
        if (snapshot.exists && snapshot.data) {
          hasRemoteDoc = true
          needsSchemaBackfill = Boolean(snapshot.needsSchemaBackfill)
          const protectedKeys = new Set<SyncedPreferenceKey>(inFlightKeys)
          if (store.ownerUid === null || store.ownerUid === uid) {
            for (const key of store.pendingFields) protectedKeys.add(key)
          }

          store.hydrateFromRemote(snapshot.data, uid, protectedKeys)
          usePreferencesStore.getState().setExplicitUnauthTheme(false)

          const afterHydrate = usePreferencesStore.getState()
          if (afterHydrate.pendingFields.length > 0 && !isWriting) {
            void flushPendingWrites().then((result) => {
              if (generation !== sessionGeneration || !announceNextSyncOutcome) {
                return
              }
              announceNextSyncOutcome = false
              usePreferencesStore
                .getState()
                .announce(
                  result === 'synced'
                    ? ANNOUNCE_SYNCED
                    : ANNOUNCE_SYNC_ERROR,
                )
            })
          } else if (!isWriting) {
            afterHydrate.setSyncState('synced', null, null)
            if (announceNextSyncOutcome) {
              announceNextSyncOutcome = false
              afterHydrate.announce(ANNOUNCE_SYNCED)
            }
          } else if (announceNextSyncOutcome) {
            const pendingPromise = inFlightWritePromise
            if (pendingPromise) {
              void pendingPromise.then((result) => {
                if (
                  generation !== sessionGeneration ||
                  !announceNextSyncOutcome
                ) {
                  return
                }
                announceNextSyncOutcome = false
                usePreferencesStore
                  .getState()
                  .announce(
                    result === 'synced'
                      ? ANNOUNCE_SYNCED
                      : ANNOUNCE_SYNC_ERROR,
                  )
              })
            } else {
              announceNextSyncOutcome = false
              afterHydrate.announce(ANNOUNCE_SYNCED)
            }
          }
        } else {
          hasRemoteDoc = false
          needsSchemaBackfill = false
          // Brand-new account: only reset pre-login theme to `'system'` when the user
          // neither explicitly toggled ThemeToggle while signed out nor edited `theme`
          // locally before the first snapshot settled. Apply internally without tainting `pendingFields`.
          if (
            store.ownerUid !== uid &&
            !store.explicitUnauthTheme &&
            !store.pendingFields.includes('theme') &&
            store.theme !== 'system'
          ) {
            usePreferencesStore.setState({ theme: 'system' })
          }
          const latestStore = usePreferencesStore.getState()
          latestStore.setExplicitUnauthTheme(false)
          latestStore.setOwnerUid(uid)
          latestStore.setNeedsSeed(true)
          void flushPendingWrites({ fullWrite: true }).then((result) => {
            if (generation !== sessionGeneration || !announceNextSyncOutcome) {
              return
            }
            announceNextSyncOutcome = false
            usePreferencesStore
              .getState()
              .announce(
                result === 'synced'
                  ? ANNOUNCE_SYNCED
                  : ANNOUNCE_SYNC_ERROR,
              )
          })
        }
      },
      (apiError) => {
        if (generation !== sessionGeneration) return
        cleanupSnapshot()
        usePreferencesStore
          .getState()
          .setSyncState('error', apiError, 'subscribe')
        if (announceNextSyncOutcome) {
          announceNextSyncOutcome = false
          usePreferencesStore
            .getState()
            .announce(ANNOUNCE_SYNC_ERROR)
        }
        showScopedSyncErrorToast()
      },
    )
  }

  const attachSessionSync = async (uid: string, generation: number) => {
    cleanupSnapshot()
    initialSnapshotSettled = false
    hasRemoteDoc = false
    needsSchemaBackfill = false
    pendingFullWriteRetry = false
    isWriting = false
    inFlightWritePromise = null
    pendingTrailingFlush = false
    pendingTrailingFullWrite = false
    pendingTrailingSuppressErrorToast = false
    resolveTrailingWaiters('offline')
    inFlightKeys = new Set()

    usePreferencesStore.getState().setSyncState('loading', null, null)

    let service: PreferencesServiceModule
    try {
      service =
        loadedService ?? (await import('../apis/services/preferences.service'))
    } catch {
      if (generation !== sessionGeneration) return
      const err: ApiError = {
        status: 0,
        message: 'No pudimos cargar el servicio de sincronización.',
      }
      usePreferencesStore.getState().setSyncState('error', err, 'subscribe')
      if (announceNextSyncOutcome) {
        announceNextSyncOutcome = false
        usePreferencesStore.getState().announce(ANNOUNCE_SYNC_ERROR)
      }
      showScopedSyncErrorToast()
      return
    }

    if (generation !== sessionGeneration) return
    loadedService = service

    attachSnapshotListener(uid, generation, service)
  }

  const handleSessionChange = (
    isAuthenticated: boolean,
    loading: boolean,
    uid: string | null,
  ) => {
    const nextUid = isAuthenticated && uid ? uid : null

    // Cold-start expired session: clear leftover ownerUid once auth finishes resolving.
    if (nextUid === null) {
      if (loading) return
      const store = usePreferencesStore.getState()
      if (activeUid === null && store.ownerUid === null) return

      sessionGeneration += 1
      announceNextSyncOutcome = false
      cleanupSnapshot()
      activeUid = null
      initialSnapshotSettled = false
      hasRemoteDoc = false
      needsSchemaBackfill = false
      pendingFullWriteRetry = false
      isWriting = false
      inFlightWritePromise = null
      pendingTrailingFlush = false
      pendingTrailingFullWrite = false
      pendingTrailingSuppressErrorToast = false
      resolveTrailingWaiters('offline')
      inFlightKeys = new Set()
      store.clearAuthenticatedPreferences()
      return
    }

    if (nextUid === activeUid) return

    sessionGeneration += 1
    announceNextSyncOutcome = false
    const generation = sessionGeneration
    cleanupSnapshot()

    // Direct Account A -> Account B transition (or stale ownerUid from prior session):
    // wipe Account A's non-theme preferences before attaching Account B.
    const store = usePreferencesStore.getState()
    if (store.ownerUid !== null && store.ownerUid !== nextUid) {
      store.clearAuthenticatedPreferences()
    }

    activeUid = nextUid
    initialSnapshotSettled = false
    hasRemoteDoc = false
    needsSchemaBackfill = false
    pendingFullWriteRetry = false
    isWriting = false
    inFlightWritePromise = null
    pendingTrailingFlush = false
    pendingTrailingFullWrite = false
    pendingTrailingSuppressErrorToast = false
    resolveTrailingWaiters('offline')
    inFlightKeys = new Set()

    void attachSessionSync(nextUid, generation)
  }

  // Immediate startup check for already-authenticated or resolved sessions.
  const initialSession = useSessionStore.getState()
  handleSessionChange(
    initialSession.isAuthenticated,
    initialSession.loading,
    initialSession.profile?.id ?? null,
  )

  const unsubscribeSession = useSessionStore.subscribe((state) => {
    handleSessionChange(
      state.isAuthenticated,
      state.loading,
      state.profile?.id ?? null,
    )
  })

  const unsubscribePrefs = usePreferencesStore.subscribe((state) => {
    if (state.localChangeId > lastHandledLocalChangeId) {
      lastHandledLocalChangeId = state.localChangeId
      if (!suppressNextSubscriberFlush && activeUid !== null) {
        void flushPendingWrites()
      }
    }

    if (state.retrySyncRequestId > lastHandledRetryId) {
      lastHandledRetryId = state.retrySyncRequestId
      if (activeUid === null) return

      const uid = activeUid
      const retryGeneration = sessionGeneration
      state.announce(ANNOUNCE_RETRYING)

      if (state.failedPhase === 'subscribe' || unsubscribeSnapshot === null) {
        announceNextSyncOutcome = true
        sessionGeneration += 1
        void attachSessionSync(uid, sessionGeneration)
        return
      }

      void flushPendingWrites({
        fullWrite: pendingFullWriteRetry || state.needsSeed,
      }).then((result) => {
        if (retryGeneration !== sessionGeneration) return
        const latest = usePreferencesStore.getState()
        latest.announce(
          result === 'synced'
            ? ANNOUNCE_SYNCED
            : ANNOUNCE_SYNC_ERROR,
        )
      })
    }
  })

  disposeSync = () => {
    sessionGeneration += 1
    announceNextSyncOutcome = false
    suppressNextSubscriberFlush = false
    resolveTrailingWaiters('offline')
    cleanupSnapshot()
    unsubscribeSession()
    unsubscribePrefs()
    activeUid = null
    activeFlush = null
    disposeSync = null
  }

  return disposeSync
}
