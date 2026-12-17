import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_PREFERENCES } from '@/shared/constants/preferences'

const {
  docMock,
  getDocMock,
  setDocMock,
  updateDocMock,
  onSnapshotMock,
  serverTimestampMock,
} = vi.hoisted(() => ({
  docMock: vi.fn((_db: unknown, col: string, id: string) => ({ col, id })),
  getDocMock: vi.fn(),
  setDocMock: vi.fn(),
  updateDocMock: vi.fn(),
  onSnapshotMock: vi.fn(),
  serverTimestampMock: vi.fn(() => '__SERVER_TS__'),
}))

vi.mock('firebase/firestore', () => ({
  doc: docMock,
  getDoc: getDocMock,
  setDoc: setDocMock,
  updateDoc: updateDocMock,
  onSnapshot: onSnapshotMock,
  serverTimestamp: serverTimestampMock,
}))

vi.mock('@/shared/apis/firebase/firestore', () => ({
  db: { __fakeDb: true },
}))

import {
  getUserPreferences,
  setUserPreferences,
  subscribeUserPreferences,
  updateUserPreferences,
} from '@/features/settings/apis/services/preferences.service'

describe('preferences.service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('getUserPreferences returns null when doc does not exist and sanitizes existing data', async () => {
    getDocMock.mockResolvedValueOnce({ exists: () => false })
    await expect(getUserPreferences('u1')).resolves.toBeNull()

    getDocMock.mockResolvedValueOnce({
      exists: () => true,
      data: () => ({
        theme: 'dark',
        accentColor: 'invalid-color',
        readerFontScale: 'lg',
        leftHandedChords: true,
        detailChordsPanelMode: 'closed',
        editorLeftPanelMode: 'open',
        editorRightPanelMode: 'auto',
      }),
    })

    await expect(getUserPreferences('u1')).resolves.toEqual({
      ...DEFAULT_PREFERENCES,
      theme: 'dark',
      accentColor: 'violet',
      readerFontScale: 'lg',
      leftHandedChords: true,
      detailChordsPanelMode: 'closed',
      editorLeftPanelMode: 'open',
      editorRightPanelMode: 'auto',
    })
  })

  it('normalizes Firestore errors to ApiError on get, set, and update', async () => {
    getDocMock.mockRejectedValueOnce({ code: 'firestore/unavailable' })
    await expect(getUserPreferences('u1')).rejects.toMatchObject({
      status: 503,
      code: 'unavailable',
    })

    setDocMock.mockRejectedValueOnce({ code: 'firestore/permission-denied' })
    await expect(
      setUserPreferences('u1', DEFAULT_PREFERENCES),
    ).rejects.toMatchObject({ status: 403, code: 'permission-denied' })

    updateDocMock.mockRejectedValueOnce({ code: 'firestore/not-found' })
    await expect(
      updateUserPreferences('u1', { theme: 'dark' }),
    ).rejects.toMatchObject({ status: 404, code: 'not-found' })
  })

  it('writes sanitized full payload with serverTimestamp on setUserPreferences and partial patch on updateUserPreferences', async () => {
    setDocMock.mockResolvedValueOnce(undefined)
    await setUserPreferences('u1', {
      ...DEFAULT_PREFERENCES,
      theme: 'dark',
      accentColor: 'coral',
    })

    expect(setDocMock).toHaveBeenCalledWith(
      { col: 'userPreferences', id: 'u1' },
      {
        ...DEFAULT_PREFERENCES,
        theme: 'dark',
        accentColor: 'coral',
        updatedAt: '__SERVER_TS__',
      },
    )

    updateDocMock.mockResolvedValueOnce(undefined)
    await updateUserPreferences('u1', { leftHandedChords: true })

    expect(updateDocMock).toHaveBeenCalledWith(
      { col: 'userPreferences', id: 'u1' },
      {
        leftHandedChords: true,
        updatedAt: '__SERVER_TS__',
      },
    )
  })

  it('subscribes via onSnapshot, maps snapshots cleanly, and normalizes listener errors', () => {
    const unsub = vi.fn()
    onSnapshotMock.mockReturnValueOnce(unsub)

    const onData = vi.fn()
    const onError = vi.fn()
    const cleanup = subscribeUserPreferences('u1', onData, onError)

    const [, nextCb, errCb] = onSnapshotMock.mock.calls[0] as [
      unknown,
      (snap: {
        exists: () => boolean
        data: () => Record<string, unknown>
        metadata: { hasPendingWrites: boolean }
      }) => void,
      (err: unknown) => void,
    ]

    nextCb({
      exists: () => true,
      data: () => ({
        ...DEFAULT_PREFERENCES,
        theme: 'light',
        updatedAt: { toMillis: () => 1700000000000 },
      }),
      metadata: { hasPendingWrites: false },
    })
    expect(onData).toHaveBeenCalledWith({
      exists: true,
      data: { ...DEFAULT_PREFERENCES, theme: 'light' },
      hasPendingWrites: false,
      needsSchemaBackfill: false,
    })

    // Remote doc with non-Timestamp updatedAt (string, number, or plain object) sets needsSchemaBackfill: true
    for (const invalidUpdatedAt of ['2026-01-01T00:00:00Z', 1700000000000, {}]) {
      nextCb({
        exists: () => true,
        data: () => ({
          ...DEFAULT_PREFERENCES,
          theme: 'light',
          updatedAt: invalidUpdatedAt,
        }),
        metadata: { hasPendingWrites: false },
      })
      expect(onData).toHaveBeenLastCalledWith({
        exists: true,
        data: { ...DEFAULT_PREFERENCES, theme: 'light' },
        hasPendingWrites: false,
        needsSchemaBackfill: true,
      })
    }

    // Remote doc missing updatedAt or containing extra/corrupt keys sets needsSchemaBackfill: true
    nextCb({
      exists: () => true,
      data: () => ({
        ...DEFAULT_PREFERENCES,
        theme: 'light',
        updatedAt: { toMillis: () => 1700000000000 },
        legacyExtraKey: true,
      }),
      metadata: { hasPendingWrites: false },
    })
    expect(onData).toHaveBeenLastCalledWith({
      exists: true,
      data: { ...DEFAULT_PREFERENCES, theme: 'light' },
      hasPendingWrites: false,
      needsSchemaBackfill: true,
    })

    // Legacy 8-field Firestore document (missing playback fields) sets needsSchemaBackfill: true
    nextCb({
      exists: () => true,
      data: () => ({
        theme: 'dark',
        accentColor: 'indigo',
        readerFontScale: 'lg',
        leftHandedChords: false,
        detailChordsPanelMode: 'auto',
        editorLeftPanelMode: 'auto',
        editorRightPanelMode: 'auto',
      }),
      metadata: { hasPendingWrites: false },
    })
    expect(onData).toHaveBeenLastCalledWith({
      exists: true,
      data: {
        ...DEFAULT_PREFERENCES,
        theme: 'dark',
        accentColor: 'indigo',
        readerFontScale: 'lg',
      },
      hasPendingWrites: false,
      needsSchemaBackfill: true,
    })

    // Legacy 11-field Firestore document (missing playbackShowChordDiagrams) also sets needsSchemaBackfill: true
    nextCb({
      exists: () => true,
      data: () => ({
        theme: 'dark',
        accentColor: 'indigo',
        readerFontScale: 'lg',
        leftHandedChords: false,
        detailChordsPanelMode: 'auto',
        editorLeftPanelMode: 'auto',
        editorRightPanelMode: 'auto',
        playbackShowChords: false,
        playbackScrollSpeed: 5,
        playbackHighlightEnabled: true,
      }),
      metadata: { hasPendingWrites: false },
    })
    expect(onData).toHaveBeenLastCalledWith({
      exists: true,
      data: {
        ...DEFAULT_PREFERENCES,
        theme: 'dark',
        accentColor: 'indigo',
        readerFontScale: 'lg',
        playbackShowChords: false,
        playbackShowChordDiagrams: false,
        playbackScrollSpeed: 5,
        playbackHighlightEnabled: true,
      },
      hasPendingWrites: false,
      needsSchemaBackfill: true,
    })

    nextCb({
      exists: () => false,
      data: () => ({}),
      metadata: { hasPendingWrites: true },
    })
    expect(onData).toHaveBeenLastCalledWith({
      exists: false,
      data: null,
      hasPendingWrites: true,
      needsSchemaBackfill: false,
    })

    errCb({ code: 'firestore/unavailable' })
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ status: 503, code: 'unavailable' }),
    )

    cleanup()
    expect(unsub).toHaveBeenCalledTimes(1)
  })
})
