import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentReference,
} from 'firebase/firestore'
import { db } from '@/shared/apis/firebase/firestore'
import { mapFirestoreError } from '@/shared/apis/firebase/firestoreErrors'
import {
  sanitizePreferences,
  SYNCED_PREFERENCE_KEYS,
  type SyncedPreferenceKey,
  type SyncedUserPreferences,
} from '@/shared/constants/preferences'
import type { ApiError } from '@/shared/interfaces/apiError.interface'

const USER_PREFERENCES_COLLECTION = 'userPreferences'
const EXPECTED_REMOTE_KEYS = new Set<string>([
  ...SYNCED_PREFERENCE_KEYS,
  'updatedAt',
])

function userPreferencesRef(uid: string): DocumentReference {
  return doc(db, USER_PREFERENCES_COLLECTION, uid)
}

function isCanonicalRemoteDoc(
  raw: unknown,
  sanitized: SyncedUserPreferences,
): boolean {
  if (typeof raw !== 'object' || raw === null) return false
  const record = raw as Record<string, unknown>
  const keys = Object.keys(record)

  // Missing keys or unexpected extra keys violate Firestore `hasAll`/`hasOnly` rules.
  if (keys.length !== EXPECTED_REMOTE_KEYS.size) return false
  for (const key of keys) {
    if (!EXPECTED_REMOTE_KEYS.has(key)) return false
  }
  if (
    !Object.hasOwn(record, 'updatedAt') ||
    typeof record.updatedAt !== 'object' ||
    record.updatedAt === null ||
    typeof (record.updatedAt as { toMillis?: unknown }).toMillis !== 'function'
  ) {
    return false
  }

  // Any value that required sanitization indicates an out-of-range/corrupt remote value.
  return SYNCED_PREFERENCE_KEYS.every(
    (key) => Object.hasOwn(record, key) && record[key] === sanitized[key],
  )
}

export interface RemotePreferencesSnapshot {
  exists: boolean
  data: SyncedUserPreferences | null
  hasPendingWrites: boolean
  /** True when an existing remote doc lacks newly introduced preference fields (e.g. legacy 8-field or 11-field docs). */
  needsSchemaBackfill?: boolean
}

/**
 * Direct O(1) read of `userPreferences/{uid}` (Spec 007 FR-11).
 * Returns `null` when the user has not persisted preferences yet.
 */
export async function getUserPreferences(
  uid: string,
): Promise<SyncedUserPreferences | null> {
  try {
    const snapshot = await getDoc(userPreferencesRef(uid))
    if (!snapshot.exists()) return null
    return sanitizePreferences(snapshot.data())
  } catch (error) {
    throw mapFirestoreError(error)
  }
}

/**
 * Writes the full 12-field preference payload (used for initial seed, schema
 * backfill, & Reset, Spec 007 FR-11 / FR-12 / Spec 010 FR-9).
 */
export async function setUserPreferences(
  uid: string,
  preferences: SyncedUserPreferences,
): Promise<void> {
  try {
    const clean = sanitizePreferences(preferences)
    await setDoc(userPreferencesRef(uid), {
      ...clean,
      updatedAt: serverTimestamp(),
    })
  } catch (error) {
    throw mapFirestoreError(error)
  }
}

/**
 * Field-level partial update preserving concurrent edits on unrelated fields
 * across devices while satisfying full 12-field Firestore Security Rules
 * validation on the merged post-update document (Spec 007 FR-11 / FR-12 / EC-4).
 */
export async function updateUserPreferences(
  uid: string,
  patch: Partial<SyncedUserPreferences>,
): Promise<void> {
  try {
    const sanitizedFull = sanitizePreferences(patch)
    const sanitizedPatch: Partial<SyncedUserPreferences> = {}
    for (const key of Object.keys(patch) as SyncedPreferenceKey[]) {
      if (
        SYNCED_PREFERENCE_KEYS.includes(key) &&
        patch[key] !== undefined
      ) {
        ;(sanitizedPatch as Record<SyncedPreferenceKey, unknown>)[key] =
          sanitizedFull[key]
      }
    }
    await updateDoc(userPreferencesRef(uid), {
      ...sanitizedPatch,
      updatedAt: serverTimestamp(),
    })
  } catch (error) {
    throw mapFirestoreError(error)
  }
}

/**
 * Subscribes to real-time updates on `userPreferences/{uid}`.
 * Normalizes Firestore listener errors into `ApiError`.
 */
export function subscribeUserPreferences(
  uid: string,
  onData: (snapshot: RemotePreferencesSnapshot) => void,
  onError: (error: ApiError) => void,
): () => void {
  return onSnapshot(
    userPreferencesRef(uid),
    (snapshot) => {
      const exists = snapshot.exists()
      const rawData = exists ? snapshot.data() : null
      const sanitized = exists ? sanitizePreferences(rawData) : null
      onData({
        exists,
        data: sanitized,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
        needsSchemaBackfill:
          exists && sanitized !== null
            ? !isCanonicalRemoteDoc(rawData, sanitized)
            : false,
      })
    },
    (error) => {
      onError(mapFirestoreError(error))
    },
  )
}
