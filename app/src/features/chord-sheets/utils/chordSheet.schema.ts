import { z } from 'zod'
import type {
  ChordSheet,
  CreateChordSheetInput,
} from '../interfaces/chordSheet.interface'
import type {
  ChordSheetKeySelectValue,
  InstrumentId,
  MusicalKey,
} from '../types/chordSheet.type'
import {
  CHORD_SHEET_COPY,
  CHORD_SHEET_LIMITS,
  DEFAULT_INSTRUMENT,
  INSTRUMENT_IDS,
  MUSICAL_KEYS,
  NO_KEY_VALUE,
} from './chordSheetConstants'

const VALID_KEY_SELECT_VALUES = [NO_KEY_VALUE, ...MUSICAL_KEYS] as const

const VALID_CAPO_VALUES = [
  '0',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  '11',
  '12',
] as const

/**
 * Normalizes Windows/legacy line endings to `\n` WITHOUT stripping leading
 * spaces or indentation so chord-over-lyric alignment stays intact (FR-3, D11).
 */
export function normalizeChordSheetContent(raw: string): string {
  return raw.replace(/\r\n?/g, '\n')
}

export const chordSheetFormSchema = z
  .object({
    name: z
      .string()
      .refine(
        (value) => value.trim().length >= CHORD_SHEET_LIMITS.nameMin,
        CHORD_SHEET_COPY.validation.nameRequired,
      )
      .refine(
        (value) => value.trim().length <= CHORD_SHEET_LIMITS.nameMax,
        CHORD_SHEET_COPY.validation.nameMax,
      )
      .refine(
        (value) => !/[\n\r\t]/.test(value.trim()),
        CHORD_SHEET_COPY.validation.nameSingleLine,
      ),
    instrument: z.enum(INSTRUMENT_IDS as [InstrumentId, ...InstrumentId[]]),
    key: z.enum(VALID_KEY_SELECT_VALUES),
    tempo: z.string().refine((value) => {
      const trimmed = value.trim()
      if (trimmed === '') return true
      if (!/^\d+$/.test(trimmed)) return false
      const parsed = Number.parseInt(trimmed, 10)
      return (
        parsed >= CHORD_SHEET_LIMITS.tempoMin &&
        parsed <= CHORD_SHEET_LIMITS.tempoMax
      )
    }, CHORD_SHEET_COPY.validation.tempoInvalid),
    capo: z.enum(VALID_CAPO_VALUES, {
      error: CHORD_SHEET_COPY.validation.capoInvalid,
    }),
    content: z
      .string()
      .refine(
        (value) =>
          normalizeChordSheetContent(value).trim().length >=
          CHORD_SHEET_LIMITS.contentMin,
        CHORD_SHEET_COPY.validation.contentRequired,
      )
      .refine(
        (value) =>
          normalizeChordSheetContent(value).length <=
          CHORD_SHEET_LIMITS.contentMax,
        CHORD_SHEET_COPY.validation.contentMax,
      ),
  })
  .superRefine((data, ctx) => {
    if (data.instrument === 'piano' && data.capo !== '0') {
      ctx.addIssue({
        code: 'custom',
        path: ['capo'],
        message: CHORD_SHEET_COPY.validation.capoInvalid,
      })
    }
  })

export const DEFAULT_CHORD_SHEET_FORM_VALUES = {
  name: '',
  instrument: DEFAULT_INSTRUMENT as InstrumentId,
  key: NO_KEY_VALUE as ChordSheetKeySelectValue,
  tempo: '',
  capo: '0' as (typeof VALID_CAPO_VALUES)[number],
  content: '',
}

export function toChordSheetInput(
  values: z.infer<typeof chordSheetFormSchema>,
): CreateChordSheetInput {
  const trimmedTempo = values.tempo.trim()
  return {
    name: values.name.trim(),
    instrument: values.instrument,
    key: values.key === NO_KEY_VALUE ? null : (values.key as MusicalKey),
    tempo: trimmedTempo === '' ? null : Number.parseInt(trimmedTempo, 10),
    capo: values.instrument === 'piano' ? 0 : Number.parseInt(values.capo, 10),
    content: normalizeChordSheetContent(values.content),
  }
}

export function toChordSheetFormValues(
  sheet: ChordSheet,
): z.infer<typeof chordSheetFormSchema> {
  const instrument: InstrumentId = INSTRUMENT_IDS.includes(sheet.instrument)
    ? sheet.instrument
    : DEFAULT_INSTRUMENT
  const capoStr = String(sheet.capo) as (typeof VALID_CAPO_VALUES)[number]
  return {
    name: sheet.name,
    instrument,
    key: sheet.key ?? NO_KEY_VALUE,
    tempo: sheet.tempo === null ? '' : String(sheet.tempo),
    capo:
      instrument === 'piano'
        ? '0'
        : VALID_CAPO_VALUES.includes(capoStr)
          ? capoStr
          : '0',
    content: sheet.content,
  }
}
