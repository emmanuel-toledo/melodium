import { createElement, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { listChordSheetsByAuthorMock, getChordSheetByIdMock } = vi.hoisted(
  () => ({
    listChordSheetsByAuthorMock: vi.fn(),
    getChordSheetByIdMock: vi.fn(),
  }),
)

vi.mock('@/features/chord-sheets/apis/services/chordSheet.service', () => ({
  listChordSheetsByAuthor: listChordSheetsByAuthorMock,
  getChordSheetById: getChordSheetByIdMock,
}))

import {
  chordSheetKeys,
  useChordSheet,
  useChordSheets,
} from '@/features/chord-sheets/apis/queries/chordSheet.queries'

function createWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children)
}

describe('chordSheet.queries', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('builds user-scoped query keys', () => {
    expect(chordSheetKeys.lists('u1')).toEqual(['chord-sheets', 'list', 'u1'])
    expect(chordSheetKeys.detail('u1', 'cs1')).toEqual([
      'chord-sheets',
      'detail',
      'u1',
      'cs1',
    ])
  })

  it('gates useChordSheets and useChordSheet when authorId or chordSheetId is missing', async () => {
    const wrapper = createWrapper()
    renderHook(() => useChordSheets(undefined), { wrapper })
    renderHook(() => useChordSheet('u1', undefined), { wrapper })

    expect(listChordSheetsByAuthorMock).not.toHaveBeenCalled()
    expect(getChordSheetByIdMock).not.toHaveBeenCalled()
  })

  it('fetches list and single chord sheet when enabled', async () => {
    listChordSheetsByAuthorMock.mockResolvedValueOnce([{ id: 'cs1' }])
    getChordSheetByIdMock.mockResolvedValueOnce({ id: 'cs1', name: 'Demo' })
    const wrapper = createWrapper()

    const listHook = renderHook(() => useChordSheets('u1'), { wrapper })
    await waitFor(() => expect(listHook.result.current.isSuccess).toBe(true))
    expect(listHook.result.current.data).toEqual([{ id: 'cs1' }])

    const detailHook = renderHook(() => useChordSheet('u1', 'cs1'), { wrapper })
    await waitFor(() => expect(detailHook.result.current.isSuccess).toBe(true))
    expect(detailHook.result.current.data).toEqual({ id: 'cs1', name: 'Demo' })
  })
})
