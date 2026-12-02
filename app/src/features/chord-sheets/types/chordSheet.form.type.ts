import type { z } from 'zod'
import type { chordSheetFormSchema } from '../utils/chordSheet.schema'

export type ChordSheetFormValues = z.infer<typeof chordSheetFormSchema>
