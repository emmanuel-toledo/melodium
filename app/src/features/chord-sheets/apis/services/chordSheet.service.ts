import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
  type DocumentSnapshot,
  type QueryDocumentSnapshot,
} from 'firebase/firestore'
import { db } from '@/shared/apis/firebase/firestore'
import { mapFirestoreError } from '@/shared/apis/firebase/firestoreErrors'
import type { ApiError } from '@/shared/interfaces/apiError.interface'
import type {
  ChordSheet,
  CreateChordSheetInput,
  UpdateChordSheetInput,
} from '../../interfaces/chordSheet.interface'
import type { InstrumentId, MusicalKey } from '../../types/chordSheet.type'
import {
  CHORD_SHEET_LIMITS,
  COMPOSITION_TYPE_CHORD_SHEET,
  DEFAULT_INSTRUMENT,
  INSTRUMENT_IDS,
  MUSICAL_KEYS,
} from '../../utils/chordSheetConstants'

const COMPOSITIONS_COLLECTION = 'compositions'

function toDate(value: unknown): Date {
  if (value instanceof Timestamp) return value.toDate()
  if (value instanceof Date) return value
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: unknown }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate()
  }
  return new Date()
}

function sanitizeInstrument(value: unknown): InstrumentId {
  if (
    typeof value === 'string' &&
    INSTRUMENT_IDS.includes(value as InstrumentId)
  ) {
    return value as InstrumentId
  }
  return DEFAULT_INSTRUMENT
}

function sanitizeKey(value: unknown): MusicalKey | null {
  if (typeof value === 'string' && MUSICAL_KEYS.includes(value as MusicalKey)) {
    return value as MusicalKey
  }
  return null
}

function sanitizeCapo(instrument: InstrumentId, value: unknown): number {
  if (instrument === 'piano') return 0
  if (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= CHORD_SHEET_LIMITS.capoMin &&
    value <= CHORD_SHEET_LIMITS.capoMax
  ) {
    return value
  }
  return 0
}

function sanitizeTempo(value: unknown): number | null {
  if (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= CHORD_SHEET_LIMITS.tempoMin &&
    value <= CHORD_SHEET_LIMITS.tempoMax
  ) {
    return value
  }
  return null
}

function mapSnapshotToChordSheet(
  snap: QueryDocumentSnapshot<DocumentData> | DocumentSnapshot<DocumentData>,
): ChordSheet {
  const data = snap.data({ serverTimestamps: 'estimate' }) ?? {}
  const instrument = sanitizeInstrument(data.instrument)
  return {
    id: snap.id,
    type: COMPOSITION_TYPE_CHORD_SHEET,
    authorId: String(data.authorId ?? ''),
    name: String(data.name ?? ''),
    instrument,
    key: sanitizeKey(data.key),
    tempo: sanitizeTempo(data.tempo),
    capo: sanitizeCapo(instrument, data.capo),
    content: String(data.content ?? ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  }
}

function createNotFoundError(): ApiError {
  return {
    status: 404,
    code: 'not-found',
    message: 'No encontramos el recurso solicitado.',
  }
}

export async function listChordSheetsByAuthor(
  authorId: string,
): Promise<ChordSheet[]> {
  try {
    const q = query(
      collection(db, COMPOSITIONS_COLLECTION),
      where('authorId', '==', authorId),
      where('type', '==', COMPOSITION_TYPE_CHORD_SHEET),
    )
    const snapshot = await getDocs(q)
    return snapshot.docs.map(mapSnapshotToChordSheet)
  } catch (error) {
    throw mapFirestoreError(error)
  }
}

export async function getChordSheetById(
  authorId: string,
  chordSheetId: string,
): Promise<ChordSheet> {
  try {
    const snap = await getDoc(doc(db, COMPOSITIONS_COLLECTION, chordSheetId))
    if (!snap.exists()) {
      throw createNotFoundError()
    }
    const data = snap.data({ serverTimestamps: 'estimate' })
    if (
      data.type !== COMPOSITION_TYPE_CHORD_SHEET ||
      data.authorId !== authorId
    ) {
      throw createNotFoundError()
    }
    return mapSnapshotToChordSheet(snap)
  } catch (error) {
    throw mapFirestoreError(error)
  }
}

export async function createChordSheet(
  authorId: string,
  input: CreateChordSheetInput,
): Promise<{ id: string }> {
  try {
    const docRef = await addDoc(collection(db, COMPOSITIONS_COLLECTION), {
      type: COMPOSITION_TYPE_CHORD_SHEET,
      authorId,
      name: input.name,
      instrument: input.instrument,
      key: input.key,
      tempo: input.tempo,
      capo: input.capo,
      content: input.content,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
    return { id: docRef.id }
  } catch (error) {
    throw mapFirestoreError(error)
  }
}

export async function updateChordSheet(
  chordSheetId: string,
  input: UpdateChordSheetInput,
): Promise<void> {
  try {
    await updateDoc(doc(db, COMPOSITIONS_COLLECTION, chordSheetId), {
      name: input.name,
      instrument: input.instrument,
      key: input.key,
      tempo: input.tempo,
      capo: input.capo,
      content: input.content,
      updatedAt: serverTimestamp(),
    })
  } catch (error) {
    throw mapFirestoreError(error)
  }
}

export async function deleteChordSheet(chordSheetId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, COMPOSITIONS_COLLECTION, chordSheetId))
  } catch (error) {
    throw mapFirestoreError(error)
  }
}
