import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
import { env } from '@/shared/config/env'
import { firebaseApp } from './client'

/**
 * Singleton Firestore transport client (react-data: `shared/apis/firebase/`).
 * Isolated from `client.ts` so `firebase/firestore` is code-split into lazy
 * feature chunks instead of bloating the initial entry bundle.
 */
export const db = getFirestore(firebaseApp)

let firestoreEmulatorConnected = false

if (env.useFirebaseEmulator && !firestoreEmulatorConnected) {
  connectFirestoreEmulator(
    db,
    env.firebaseFirestoreEmulatorHost,
    env.firebaseFirestoreEmulatorPort,
  )
  firestoreEmulatorConnected = true
}
