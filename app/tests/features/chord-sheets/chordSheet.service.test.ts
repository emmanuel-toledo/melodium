import { beforeEach, describe, expect, it, vi } from 'vitest'

const {
  addDocMock,
  collectionMock,
  deleteDocMock,
  docMock,
  getDocMock,
  getDocsMock,
  queryMock,
  serverTimestampMock,
  updateDocMock,
  whereMock,
} = vi.hoisted(() => ({
  addDocMock: vi.fn(),
  collectionMock: vi.fn(),
  deleteDocMock: vi.fn(),
  docMock: vi.fn(),
  getDocMock: vi.fn(),
  getDocsMock: vi.fn(),
  queryMock: vi.fn(),
  serverTimestampMock: vi.fn(() => 'SERVER_TS'),
  updateDocMock: vi.fn(),
  whereMock: vi.fn(),
}))

vi.mock('firebase/firestore', () => ({
  addDoc: addDocMock,
  collection: collectionMock,
  deleteDoc: deleteDocMock,
  doc: docMock,
  getDoc: getDocMock,
  getDocs: getDocsMock,
  query: queryMock,
  serverTimestamp: serverTimestampMock,
  Timestamp: class MockTimestamp {
    private readonly date: Date
    constructor(date: Date) {
      this.date = date
    }
    toDate() {
      return this.date
    }
  },
  updateDoc: updateDocMock,
  where: whereMock,
}))

vi.mock('@/shared/apis/firebase/firestore', () => ({
  db: { __mockDb: true },
}))

import { Timestamp } from 'firebase/firestore'
import {
  createChordSheet,
  deleteChordSheet,
  getChordSheetById,
  listChordSheetsByAuthor,
  updateChordSheet,
} from '@/features/chord-sheets/apis/services/chordSheet.service'

