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
  type SyncedUserPreferences,
} from '@/shared/constants/preferences'
import type { ApiError } from '@/shared/interfaces/apiError.interface'

const USER_PREFERENCES_COLLECTION = 'userPreferences'

function userPreferencesRef(uid: string): DocumentReference {
  return doc(db, USER_PREFERENCES_COLLECTION, uid)
}

export interface RemotePreferencesSnapshot {
  exists: boolean
  data: SyncedUserPreferences | null
  hasPendingWrites: boolean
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
 * Writes the full 8-field preference payload (used for initial seed & Reset,
 * Spec 007 FR-11 / FR-12).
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
 * across devices while satisfying full 8-field Firestore Security Rules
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
      onData({
        exists: snapshot.exists(),
        data: snapshot.exists() ? sanitizePreferences(snapshot.data()) : null,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      })
    },
    (error) => {
      onError(mapFirestoreError(error))
    },
  )
}
