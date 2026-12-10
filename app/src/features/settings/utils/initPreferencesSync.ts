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
  return window.location.pathname.startsWith(SETTINGS_ROUTE_PATH)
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
  if (!activeFlush) return 'synced'
  return activeFlush({ suppressErrorToast: true, fullWrite: true })
}

/**
 * Wires real-time Firestore cross-device preference sync outside React (zero
 * `useEffect`, mirroring `initAuthSession()` — Spec 007 FR-12 / Plan D3):
 * - Checks initial `useSessionStore.getState()` immediately on boot (EC-13).
 * - Dynamically imports `preferences.service` only when authenticated (D4).
 * - Guards async dynamic import with `sessionGeneration` against races (EC-12).
 * - Protects pre-snapshot, in-flight, and reload-persisted edits via `pendingFields`.
 * - Uses field-level `updateDoc` for single-field edits & full `setDoc` for seed/reset.
 * - Resets non-theme preferences on sign-out to prevent cross-account leakage (EC-2).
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
  let isWriting = false
  let pendingTrailingFlush = false
  let pendingTrailingFullWrite = false
  let inFlightKeys = new Set<SyncedPreferenceKey>()
  let lastHandledLocalChangeId = usePreferencesStore.getState().localChangeId
  let lastHandledRetryId = usePreferencesStore.getState().retrySyncRequestId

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
      return useSessionStore.getState().isAuthenticated ? 'offline' : 'synced'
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
      return 'synced'
    }

    isWriting = true
    pendingTrailingFlush = false
    pendingTrailingFullWrite = false
    const snapshotPrefs = extractSyncedPreferences(currentState)
    const keysBatch: SyncedPreferenceKey[] = shouldFullWrite
      ? (Object.keys(snapshotPrefs) as SyncedPreferenceKey[])
      : [...keysToWrite]
    inFlightKeys = new Set(keysBatch)
    currentState.setSyncState('saving', null, null)

    try {
      if (shouldFullWrite) {
        await service.setUserPreferences(uid, snapshotPrefs)
        hasRemoteDoc = true
        needsSchemaBackfill = false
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
            hasRemoteDoc = true
            needsSchemaBackfill = false
          } else {
            throw updateError
          }
        }
      }

      if (generation !== sessionGeneration) return 'synced'

      const postWrite = usePreferencesStore.getState()
      const stillMatchingKeys = keysBatch.filter(
        (key) => postWrite[key] === snapshotPrefs[key],
      )
      if (stillMatchingKeys.length > 0) {
        postWrite.markFieldsSynced(stillMatchingKeys)
      }
      postWrite.setNeedsSeed(false)
      postWrite.setOwnerUid(uid)
      inFlightKeys = new Set()
      isWriting = false

      const needsAnotherPass =
        pendingTrailingFlush ||
        usePreferencesStore.getState().pendingFields.length > 0

      if (needsAnotherPass) {
        const nextFull = pendingTrailingFullWrite
        pendingTrailingFlush = false
        pendingTrailingFullWrite = false
        return flushPendingWrites({
          suppressErrorToast: options?.suppressErrorToast,
          fullWrite: nextFull,
        })
      }

      usePreferencesStore.getState().setSyncState('synced', null, null)
      return 'synced'
    } catch (error) {
      inFlightKeys = new Set()
      isWriting = false
      pendingTrailingFlush = false
      pendingTrailingFullWrite = false

      if (generation !== sessionGeneration) return 'offline'

      const apiError = error as ApiError
      usePreferencesStore.getState().setSyncState('error', apiError, 'write')
      if (!options?.suppressErrorToast) {
        showScopedSyncErrorToast()
      }
      return 'offline'
    }
  }

  activeFlush = flushPendingWrites

  const attachSessionSync = async (uid: string, generation: number) => {
    cleanupSnapshot()
    initialSnapshotSettled = false
    hasRemoteDoc = false
    needsSchemaBackfill = false
    isWriting = false
    pendingTrailingFlush = false
    pendingTrailingFullWrite = false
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
      showScopedSyncErrorToast()
      return
    }

    if (generation !== sessionGeneration) return
    loadedService = service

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

          const afterHydrate = usePreferencesStore.getState()
          if (afterHydrate.pendingFields.length > 0 && !isWriting) {
            void flushPendingWrites().then((result) => {
              if (!announceNextSyncOutcome) return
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
          }
        } else {
          hasRemoteDoc = false
          needsSchemaBackfill = false
          store.setOwnerUid(uid)
          store.setNeedsSeed(true)
          void flushPendingWrites({ fullWrite: true }).then((result) => {
            if (!announceNextSyncOutcome) return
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

  const handleSessionChange = (
    isAuthenticated: boolean,
    uid: string | null,
  ) => {
    const nextUid = isAuthenticated && uid ? uid : null
    if (nextUid === activeUid) return

    sessionGeneration += 1
    const generation = sessionGeneration
    cleanupSnapshot()
    activeUid = nextUid
    initialSnapshotSettled = false
    hasRemoteDoc = false
    needsSchemaBackfill = false
    isWriting = false
    pendingTrailingFlush = false
    pendingTrailingFullWrite = false
    inFlightKeys = new Set()

    if (nextUid === null) {
      usePreferencesStore.getState().clearAuthenticatedPreferences()
      return
    }

    void attachSessionSync(nextUid, generation)
  }

  // Immediate startup check for already-authenticated sessions (EC-13).
  const initialSession = useSessionStore.getState()
  handleSessionChange(
    initialSession.isAuthenticated,
    initialSession.profile?.id ?? null,
  )

  const unsubscribeSession = useSessionStore.subscribe((state) => {
    handleSessionChange(state.isAuthenticated, state.profile?.id ?? null)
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
      state.announce(ANNOUNCE_RETRYING)

      if (state.failedPhase === 'subscribe' || unsubscribeSnapshot === null) {
        announceNextSyncOutcome = true
        sessionGeneration += 1
        void attachSessionSync(uid, sessionGeneration)
        return
      }

      void flushPendingWrites().then((result) => {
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
    cleanupSnapshot()
    unsubscribeSession()
    unsubscribePrefs()
    activeUid = null
    activeFlush = null
    disposeSync = null
  }

  return disposeSync
}
