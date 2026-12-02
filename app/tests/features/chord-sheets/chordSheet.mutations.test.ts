import { createElement, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { createMock, updateMock, deleteMock } = vi.hoisted(() => ({
  createMock: vi.fn(),
  updateMock: vi.fn(),
  deleteMock: vi.fn(),
}))

vi.mock('@/features/chord-sheets/apis/services/chordSheet.service', () => ({
  createChordSheet: createMock,
  updateChordSheet: updateMock,
  deleteChordSheet: deleteMock,
}))

import {
  useCreateChordSheet,
  useDeleteChordSheet,
  useUpdateChordSheet,
} from '@/features/chord-sheets/apis/mutations/chordSheet.mutations'
import { chordSheetKeys } from '@/features/chord-sheets/apis/queries/chordSheet.queries'

function createClientAndWrapper() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  })
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children)
  return { client, wrapper }
}

describe('chordSheet.mutations', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('invalidates list queries on create', async () => {
    createMock.mockResolvedValueOnce({ id: 'cs-new' })
    const { client, wrapper } = createClientAndWrapper()
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries')

    const { result } = renderHook(() => useCreateChordSheet('u1'), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({
        name: 'Nueva',
        instrument: 'guitar',
        key: null,
        tempo: null,
        capo: 0,
        content: 'Am G',
      })
    })

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: chordSheetKeys.lists('u1'),
    })
  })

  it('invalidates list and detail queries on update', async () => {
    updateMock.mockResolvedValueOnce(undefined)
    const { client, wrapper } = createClientAndWrapper()
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries')

    const { result } = renderHook(() => useUpdateChordSheet('u1'), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({
        chordSheetId: 'cs-1',
        input: {
          name: 'Editada',
          instrument: 'guitar',
          key: 'G',
          tempo: 100,
          capo: 0,
          content: 'G D Em C',
        },
      })
    })

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: chordSheetKeys.lists('u1'),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: chordSheetKeys.detail('u1', 'cs-1'),
    })
  })

  it('removes detail query and invalidates list queries on delete', async () => {
    deleteMock.mockResolvedValueOnce(undefined)
    const { client, wrapper } = createClientAndWrapper()
    const removeSpy = vi.spyOn(client, 'removeQueries')
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries')

    const { result } = renderHook(() => useDeleteChordSheet('u1'), { wrapper })
    await act(async () => {
      await result.current.mutateAsync('cs-1')
    })

    expect(removeSpy).toHaveBeenCalledWith({
      queryKey: chordSheetKeys.detail('u1', 'cs-1'),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: chordSheetKeys.lists('u1'),
    })
  })
})