describe('chordSheet.service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    collectionMock.mockReturnValue('compositions-col')
    docMock.mockReturnValue('doc-ref')
    queryMock.mockReturnValue('query-ref')
    whereMock.mockImplementation((field: string, op: string, value: unknown) => [
      field,
      op,
      value,
    ])
  })

  it('lists chord sheets scoped strictly by authorId and type="chord-sheet" using serverTimestamps: "estimate"', async () => {
    const created = new Date(2026, 10, 10, 12, 0)
    const updated = new Date(2026, 10, 11, 12, 0)
    const dataMock = vi.fn().mockReturnValue({
      type: 'chord-sheet',
      authorId: 'user-1',
      name: 'Canción',
      instrument: 'guitar',
      key: 'Am',
      tempo: 110,
      capo: 2,
      content: '  Am  G',
      createdAt: new (Timestamp as unknown as new (d: Date) => Timestamp)(
        created,
      ),
      updatedAt: { toDate: () => updated },
    })
    getDocsMock.mockResolvedValue({
      docs: [{ id: 'cs-1', data: dataMock }],
    })

    const result = await listChordSheetsByAuthor('user-1')

    expect(whereMock).toHaveBeenCalledWith('authorId', '==', 'user-1')
    expect(whereMock).toHaveBeenCalledWith('type', '==', 'chord-sheet')
    expect(dataMock).toHaveBeenCalledWith({ serverTimestamps: 'estimate' })
    expect(result).toEqual([
      {
        id: 'cs-1',
        type: 'chord-sheet',
        authorId: 'user-1',
        name: 'Canción',
        instrument: 'guitar',
        key: 'Am',
        tempo: 110,
        capo: 2,
        content: '  Am  G',
        createdAt: created,
        updatedAt: updated,
      },
    ])
  })

  it('handles pending null timestamps and optional fields safely without throwing', async () => {
    const plainDate = new Date(2026, 10, 1)
    getDocsMock.mockResolvedValue({
      docs: [
        {
          id: 'cs-pending',
          data: () => ({
            type: 'chord-sheet',
            authorId: 'user-1',
            name: 'Reciente',
            instrument: 'guitar',
            key: null,
            tempo: null,
            capo: 0,
            content: 'C G',
            createdAt: null,
            updatedAt: plainDate,
          }),
        },
      ],
    })

    const [sheet] = await listChordSheetsByAuthor('user-1')
    expect(sheet.createdAt).toBeInstanceOf(Date)
    expect(sheet.updatedAt).toBe(plainDate)
    expect(sheet.key).toBeNull()
    expect(sheet.tempo).toBeNull()
  })

  it('fetches single chord sheet verifying existence, type === "chord-sheet", and authorId', async () => {
    getDocMock.mockResolvedValueOnce({
      exists: () => true,
      id: 'cs-1',
      data: () => ({
        type: 'chord-sheet',
        authorId: 'user-1',
        name: 'Válida',
        instrument: 'guitar',
        key: 'G',
        tempo: 90,
        capo: 0,
        content: 'G D Em C',
        createdAt: new Date(2026, 10, 1),
        updatedAt: new Date(2026, 10, 1),
      }),
    })

    const sheet = await getChordSheetById('user-1', 'cs-1')
    expect(sheet.id).toBe('cs-1')

    // Missing document → normalized 404
    getDocMock.mockResolvedValueOnce({ exists: () => false })
    await expect(getChordSheetById('user-1', 'missing')).rejects.toMatchObject({
      status: 404,
      code: 'not-found',
    })

    // Wrong composition type (e.g. future tab) → normalized 404
    getDocMock.mockResolvedValueOnce({
      exists: () => true,
      id: 'tab-1',
      data: () => ({ type: 'tab', authorId: 'user-1' }),
    })
    await expect(getChordSheetById('user-1', 'tab-1')).rejects.toMatchObject({
      status: 404,
      code: 'not-found',
    })

    // Wrong author → normalized 404
    getDocMock.mockResolvedValueOnce({
      exists: () => true,
      id: 'other-1',
      data: () => ({ type: 'chord-sheet', authorId: 'user-2' }),
    })
    await expect(getChordSheetById('user-1', 'other-1')).rejects.toMatchObject({
      status: 404,
      code: 'not-found',
    })
  })

  it('creates, updates, and deletes chord sheets with serverTimestamp() and maps Firestore errors', async () => {
    addDocMock.mockResolvedValueOnce({ id: 'new-123' })
    const created = await createChordSheet('user-1', {
      name: 'Nueva',
      instrument: 'guitar',
      key: 'Am',
      tempo: 120,
      capo: 1,
      content: 'Am G C F',
    })
    expect(created).toEqual({ id: 'new-123' })
    expect(addDocMock).toHaveBeenCalledWith('compositions-col', {
      type: 'chord-sheet',
      authorId: 'user-1',
      name: 'Nueva',
      instrument: 'guitar',
      key: 'Am',
      tempo: 120,
      capo: 1,
      content: 'Am G C F',
      createdAt: 'SERVER_TS',
      updatedAt: 'SERVER_TS',
    })

    updateDocMock.mockResolvedValueOnce(undefined)
    await updateChordSheet('new-123', {
      name: 'Editada',
      instrument: 'guitar',
      key: null,
      tempo: null,
      capo: 0,
      content: 'C G',
    })
    expect(updateDocMock).toHaveBeenCalledWith('doc-ref', {
      name: 'Editada',
      instrument: 'guitar',
      key: null,
      tempo: null,
      capo: 0,
      content: 'C G',
      updatedAt: 'SERVER_TS',
    })

    deleteDocMock.mockResolvedValueOnce(undefined)
    await deleteChordSheet('new-123')
    expect(deleteDocMock).toHaveBeenCalledWith('doc-ref')

    // Error normalization across operations
    getDocsMock.mockRejectedValueOnce({ code: 'unavailable' })
    await expect(listChordSheetsByAuthor('user-1')).rejects.toMatchObject({
      status: 503,
      code: 'unavailable',
    })

    addDocMock.mockRejectedValueOnce({ code: 'permission-denied' })
    await expect(
      createChordSheet('user-1', {
        name: 'X',
        instrument: 'guitar',
        key: null,
        tempo: null,
        capo: 0,
        content: 'Am',
      }),
    ).rejects.toMatchObject({ status: 403, code: 'permission-denied' })

    updateDocMock.mockRejectedValueOnce({ code: 'not-found' })
    await expect(
      updateChordSheet('gone', {
        name: 'X',
        instrument: 'guitar',
        key: null,
        tempo: null,
        capo: 0,
        content: 'Am',
      }),
    ).rejects.toMatchObject({ status: 404, code: 'not-found' })

    deleteDocMock.mockRejectedValueOnce({ code: 'permission-denied' })
    await expect(deleteChordSheet('other')).rejects.toMatchObject({
      status: 403,
      code: 'permission-denied',
    })
  })

  it('hydrates piano sheets cleanly, sanitizes unknown instruments to "guitar", coerces piano capo to 0, and sanitizes corrupt key/capo/tempo values', async () => {
    const ts = new Date(2026, 10, 5)
    getDocsMock.mockResolvedValueOnce({
      docs: [
        {
          id: 'cs-piano',
          data: () => ({
            type: 'chord-sheet',
            authorId: 'user-1',
            name: 'Piano limpio',
            instrument: 'piano',
            key: 'C',
            tempo: 88,
            capo: 0,
            content: '[C] [G]',
            createdAt: ts,
            updatedAt: ts,
          }),
        },
        {
          id: 'cs-piano-corrupt',
          data: () => ({
            type: 'chord-sheet',
            authorId: 'user-1',
            name: 'Piano corrupto',
            instrument: 'piano',
            key: 'H#m',
            tempo: 19,
            capo: 3,
            content: '[Am]',
            createdAt: ts,
            updatedAt: ts,
          }),
        },
        {
          id: 'cs-unknown',
          data: () => ({
            type: 'chord-sheet',
            authorId: 'user-1',
            name: 'Ukulele legacy',
            instrument: 'ukulele',
            key: null,
            tempo: 301,
            capo: 99,
            content: '[C]',
            createdAt: ts,
            updatedAt: ts,
          }),
        },
        {
          id: 'cs-float-corrupt',
          data: () => ({
            type: 'chord-sheet',
            authorId: 'user-1',
            name: 'Float corrupt',
            instrument: 'guitar',
            key: 'Am',
            tempo: 120.5,
            capo: 2.5,
            content: '[Am]',
            createdAt: ts,
            updatedAt: ts,
          }),
        },
        {
          id: 'cs-neg-capo',
          data: () => ({
            type: 'chord-sheet',
            authorId: 'user-1',
            name: 'Negative capo',
            instrument: 'guitar',
            key: 'G',
            tempo: 120,
            capo: -1,
            content: '[G]',
            createdAt: ts,
            updatedAt: ts,
          }),
        },
      ],
    })

    const sheets = await listChordSheetsByAuthor('user-1')
    expect(
      sheets.map((s) => ({
        id: s.id,
        instrument: s.instrument,
        key: s.key,
        tempo: s.tempo,
        capo: s.capo,
      })),
    ).toEqual([
      { id: 'cs-piano', instrument: 'piano', key: 'C', tempo: 88, capo: 0 },
      { id: 'cs-piano-corrupt', instrument: 'piano', key: null, tempo: null, capo: 0 },
      { id: 'cs-unknown', instrument: 'guitar', key: null, tempo: null, capo: 0 },
      { id: 'cs-float-corrupt', instrument: 'guitar', key: 'Am', tempo: null, capo: 0 },
      { id: 'cs-neg-capo', instrument: 'guitar', key: 'G', tempo: 120, capo: 0 },
    ])
  })
})
