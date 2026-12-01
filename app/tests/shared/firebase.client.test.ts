import { beforeEach, describe, expect, it, vi } from 'vitest'

const getAuthMock = vi.fn(() => ({}))
const connectAuthEmulatorMock = vi.fn()
const getFirestoreMock = vi.fn(() => ({}))
const connectFirestoreEmulatorMock = vi.fn()
const initializeAppMock = vi.fn(() => ({}))
const getAppsMock = vi.fn((): unknown[] => [])
const getAppMock = vi.fn(() => ({}))

vi.mock('firebase/app', () => ({
  initializeApp: initializeAppMock,
  getApp: getAppMock,
  getApps: getAppsMock,
}))

vi.mock('firebase/auth', () => ({
  getAuth: getAuthMock,
  connectAuthEmulator: connectAuthEmulatorMock,
}))

vi.mock('firebase/firestore', () => ({
  getFirestore: getFirestoreMock,
  connectFirestoreEmulator: connectFirestoreEmulatorMock,
}))

describe('shared/apis/firebase/client & firestore', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.resetModules()
  })

  it('inicializa la app y exporta auth y db (singleton) sin conectar emuladores con flag apagado', async () => {
    vi.stubEnv('VITE_USE_FIREBASE_EMULATOR', 'false')
    const client = await import('@/shared/apis/firebase/client')
    const firestore = await import('@/shared/apis/firebase/firestore')

    expect(initializeAppMock).toHaveBeenCalledTimes(1)
    expect(client.auth).toBeDefined()
    expect(firestore.db).toBeDefined()
    expect(connectAuthEmulatorMock).not.toHaveBeenCalled()
    expect(connectFirestoreEmulatorMock).not.toHaveBeenCalled()
  })

  it('reutiliza la app existente si ya hay una inicializada', async () => {
    vi.stubEnv('VITE_USE_FIREBASE_EMULATOR', 'false')
    getAppsMock.mockReturnValue([{}])
    await import('@/shared/apis/firebase/client')

    expect(initializeAppMock).not.toHaveBeenCalled()
    expect(getAppMock).toHaveBeenCalledTimes(1)
  })

  it('conecta los emuladores de Auth y Firestore solo con el flag activo', async () => {
    vi.stubEnv('VITE_USE_FIREBASE_EMULATOR', 'true')
    vi.stubEnv('VITE_FIREBASE_EMULATOR_URL', 'http://localhost:9099')
    vi.stubEnv('VITE_FIREBASE_FIRESTORE_EMULATOR_HOST', '127.0.0.1')
    vi.stubEnv('VITE_FIREBASE_FIRESTORE_EMULATOR_PORT', '8080')
    await import('@/shared/apis/firebase/client')
    await import('@/shared/apis/firebase/firestore')

    expect(connectAuthEmulatorMock).toHaveBeenCalledWith(
      expect.anything(),
      'http://localhost:9099',
      { disableWarnings: true },
    )
    expect(connectFirestoreEmulatorMock).toHaveBeenCalledWith(
      expect.anything(),
      '127.0.0.1',
      8080,
    )
  })
})
