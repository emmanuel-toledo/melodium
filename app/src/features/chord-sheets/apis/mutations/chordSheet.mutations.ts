import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ApiError } from '@/shared/interfaces/apiError.interface'
import type {
  CreateChordSheetInput,
  UpdateChordSheetInput,
} from '../../interfaces/chordSheet.interface'
import { chordSheetKeys } from '../queries/chordSheet.queries'
import {
  createChordSheet,
  deleteChordSheet,
  updateChordSheet,
} from '../services/chordSheet.service'

export function useCreateChordSheet(authorId: string) {
  const queryClient = useQueryClient()

  return useMutation<{ id: string }, ApiError, CreateChordSheetInput>({
    mutationFn: (input) => createChordSheet(authorId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: chordSheetKeys.lists(authorId),
      })
    },
  })
}

interface UpdateChordSheetVariables {
  chordSheetId: string
  input: UpdateChordSheetInput
}

export function useUpdateChordSheet(authorId: string) {
  const queryClient = useQueryClient()

  return useMutation<void, ApiError, UpdateChordSheetVariables>({
    mutationFn: ({ chordSheetId, input }) =>
      updateChordSheet(chordSheetId, input),
    onSuccess: async (_data, { chordSheetId }) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: chordSheetKeys.lists(authorId),
        }),
        queryClient.invalidateQueries({
          queryKey: chordSheetKeys.detail(authorId, chordSheetId),
        }),
      ])
    },
  })
}

export function useDeleteChordSheet(authorId: string) {
  const queryClient = useQueryClient()

  return useMutation<void, ApiError, string>({
    mutationFn: (chordSheetId) => deleteChordSheet(chordSheetId),
    onSuccess: async (_data, chordSheetId) => {
      queryClient.removeQueries({
        queryKey: chordSheetKeys.detail(authorId, chordSheetId),
      })
      await queryClient.invalidateQueries({
        queryKey: chordSheetKeys.lists(authorId),
      })
    },
  })
}
