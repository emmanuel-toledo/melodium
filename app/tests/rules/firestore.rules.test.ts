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
  deleteField,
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

describe('firestore.rules — compositions/{compositionId}', () => {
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

  it('denies all unauthenticated reads, creates, updates, deletes, and subcollection access on compositions', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(
        doc(ctx.firestore(), 'compositions/cs-seeded'),
        validPayload('alice'),
      )
    })

    const anonDb = testEnv.unauthenticatedContext().firestore()
    const aliceDb = testEnv.authenticatedContext('alice').firestore()

    await assertFails(
      setDoc(doc(anonDb, 'compositions/cs1'), validPayload('alice')),
    )
    await assertFails(getDoc(doc(anonDb, 'compositions/cs-seeded')))
    await assertFails(getDocs(collection(anonDb, 'compositions')))
    await assertFails(
      updateDoc(doc(anonDb, 'compositions/cs-seeded'), {
        name: 'Tampered',
        updatedAt: serverTimestamp(),
      }),
    )
    await assertFails(deleteDoc(doc(anonDb, 'compositions/cs-seeded')))
    await assertFails(setDoc(doc(anonDb, 'otherCollection/x'), { foo: 'bar' }))
    // Subcollections under compositions are denied even for the owner
    await assertFails(
      setDoc(doc(aliceDb, 'compositions/cs-seeded/revisions/r1'), {
        content: 'v1',
      }),
    )
  })

  it('denies deleting non-chord-sheet compositions and rejects control characters (newline/tab in name, CR in content) on create & update', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'compositions/other-type'), {
        ...validPayload('alice'),
        type: 'tab',
      })
    })

    const aliceDb = testEnv.authenticatedContext('alice').firestore()
    // Deleting a non-chord-sheet composition is denied even for the owner
    await assertFails(deleteDoc(doc(aliceDb, 'compositions/other-type')))

    // Control chars in name (\n, \r, \t) and raw \r in content (including multi-line content with trailing \r) are rejected on create
    await assertFails(
      setDoc(
        doc(aliceDb, 'compositions/bad-name-nl'),
        validPayload('alice', { name: 'Linea 1\nLinea 2' }),
      ),
    )
    await assertFails(
      setDoc(
        doc(aliceDb, 'compositions/bad-name-cr'),
        validPayload('alice', { name: 'Mi\rcanción' }),
      ),
    )
    await assertFails(
      setDoc(
        doc(aliceDb, 'compositions/bad-name-tab'),
        validPayload('alice', { name: 'Titulo\tcon tab' }),
      ),
    )
    await assertFails(
      setDoc(
        doc(aliceDb, 'compositions/bad-content-cr'),
        validPayload('alice', { content: '[Am]\r\nLetra con CR' }),
      ),
    )
    await assertFails(
      setDoc(
        doc(aliceDb, 'compositions/bad-content-multiline-cr'),
        validPayload('alice', { content: '[Am]\nLinea 2\r' }),
      ),
    )

    // Seed valid sheet and verify update rejects the same invalid control characters
    const validRef = doc(aliceDb, 'compositions/valid-format')
    await assertSucceeds(setDoc(validRef, validPayload('alice')))
    await assertFails(
      updateDoc(validRef, {
        name: 'Editado\nSalto',
        updatedAt: serverTimestamp(),
      }),
    )
    await assertFails(
      updateDoc(validRef, {
        name: 'Editado\rCR',
        updatedAt: serverTimestamp(),
      }),
    )
    await assertFails(
      updateDoc(validRef, {
        content: '[G]\rSolo CR',
        updatedAt: serverTimestamp(),
      }),
    )
    await assertFails(
      updateDoc(validRef, {
        content: '[Am]\nLinea 2\r',
        updatedAt: serverTimestamp(),
      }),
    )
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
      ['invalid instrument', { instrument: 'ukulele' }],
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

  it('allows piano with capo 0, denies piano with capo > 0, and validates instrument/capo transitions on update', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore()
    const pianoRef = doc(aliceDb, 'compositions/piano-1')
    const guitarRef = doc(aliceDb, 'compositions/guitar-1')

    // Create piano with capo 0 succeeds
    await assertSucceeds(
      setDoc(pianoRef, validPayload('alice', { instrument: 'piano', capo: 0 })),
    )

    // Create piano with capo > 0 fails
    await assertFails(
      setDoc(
        doc(aliceDb, 'compositions/piano-bad-capo'),
        validPayload('alice', { instrument: 'piano', capo: 2 }),
      ),
    )

    // Create piano with negative capo fails
    await assertFails(
      setDoc(
        doc(aliceDb, 'compositions/piano-neg-capo'),
        validPayload('alice', { instrument: 'piano', capo: -1 }),
      ),
    )

    // Update piano to capo > 0 fails
    await assertFails(
      updateDoc(pianoRef, {
        capo: 1,
        updatedAt: serverTimestamp(),
      }),
    )

    // Update piano -> guitar with capo 3 succeeds
    await assertSucceeds(
      updateDoc(pianoRef, {
        instrument: 'guitar',
        capo: 3,
        updatedAt: serverTimestamp(),
      }),
    )

    // Seed guitar with capo 5
    await assertSucceeds(
      setDoc(guitarRef, validPayload('alice', { instrument: 'guitar', capo: 5 })),
    )

    // Update guitar (capo 5) -> piano WITHOUT resetting capo to 0 fails!
    await assertFails(
      updateDoc(guitarRef, {
        instrument: 'piano',
        updatedAt: serverTimestamp(),
      }),
    )

    // Update guitar (capo 5) -> piano WITH capo: 0 succeeds!
    await assertSucceeds(
      updateDoc(guitarRef, {
        instrument: 'piano',
        capo: 0,
        updatedAt: serverTimestamp(),
      }),
    )
  })
})

