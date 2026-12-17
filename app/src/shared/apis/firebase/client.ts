import { initializeApp, getApp, getApps } from 'firebase/app'
import { getAuth, connectAuthEmulator } from 'firebase/auth'
import { env } from '@/shared/config/env'

/**
 * Firebase Auth & App transport client (react-data: `shared/apis/firebase/`).
 * Firestore lives in `./firestore.ts` so `firebase/firestore` stays out of
 * the initial entry bundle and loads lazily with Firestore-backed routes.
 */
export const firebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(env.firebase)

export const auth = getAuth(firebaseApp)

let authEmulatorConnected = false

// Emulator wiring is gated by env flag, guarded against HMR re-entry, and never runs in production.
if (env.useFirebaseEmulator && !authEmulatorConnected) {
  connectAuthEmulator(auth, env.firebaseEmulatorUrl, { disableWarnings: true })
  authEmulatorConnected = true
}
