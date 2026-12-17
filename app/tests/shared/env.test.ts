import { describe, expect, it, vi } from 'vitest'

describe('shared/config/env', () => {
  it('exposes Firebase config and emulator flag defaults', async () => {
    vi.stubEnv('VITE_USE_FIREBASE_EMULATOR', 'false')
    vi.resetModules()
    const { env } = await import('@/shared/config/env')

    expect(typeof env.firebase.apiKey).toBe('string')
    expect(env.firebase.apiKey.length).toBeGreaterThan(0)
    expect(typeof env.firebase.projectId).toBe('string')
    expect(env.useFirebaseEmulator).toBe(false)
    expect(env.firebaseEmulatorUrl).toMatch(/^https?:\/\//)
    expect(env.firebaseFirestoreEmulatorHost).toBe('127.0.0.1')
    expect(env.firebaseFirestoreEmulatorPort).toBe(8080)
  })

  it('enables emulator with VITE_USE_FIREBASE_EMULATOR=true', async () => {
    vi.stubEnv('VITE_USE_FIREBASE_EMULATOR', 'true')
    vi.resetModules()
    const { env } = await import('@/shared/config/env')
    expect(env.useFirebaseEmulator).toBe(true)
  })

  it('allows overriding emulator URL, host, and port and falls back on blank strings', async () => {
    vi.stubEnv('VITE_FIREBASE_EMULATOR_URL', 'http://host.docker.internal:9099')
    vi.stubEnv('VITE_FIREBASE_FIRESTORE_EMULATOR_HOST', 'firestore.local')
    vi.stubEnv('VITE_FIREBASE_FIRESTORE_EMULATOR_PORT', '9080')
    vi.resetModules()
    const { env } = await import('@/shared/config/env')
    expect(env.firebaseEmulatorUrl).toBe('http://host.docker.internal:9099')
    expect(env.firebaseFirestoreEmulatorHost).toBe('firestore.local')
    expect(env.firebaseFirestoreEmulatorPort).toBe(9080)

    vi.stubEnv('VITE_FIREBASE_EMULATOR_URL', '   ')
    vi.stubEnv('VITE_FIREBASE_FIRESTORE_EMULATOR_HOST', '')
    vi.stubEnv('VITE_FIREBASE_FIRESTORE_EMULATOR_PORT', '')
    vi.resetModules()
    const { env: fallbackEnv } = await import('@/shared/config/env')
    expect(fallbackEnv.firebaseEmulatorUrl).toBe('http://localhost:9099')
    expect(fallbackEnv.firebaseFirestoreEmulatorHost).toBe('127.0.0.1')
    expect(fallbackEnv.firebaseFirestoreEmulatorPort).toBe(8080)
  })

  it('rejects non-digit or out-of-range Firestore emulator ports safely by falling back to 8080', async () => {
    for (const invalidPort of ['8080abc', '0', '65536', '-1']) {
      vi.stubEnv('VITE_FIREBASE_FIRESTORE_EMULATOR_PORT', invalidPort)
      vi.resetModules()
      const { env } = await import('@/shared/config/env')
      expect(env.firebaseFirestoreEmulatorPort, `port=${invalidPort}`).toBe(
        8080,
      )
    }
  })

  it('fails fast when a required variable is missing or whitespace-only', async () => {
    vi.stubEnv('VITE_FIREBASE_API_KEY', '   ')
    vi.resetModules()
    await expect(import('@/shared/config/env')).rejects.toThrow(
      'VITE_FIREBASE_API_KEY',
    )
  })
})