function validPreferencesPayload(overrides: Record<string, unknown> = {}) {
  return {
    theme: 'system',
    accentColor: 'violet',
    readerFontScale: 'md',
    leftHandedChords: false,
    detailChordsPanelMode: 'auto',
    editorLeftPanelMode: 'auto',
    editorRightPanelMode: 'auto',
    playbackShowChords: true,
    playbackShowChordDiagrams: false,
    playbackScrollSpeed: 3,
    playbackHighlightEnabled: true,
    updatedAt: serverTimestamp(),
    ...overrides,
  }
}

describe('firestore.rules — userPreferences/{userId}', () => {
  let testEnv: RulesTestEnvironment

  beforeAll(async () => {
    const rules = readFileSync(RULES_PATH, 'utf8')
    testEnv = await initializeTestEnvironment({
      projectId: 'melodium-rules-prefs-test',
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

  it('denies unauthenticated access to userPreferences', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore()

    await assertFails(getDoc(doc(anonDb, 'userPreferences/alice')))
    await assertFails(getDocs(collection(anonDb, 'userPreferences')))
    await assertFails(
      setDoc(doc(anonDb, 'userPreferences/alice'), validPreferencesPayload()),
    )
  })

  it('allows owner get on non-existent doc, full create, full setDoc update, and partial updateDoc while denying list and delete', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore()
    const aliceRef = doc(aliceDb, 'userPreferences/alice')

    // First-time get returns cleanly instead of permission-denied
    await assertSucceeds(getDoc(aliceRef))

    // List collection is always denied (prevents UID enumeration)
    await assertFails(getDocs(collection(aliceDb, 'userPreferences')))

    // Valid 12-field create
    await assertSucceeds(setDoc(aliceRef, validPreferencesPayload()))
    await assertSucceeds(getDoc(aliceRef))

    // Valid partial updateDoc including playbackShowChordDiagrams & integer/half-step scroll speeds
    await assertSucceeds(
      updateDoc(aliceRef, {
        accentColor: 'amber',
        leftHandedChords: true,
        detailChordsPanelMode: 'closed',
        playbackShowChords: false,
        playbackShowChordDiagrams: true,
        playbackScrollSpeed: 3.5,
        playbackHighlightEnabled: false,
        updatedAt: serverTimestamp(),
      }),
    )

    // Valid boundary speeds (1, 1.5, 9.5, 10)
    for (const speed of [1, 1.5, 9.5, 10]) {
      await assertSucceeds(
        updateDoc(aliceRef, {
          playbackScrollSpeed: speed,
          updatedAt: serverTimestamp(),
        }),
      )
    }

    // Valid full setDoc reset
    await assertSucceeds(setDoc(aliceRef, validPreferencesPayload()))

    // Delete is denied even for the owner (least-privilege FR-11)
    await assertFails(deleteDoc(aliceRef))
  })

  it('blocks cross-user get, create, update, and delete on another userPreferences doc', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore()
    const bobDb = testEnv.authenticatedContext('bob').firestore()

    await assertSucceeds(
      setDoc(doc(aliceDb, 'userPreferences/alice'), validPreferencesPayload()),
    )

    await assertFails(getDoc(doc(bobDb, 'userPreferences/alice')))
    await assertFails(
      setDoc(doc(bobDb, 'userPreferences/alice'), validPreferencesPayload()),
    )
    await assertFails(
      updateDoc(doc(bobDb, 'userPreferences/alice'), {
        theme: 'dark',
        updatedAt: serverTimestamp(),
      }),
    )
    await assertFails(deleteDoc(doc(bobDb, 'userPreferences/alice')))
  })

  it('blocks invalid enums, wrong types, extra keys, missing keys, and forged updatedAt on BOTH create and update', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore()
    const aliceRef = doc(aliceDb, 'userPreferences/alice')
    await assertSucceeds(setDoc(aliceRef, validPreferencesPayload()))

    const invalidPatches: Array<[string, Record<string, unknown>]> = [
      ['invalid theme', { theme: 'midnight' }],
      ['invalid accentColor', { accentColor: 'neon' }],
      ['invalid readerFontScale', { readerFontScale: 'xxl' }],
      ['non-boolean leftHandedChords', { leftHandedChords: 'true' }],
      ['invalid detailChordsPanelMode', { detailChordsPanelMode: 'pinned' }],
      ['invalid editorLeftPanelMode', { editorLeftPanelMode: true }],
      ['invalid editorRightPanelMode', { editorRightPanelMode: 'hidden' }],
      ['non-boolean playbackShowChords', { playbackShowChords: 'true' }],
      [
        'non-boolean playbackShowChordDiagrams',
        { playbackShowChordDiagrams: 'true' },
      ],
      ['non-boolean playbackHighlightEnabled', { playbackHighlightEnabled: 1 }],
      ['playbackScrollSpeed below min', { playbackScrollSpeed: 0.5 }],
      ['playbackScrollSpeed above max', { playbackScrollSpeed: 10.5 }],
      ['playbackScrollSpeed non-half-step', { playbackScrollSpeed: 3.25 }],
      ['playbackScrollSpeed string', { playbackScrollSpeed: '3' }],
      ['extra field', { role: 'admin' }],
      [
        'forged updatedAt',
        { updatedAt: Timestamp.fromDate(new Date(2020, 0, 1)) },
      ],
    ]

    for (const [label, patch] of invalidPatches) {
      const bobDb = testEnv.authenticatedContext(`user-${label.replace(/\W+/g, '-')}`).firestore()
      await assertFails(
        setDoc(
          doc(bobDb, `userPreferences/user-${label.replace(/\W+/g, '-')}`),
          validPreferencesPayload(patch),
        ),
      )
      await assertFails(
        updateDoc(aliceRef, { updatedAt: serverTimestamp(), ...patch }),
      )
    }

    // Missing required field on create (including legacy 11-field and 8-field payloads)
    const { accentColor: _omitted, ...missingField } = validPreferencesPayload()
    const charlieDb = testEnv.authenticatedContext('charlie').firestore()
    await assertFails(
      setDoc(doc(charlieDb, 'userPreferences/charlie'), missingField),
    )

    const {
      playbackShowChordDiagrams: _pDiag,
      ...legacyElevenFieldPayload
    } = validPreferencesPayload()
    await assertFails(
      setDoc(
        doc(charlieDb, 'userPreferences/charlie'),
        legacyElevenFieldPayload,
      ),
    )

    const {
      playbackShowChords: _p1,
      playbackShowChordDiagrams: _p2,
      playbackScrollSpeed: _p3,
      playbackHighlightEnabled: _p4,
      ...legacyEightFieldPayload
    } = validPreferencesPayload()
    await assertFails(
      setDoc(doc(charlieDb, 'userPreferences/charlie'), legacyEightFieldPayload),
    )

    // Unauthenticated updateDoc / deleteDoc, deleteField() on updateDoc, invalid updatedAt/speed types, and subcollections are all denied
    const anonDb = testEnv.unauthenticatedContext().firestore()
    await assertFails(
      updateDoc(doc(anonDb, 'userPreferences/alice'), {
        theme: 'dark',
        updatedAt: serverTimestamp(),
      }),
    )
    await assertFails(deleteDoc(doc(anonDb, 'userPreferences/alice')))
    await assertFails(
      updateDoc(aliceRef, {
        accentColor: deleteField(),
        updatedAt: serverTimestamp(),
      }),
    )
    await assertFails(
      updateDoc(aliceRef, {
        updatedAt: null,
      }),
    )
    await assertFails(
      updateDoc(aliceRef, {
        playbackScrollSpeed: true,
        updatedAt: serverTimestamp(),
      }),
    )
    await assertFails(
      setDoc(doc(aliceDb, 'userPreferences/alice/sub/doc1'), { x: 1 }),
    )

    // Legacy 8-field doc seeded externally can be upgraded cleanly via full 12-field setDoc backfill
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(
        doc(ctx.firestore(), 'userPreferences/dave'),
        legacyEightFieldPayload,
      )
    })
    const daveDb = testEnv.authenticatedContext('dave').firestore()
    await assertSucceeds(
      setDoc(doc(daveDb, 'userPreferences/dave'), validPreferencesPayload()),
    )
  })
})
