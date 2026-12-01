import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore'
import { afterAll, afterEach, beforeAll, describe, it } from 'vitest'

const RULES_PATH = resolve(process.cwd(), '../firestore.rules')

function validPayload(authorId: string, overrides: Record<string, unknown> = {}) {
  return {
    type: 'chord-sheet',
    authorId,
    name: 'Lamento Boliviano',
    instrument: 'guitar',
    key: 'Em',
    tempo: 120,
    capo: 2,
    content: '   Em   Bm\nMe quieren agitar',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  }
}

describe('firestore.rules (Spec 003 FR-4 / AC-11 Red-Team Audit)', () => {
  let testEnv: RulesTestEnvironment

  beforeAll(async () => {
    const rules = readFileSync(RULES_PATH, 'utf8')
    testEnv = await initializeTestEnvironment({
      projectId: 'melodium-rules-test',
      firestore: {
        rules,
        host: '127.0.0.1',
        port: 8080,
      },
    })
  })

  afterEach(async () => {
    await testEnv.clearFirestore()
  })

  afterAll(async () => {
    await testEnv.cleanup()
  })

  it('denies all unauthenticated reads and writes on compositions and arbitrary paths', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore()

    await assertFails(
      setDoc(doc(anonDb, 'compositions/cs1'), validPayload('alice')),
    )
    await assertFails(getDoc(doc(anonDb, 'compositions/cs1')))
    await assertFails(getDocs(collection(anonDb, 'compositions')))
    await assertFails(setDoc(doc(anonDb, 'otherCollection/x'), { foo: 'bar' }))
  })

  it('allows author full CRUD with valid payload and optional null fields', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore()
    const ref = doc(aliceDb, 'compositions/cs1')

    await assertSucceeds(
      setDoc(ref, validPayload('alice', { key: null, tempo: null, capo: 0 })),
    )
    await assertSucceeds(getDoc(ref))
    await assertSucceeds(
      getDocs(
        query(
          collection(aliceDb, 'compositions'),
          where('authorId', '==', 'alice'),
          where('type', '==', 'chord-sheet'),
        ),
      ),
    )
    await assertSucceeds(
      updateDoc(ref, {
        name: 'Lamento v2',
        key: 'Am',
        tempo: 98,
        capo: 4,
        content: '  Am  G  C  F',
        updatedAt: serverTimestamp(),
      }),
    )
    await assertSucceeds(deleteDoc(ref))
  })

  it('enforces strict cross-user isolation on get, list, update, delete, and authorId spoofing', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore()
    const bobDb = testEnv.authenticatedContext('bob').firestore()

    await assertSucceeds(
      setDoc(doc(aliceDb, 'compositions/cs1'), validPayload('alice')),
    )

    // Bob cannot read, list, update, or delete Alice's composition
    await assertFails(getDoc(doc(bobDb, 'compositions/cs1')))
    await assertFails(getDocs(collection(bobDb, 'compositions')))
    await assertFails(
      getDocs(
        query(
          collection(bobDb, 'compositions'),
          where('authorId', '==', 'alice'),
        ),
      ),
    )
    await assertFails(
      updateDoc(doc(bobDb, 'compositions/cs1'), {
        name: 'Hacked',
        updatedAt: serverTimestamp(),
      }),
    )
    await assertFails(deleteDoc(doc(bobDb, 'compositions/cs1')))

    // Bob cannot create a document pretending to be Alice
    await assertFails(
      setDoc(doc(bobDb, 'compositions/spoof'), validPayload('alice')),
    )

    // Missing document read fails cleanly (non-enumeration)
    await assertFails(getDoc(doc(bobDb, 'compositions/does-not-exist')))

    // Arbitrary other collections remain denied even when authenticated
    await assertFails(setDoc(doc(aliceDb, 'users/alice'), { role: 'admin' }))
  })

  it('blocks immutable field tampering and updating non-chord-sheet documents', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore()
    const ref = doc(aliceDb, 'compositions/cs1')
    await assertSucceeds(setDoc(ref, validPayload('alice')))

    await assertFails(
      updateDoc(ref, { authorId: 'bob', updatedAt: serverTimestamp() }),
    )
    await assertFails(
      updateDoc(ref, { type: 'tab', updatedAt: serverTimestamp() }),
    )
    await assertFails(
      updateDoc(ref, {
        createdAt: Timestamp.fromDate(new Date(2020, 0, 1)),
        updatedAt: serverTimestamp(),
      }),
    )

    // Seed a future non-chord-sheet document via admin bypass; chord-sheet update rule denies mutating it
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'compositions/tab1'), {
        ...validPayload('alice'),
        type: 'tab',
      })
    })
    await assertFails(
      updateDoc(doc(aliceDb, 'compositions/tab1'), {
        name: 'Renamed tab',
        updatedAt: serverTimestamp(),
      }),
    )
  })

  it('enforces identical schema, type, enum, trim, timestamp, and size bounds on BOTH create and update', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore()
    const existingRef = doc(aliceDb, 'compositions/existing')
    await assertSucceeds(setDoc(existingRef, validPayload('alice')))

    const invalidCases: Array<[string, Record<string, unknown>]> = [
      ['extra unknown field', { isAdmin: true }],
      ['untrimmed name', { name: '  Espacios  ' }],
      ['blank name', { name: '   ' }],
      ['name > 120 chars', { name: 'a'.repeat(121) }],
      ['invalid instrument', { instrument: 'piano' }],
      ['invalid type', { type: 'tab' }],
      ['invalid key', { key: 'H#' }],
      ['tempo < 20', { tempo: 19 }],
      ['tempo > 300', { tempo: 301 }],
      ['tempo float', { tempo: 120.5 }],
      ['capo < 0', { capo: -1 }],
      ['capo > 12', { capo: 13 }],
      ['capo float', { capo: 1.5 }],
      ['blank content', { content: '  \n\t  ' }],
      ['content > 50,000 chars', { content: 'a'.repeat(50_001) }],
      ['forged updatedAt', { updatedAt: Timestamp.fromDate(new Date(2020, 0, 1)) }],
    ]

    for (const [label, patch] of invalidCases) {
      await assertFails(
        setDoc(
          doc(aliceDb, `compositions/create-${label.replace(/\W+/g, '-')}`),
          validPayload('alice', patch),
        ),
      )

      const updatePatch = { updatedAt: serverTimestamp(), ...patch }
      await assertFails(updateDoc(existingRef, updatePatch))
    }

    // Missing required field on create
    const { content: _omitted, ...missingContent } = validPayload('alice')
    await assertFails(setDoc(doc(aliceDb, 'compositions/missing'), missingContent))

    // Forged createdAt on create
    await assertFails(
      setDoc(
        doc(aliceDb, 'compositions/forged-created'),
        validPayload('alice', {
          createdAt: Timestamp.fromDate(new Date(2020, 0, 1)),
        }),
      ),
    )
  })
})
