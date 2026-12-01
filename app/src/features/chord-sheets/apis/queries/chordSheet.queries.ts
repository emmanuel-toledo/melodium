import { useQuery } from '@tanstack/react-query'
import type { ApiError } from '@/shared/interfaces/apiError.interface'
import type { ChordSheet } from '../../interfaces/chordSheet.interface'
import {
  getChordSheetById,
  listChordSheetsByAuthor,
} from '../services/chordSheet.service'

export const chordSheetKeys = {
  all: ['chord-sheets'] as const,
  lists: (authorId: string) =>
    [...chordSheetKeys.all, 'list', authorId] as const,
  details: (authorId: string) =>
    [...chordSheetKeys.all, 'detail', authorId] as const,
  detail: (authorId: string, id: string) =>
    [...chordSheetKeys.details(authorId), id] as const,
}

export function useChordSheets(authorId: string | undefined) {
  return useQuery<ChordSheet[], ApiError>({
    queryKey: chordSheetKeys.lists(authorId ?? ''),
    queryFn: () => listChordSheetsByAuthor(authorId!),
    enabled: Boolean(authorId),
  })
}

export function useChordSheet(
  authorId: string | undefined,
  chordSheetId: string | undefined,
) {
  return useQuery<ChordSheet, ApiError>({
    queryKey: chordSheetKeys.detail(authorId ?? '', chordSheetId ?? ''),
    queryFn: () => getChordSheetById(authorId!, chordSheetId!),
    enabled: Boolean(authorId && chordSheetId),
  })
}
