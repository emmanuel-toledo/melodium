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
  type SyncedUserPreferences,
} from '@/shared/constants/preferences'
import type { ApiError } from '@/shared/interfaces/apiError.interface'

const USER_PREFERENCES_COLLECTION = 'userPreferences'

function userPreferencesRef(uid: string): DocumentReference {
  return doc(db, USER_PREFERENCES_COLLECTION, uid)
}

function hasAllSyncedPreferenceKeys(raw: unknown): boolean {
  if (typeof raw !== 'object' || raw === null) return false
  const record = raw as Record<string, unknown>
  return SYNCED_PREFERENCE_KEYS.every(
    (key) =>
      Object.prototype.hasOwnProperty.call(record, key) &&
      record[key] !== undefined,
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
    await updateDoc(userPreferencesRef(uid), {
      ...patch,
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
      onData({
        exists,
        data: exists ? sanitizePreferences(rawData) : null,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
        needsSchemaBackfill: exists ? !hasAllSyncedPreferenceKeys(rawData) : false,
      })
    },
    (error) => {
      onError(mapFirestoreError(error))
    },
  )
}
