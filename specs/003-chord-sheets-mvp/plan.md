# Plan — 003 Chord Sheets CRUD MVP

## 1. Feature Graph

```text
app/App (QueryClientProvider, RouterProvider, AppToaster)
  ├── app/bootstrap → features/auth (initAuthSession) + shared (theme.store)
  ├── app/queryClient → shared (ApiError type check for 4xx no-retry)
  └── routes (NuqsAdapter → RootLayout) → features (auth, home, chord-sheets)
features → shared
all layers → shared
(zero cross-feature imports; zero React effects)
```

Boundary guarantees (Constitution §3, `react-architecture`, `react-feature`, `react-shared`):
- `features/chord-sheets` imports only `@/shared/...` and external libraries (`react-router-dom`, `react-hook-form`, `@hookform/resolvers/zod`, `zod`, `@tanstack/react-query`, `nuqs`, `firebase/firestore` exclusively inside `apis/services/`, `lucide-react`, `sonner`); it never imports `@/features/auth` or `@/features/home`.
- `features/home` updates its Hero **Hojas de acordes** tile to a discriminated-union link item (`to: '/chord-sheets'`, badge `"Disponible"`); it never imports `@/features/chord-sheets` or `@/features/auth`.
- `features/auth` writes atomic session state (`isAuthenticated`, `profile` including domain-agnostic `id: string`, `signingOut`) into `shared/stores/session.store.ts`.
- `shared` imports zero feature or domain modules (`SessionProfile.id` and `ApiError` are domain-agnostic).
- `RootLayout.tsx` remains untouched (`FR-1`, preserving `max-w-5xl`, sticky header, `ThemeToggle`, skip link, `<main>`, and footer).

---

## 2. Modules & File Layout

Each entry declares whether it is created (`NEW`), modified (`MODIFY`), or kept unchanged (`UNCHANGED`), along with the functional requirements (`FR`) and edge cases (`EC`) it covers.

```text
firestore.rules                                          # [MODIFY] Strict default-deny + owner-only compositions rules, trimmed name, update type guard (FR-4, EC-7, EC-9, EC-16)
specs/002-home-mvp/spec.md                               # [MODIFY] Amends FR-5/FR-6/FR-7/AC-4/AC-5 noting Hojas de acordes superseded by Spec 003 (FR-2, Constitution §4)
app/.env.example                                         # [MODIFY] Documents optional VITE_FIREBASE_FIRESTORE_EMULATOR_HOST / PORT (FR-15)
app/package.json                                         # [MODIFY] Adds @hookform/resolvers, nuqs (runtime), @firebase/rules-unit-testing (dev) + test:rules script (FR-4, FR-7, FR-8)
app/tsconfig.test.json                                   # [MODIFY] Adds Node type definitions for Firestore rules unit tests (FR-4)
app/vite.config.ts                                       # [MODIFY] Excludes tests/rules/** from default jsdom Vitest run and src/shared/components/shadcn/ui/** from coverage; sets testTimeout/maxWorkers for stable parallel coverage (FR-4, D20)
app/vitest.rules.config.ts                               # [NEW] Dedicated Node-environment Vitest config for tests/rules/firestore.rules.test.ts (FR-4, D6)
app/playwright.config.ts                                 # [MODIFY] Starts Firebase Emulators with --only auth,firestore and verifies readiness of both Auth (9099) and Firestore (8080) (FR-4, FR-15)

app/src/
├── app/
│   ├── App.tsx                                          # [UNCHANGED] Root providers & AppToaster preserved
│   ├── bootstrap.ts                                     # [UNCHANGED] Clears QueryClient cache + dismisses toasts on sign-out (EC-20, EC-21)
│   ├── queryClient.ts                                   # [MODIFY] Skips retries for 4xx ApiError (except 429); retries transient errors up to 1 time (FR-14, D22)
│   └── layouts/
│       └── RootLayout.tsx                               # [UNCHANGED] Preserves sticky header, ThemeToggle, max-w-5xl, footer (FR-1)
├── routes/
│   ├── app.router.tsx                                   # [MODIFY] Wraps <RootLayout /> in <NuqsAdapter> inside router context (FR-7)
│   └── protected.router.tsx                             # [MODIFY] Registers chordSheetsRoutes under RequireAuth (FR-1)
├── shared/
│   ├── config/
│   │   └── env.ts                                       # [MODIFY] Adds validated firebaseFirestoreEmulatorHost ('127.0.0.1') and firebaseFirestoreEmulatorPort (8080) (FR-15)
│   ├── interfaces/
│   │   ├── session.interface.ts                         # [MODIFY] Promotes domain-agnostic `id: string` onto SessionProfile (FR-16)
│   │   └── apiError.interface.ts                        # [NEW] Normalized ApiError contract & isApiError type guard per react-data (FR-14, FR-15)
│   ├── apis/
│   │   └── firebase/
│   │       ├── client.ts                                # [MODIFY] Exports singleton firebaseApp & auth (Auth emulator wiring preserved; Firestore isolated for bundle splitting) (FR-15)
│   │       ├── firestore.ts                             # [NEW] Exports singleton db + wires connectFirestoreEmulator(db, host, port) when env.useFirebaseEmulator is true, keeping firebase/firestore out of initial JS bundle (FR-15, Constitution §6)
│   │       └── firestoreErrors.ts                       # [NEW] Pure mapFirestoreError(error) → ApiError with Spanish user-facing fallbacks (FR-14, FR-15, EC-16, EC-18, EC-22)
│   └── components/
│       └── shadcn/
│           └── ui/
│               ├── alert-dialog.tsx                     # [NEW] shadcn/ui AlertDialog (delete, unsaved changes, submit-time key confirmation) (FR-9, FR-12, FR-13)
│               ├── input.tsx                            # [NEW] shadcn/ui Input (name, BPM, search) (FR-6, FR-8)
│               ├── label.tsx                            # [NEW] shadcn/ui Label (accessible form labels) (FR-8)
│               ├── select.tsx                           # [NEW] shadcn/ui Select (instrument, key, capo, filter key, sort) (FR-6, FR-8)
│               ├── skeleton.tsx                         # [NEW] shadcn/ui Skeleton (list/detail/edit loading states) (FR-5, FR-10, FR-11)
│               └── textarea.tsx                         # [NEW] shadcn/ui Textarea (monospace chord sheet content) (FR-8)
└── features/
    ├── auth/
    │   └── utils/
    │       └── initAuthSession.ts                       # [MODIFY] Includes `id: user.uid` when writing SessionProfile atomically (FR-16)
    ├── home/
    │   ├── interfaces/
    │   │   └── home.interface.ts                        # [MODIFY] Discriminated union HomeModuleItem (HomeNavModuleItem with `to` vs HomeUpcomingModuleItem with `toastId`/`toastMessage`) (FR-2)
    │   ├── utils/
    │   │   └── homeModules.ts                           # [MODIFY] Updates Hojas de acordes hero badge to "Disponible" with `to: '/chord-sheets'` and removes obsolete toast copy (FR-2)
    │   ├── components/
    │   │   └── HomeModuleCard.tsx                       # [MODIFY] Renders semantic <Link to={item.to}> for navigable modules (disabled safely while signingOut), <button> for upcoming modules (FR-2)
    │   └── pages/
    │       └── HomePage.tsx                             # [MODIFY] Passes narrowed `HomeUpcomingModuleItem` callback to upcoming cards and renders Hero link cleanly (FR-2)
    └── chord-sheets/
        ├── index.ts                                     # [NEW] Minimal public API ({ chordSheetsRoutes }) (FR-1)
        ├── routes/
        │   └── chordSheets.routes.tsx                   # [NEW] Lazy-loaded route tree: /chord-sheets, /new, /:chordSheetId, /:chordSheetId/edit + RouteErrorBoundary (FR-1)
        ├── layouts/
        │   └── ChordSheetsLayout.tsx                    # [NEW] Feature layout owning <Suspense> fallback + <Outlet /> (FR-1)
        ├── types/
        │   ├── chordSheet.type.ts                       # [NEW] CompositionType, InstrumentId, MusicalKey, ChordSheetKeyFilter ('all' | 'none' | MusicalKey), ChordSheetSort, ChordSheetFormMode (FR-3, FR-6)
        │   └── chordSheet.form.type.ts                  # [NEW] ChordSheetFormValues inferred via z.infer from Zod schema (react-forms) (FR-8)
        ├── interfaces/
        │   └── chordSheet.interface.ts                  # [NEW] ChordSheet, CreateChordSheetInput, UpdateChordSheetInput, ChordSheetFilters, ChordSheetNavState (FR-3, FR-6, FR-10)
        ├── utils/
        │   ├── chordSheetConstants.ts                   # [NEW] MUSICAL_KEYS (24 canonical sharp keys), NO_KEY_VALUE ('none'), CAPO_FRETS (0..12), SORT_OPTIONS, CHORD_SHEET_LIMITS, CHORD_SHEETS_ROUTES, CHORD_SHEET_COPY (exact Spanish labels, validation errors, dialogs, toasts) (FR-3, FR-5..FR-14)
        │   ├── chordSheet.schema.ts                     # [NEW] Zod validation schema (trimmed name 1–120, 'none' → null key, strict numeric text BPM 20–300, capo 0–12, normalized content 1–50,000 preserving leading spaces) + toChordSheetInput / toChordSheetFormValues (FR-3, FR-8, FR-11, EC-6..EC-10)
        │   ├── detectMusicalKey.ts                      # [NEW] Pure client-side chord-line extractor (American notation, Unicode °/♯/♭/(b5), capo-independent) & 24-key diatonic/cadence/harmonic-minor detector (FR-9, EC-11, EC-12)
        │   ├── filterAndSortChordSheets.ts              # [NEW] Pure accent/case-insensitive search, key filter ('all' | 'none' | MusicalKey), and 4-mode Spanish collation sort with deterministic tie-breakers (FR-6, EC-3, EC-5, EC-29)
        │   └── formatChordSheet.ts                      # [NEW] Pure Spanish short date (period-free short months), same-day vs different-day edited label, instrument, capo, BPM, and first-3-non-empty-lines preview snippet (FR-5, FR-10, EC-5, EC-26, EC-27)
        ├── apis/
        │   ├── services/
        │   │   └── chordSheet.service.ts                # [NEW] Firestore CRUD on `compositions` (`type: 'chord-sheet'`, `serverTimestamps: 'estimate'` safe mapper, type/author verification on getById, mapFirestoreError normalization) (FR-3, FR-4, FR-14, FR-15, EC-16, EC-24)
        │   ├── queries/
        │   │   └── chordSheet.queries.ts                # [NEW] chordSheetKeys factory + useChordSheets(authorId) + useChordSheet(authorId, id) (FR-5, FR-10, FR-11, EC-20)
        │   └── mutations/
        │       └── chordSheet.mutations.ts              # [NEW] useCreateChordSheet, useUpdateChordSheet, useDeleteChordSheet with targeted cache invalidation/removal (FR-8, FR-11, FR-12)
        ├── hooks/
        │   ├── useChordSheetFilters.ts                  # [NEW] nuqs `useQueryStates` binding (?q=&key=&sort=, history: 'replace', debounced q updates, fallback parsing, clearFilters keeping sort) (FR-6, FR-7, EC-2, EC-4)
        │   └── useUnsavedChanges.ts                     # [NEW] React Router v7 useBlocker (with synchronous allowNavigationRef bypass + !isAuthenticated release) + useBeforeUnload (zero raw useEffect) (FR-13, EC-19, EC-21)
        ├── components/
        │   ├── ChordSheetToolbar.tsx                    # [NEW] Search input + clear, key select (Todas / Sin tonalidad / Mayores / Menores), sort select, clear filters (keeps sort), polite aria-live count (FR-6, FR-7, EC-2)
        │   ├── ChordSheetCard.tsx                       # [NEW] Card with linked title (forwarding location.search), metadata badges, 3-line non-empty monospace preview, Spanish date, and Editar/Eliminar actions (FR-5, EC-5, EC-8, EC-27, EC-30)
        │   ├── ChordSheetEmptyState.tsx                 # [NEW] Differentiated empty-library CTA (total === 0) vs empty-filter reset (total > 0 && visible === 0) (FR-5, EC-1, EC-2, EC-23)
        │   ├── ChordSheetForm.tsx                       # [NEW] Reusable RHF + Zod form with useDeferredValue live key detection, Edit !isDirty disabled submit, standard Tab behavior, >= 40k char counter, inline banner + submit dialog + unsaved guard (FR-8, FR-9, FR-11, FR-13, EC-6..EC-15, EC-17..EC-19, EC-25, EC-28)
        │   ├── KeyDetectionBanner.tsx                   # [NEW] Accessible aria-live="polite" inline callout ("Tonalidad detectada: <Key>" + Aplicar / Ignorar) (FR-9, EC-13)
        │   ├── KeyDetectionDialog.tsx                   # [NEW] Submit-time AlertDialog ("Usar <Key> y guardar" / "Guardar sin tonalidad" / "Cancelar" + Escape) (FR-9, EC-13)
        │   ├── DeleteChordSheetDialog.tsx               # [NEW] Accessible permanent delete confirmation AlertDialog naming the composition (FR-12, EC-17)
        │   ├── UnsavedChangesDialog.tsx                 # [NEW] Accessible navigation-blocker AlertDialog ("Seguir editando" / "Salir sin guardar") (FR-13, EC-19)
        │   └── ChordSheetNotFound.tsx                   # [NEW] Neutral non-enumerable Spanish not-found / unauthorized state (FR-14, EC-16)
        └── pages/
            ├── ChordSheetsListPage.tsx                  # [NEW] /chord-sheets — list, filter, sort, delete modal, loading/empty/error states (FR-5..FR-7, FR-12, FR-17, EC-23)
            ├── ChordSheetCreatePage.tsx                 # [NEW] /chord-sheets/new — create flow with ChordSheetForm + mutation + synchronous blocker bypass + toast + redirect (FR-8, FR-9, FR-13, FR-17)
            ├── ChordSheetDetailPage.tsx                 # [NEW] /chord-sheets/:chordSheetId — read-only view, filter-preserving back link, monospace canvas, transient error retry, Edit/Delete (FR-10, FR-12, FR-14, FR-17, EC-22, EC-26, EC-30)
            └── ChordSheetEditPage.tsx                   # [NEW] /chord-sheets/:chordSheetId/edit — query + transient error retry + eyebrow back link + keyed ChordSheetForm + mutation + toast + redirect (FR-9, FR-11, FR-13, FR-14, FR-17, EC-18, EC-22, EC-25)
(no tests under src/; no providers/; no schemas/; no internal barrels)

app/tests/
├── shared/
│   ├── session.store.test.ts                            # [MODIFY] Updates SessionProfile fixtures with `id` (FR-16)
│   └── firestoreErrors.test.ts                          # [NEW] Verifies FirestoreError → ApiError status & Spanish message mapping (FR-14, FR-15)
├── app/
│   ├── queryClient.test.ts                              # [NEW] Verifies 4xx ApiError no-retry vs transient retry policy (FR-14, D22)
│   └── router.test.tsx                                  # [MODIFY] Verifies /chord-sheets* protection under RequireAuth, NuqsAdapter, and boundary subpaths (FR-1, FR-7, EC-16)
├── features/
│   ├── auth/
│   │   └── initAuthSession.test.ts                      # [MODIFY] Verifies `profile.id === user.uid` written atomically (FR-16)
│   ├── home/
│   │   ├── HomeAccountCard.test.tsx                     # [MODIFY] Updates SessionProfile fixture with `id` (FR-16)
│   │   └── HomePage.test.tsx                            # [MODIFY] Verifies Hojas de acordes renders Link to /chord-sheets with "Disponible" badge and disables while signingOut (FR-2)
│   └── chord-sheets/
│       ├── chordSheet.schema.test.ts                    # [NEW] Schema bounds (trim-before-max, normalize-before-max), 'none' key, numeric text tempo, leading-space preservation (FR-3, FR-8, EC-6..EC-10)
│       ├── detectMusicalKey.test.ts                     # [NEW] Major/minor progressions, harmonic-minor V7, enharmonic flats, Unicode chords, 2-chord minimal, capo-independent, lyric/Latin/lowercase/ChordPro guards, tie-breaking (FR-9, EC-11, EC-12)
│       ├── filterAndSortChordSheets.test.ts             # [NEW] Accent/case search, key filter ('all', 'none', key), all 4 sort orders & tie-breakers (FR-6, EC-3, EC-5, EC-29)
│       ├── formatChordSheet.test.ts                     # [NEW] Spanish short date, same-day vs different-day edited label, capo, BPM, instrument, 3-non-empty-lines preview (FR-5, FR-10, EC-5, EC-26, EC-27)
│       ├── chordSheet.service.test.ts                   # [NEW] Firestore CRUD, type/author verification on getById, pending serverTimestamp estimation, ApiError normalization (FR-3, FR-14, FR-15, EC-16, EC-24)
│       ├── chordSheet.queries.test.ts                   # [NEW] Query keys, userId enabled gating, cache behavior (FR-5, FR-10, EC-20)
│       ├── chordSheet.mutations.test.ts                 # [NEW] Cache invalidation & removal on create/update/delete (FR-8, FR-11, FR-12)
│       ├── useUnsavedChanges.test.tsx                   # [NEW] Blocker, synchronous post-save bypass ref, !isAuthenticated release, beforeunload (FR-13, EC-19, EC-21)
│       ├── ChordSheetForm.test.tsx                      # [NEW] Exact Spanish errors, setFocus, text/numeric tempo, >=40k counter, Tab behavior, key detection inline + submit dialog (incl. Cancel/Escape & Edit untouched content), Edit !isDirty disabled submit, double-submit, jest-axe (FR-8, FR-9, FR-13, EC-10..EC-15, EC-17, EC-25, EC-28)
│       ├── ChordSheetsListPage.test.tsx                 # [NEW] Loading, empty library (incl. deleting last item while filtered), empty filter, error/retry, URL sync (incl. key=none), clearFilters keeping sort, card link structure, delete confirmation, jest-axe (FR-5..FR-7, FR-12, EC-1..EC-5, EC-23)
│       ├── ChordSheetDetailPage.test.tsx                # [NEW] Metadata (null omitted), same-day/different-day edited date, monospace canvas, filter-preserving back link, neutral not-found/denied, transient network error + retry, delete + redirect, jest-axe (FR-10, FR-12, FR-14, EC-5, EC-8, EC-16, EC-22, EC-26, EC-30)
│       ├── ChordSheetCreatePage.test.tsx                # [NEW] Create flow, post-save blocker bypass, redirect, toast, failure recovery, jest-axe (FR-8, FR-9, EC-18, EC-19)
│       └── ChordSheetEditPage.test.tsx                  # [NEW] Keyed hydration, eyebrow back link, edit save, concurrent-delete 404, transient network error + retry, not-found/denied, toast, jest-axe (FR-9, FR-11, FR-14, EC-15, EC-16, EC-18, EC-22, EC-25)
├── rules/
│   └── firestore.rules.test.ts                          # [NEW] Red-team Firestore Security Rules suite via @firebase/rules-unit-testing (FR-4, AC-11)
└── e2e/
    ├── home.spec.ts                                     # [MODIFY] Updates Hojas de acordes assertion ("Disponible" + navigation to /chord-sheets) (FR-2)
    └── chord-sheets.spec.ts                             # [NEW] End-to-end CRUD, key detection flows, filters/sort URL reload + filter-preserving back link, unsaved guard + post-save bypass, cross-user isolation, theme & 320px (AC-1..AC-13)
```

Architecture rules enforced (`react-architecture`, `react-feature`, `react-shared`, `react-forms`, `react-routing`, `react-data`):
- No `providers/`, no `schemas/` (Zod schema lives in `utils/chordSheet.schema.ts`), no `constants/` folder inside features (constants live in `utils/chordSheetConstants.ts`), no empty folders, no internal `index.ts` barrels.
- Only root feature `index.ts` is public; `chord-sheets/index.ts` exports `{ chordSheetsRoutes }`.
- `shadcn/ui` primitives live exclusively in `shared/components/shadcn/ui/`.
- Tests live exclusively under `app/tests/`, mirroring `app/src/`.

---

## 3. Data Model & Security Rules Blueprint

### 3.1 Shared Contracts (`FR-15`, `FR-16`)

```ts
// app/src/shared/interfaces/session.interface.ts
export interface SessionProfile {
  id: string
  displayName: string | null
  email: string | null
  photoURL: string | null
}

// app/src/shared/interfaces/apiError.interface.ts
export interface ApiError {
  status: number      // 400, 401, 403, 404, 429, 503, 0 (network/unknown)
  message: string     // Spanish user-facing fallback message
  code?: string       // Firestore SDK error code (e.g. 'permission-denied')
  details?: unknown
}
```

### 3.2 Feature Types & Interfaces (`FR-3`, `FR-6`, `FR-8`, `FR-10`)

```ts
// app/src/features/chord-sheets/types/chordSheet.type.ts
export type CompositionType = 'chord-sheet'
export type InstrumentId = 'guitar'

export type MajorMusicalKey =
  | 'C' | 'C#' | 'D' | 'D#' | 'E' | 'F'
  | 'F#' | 'G' | 'G#' | 'A' | 'A#' | 'B'

export type MinorMusicalKey =
  | 'Cm' | 'C#m' | 'Dm' | 'D#m' | 'Em' | 'Fm'
  | 'F#m' | 'Gm' | 'G#m' | 'Am' | 'A#m' | 'Bm'

export type MusicalKey = MajorMusicalKey | MinorMusicalKey

export type ChordSheetKeyFilter = 'all' | 'none' | MusicalKey
export type ChordSheetKeySelectValue = 'none' | MusicalKey
export type ChordSheetSort = 'created-desc' | 'created-asc' | 'name-asc' | 'name-desc'
export type ChordSheetFormMode = 'create' | 'edit'

// app/src/features/chord-sheets/interfaces/chordSheet.interface.ts
export interface ChordSheet {
  id: string
  type: CompositionType
  authorId: string
  name: string
  instrument: InstrumentId
  key: MusicalKey | null
  tempo: number | null
  capo: number
  content: string
  createdAt: Date
  updatedAt: Date
}

export interface CreateChordSheetInput {
  name: string
  instrument: InstrumentId
  key: MusicalKey | null
  tempo: number | null
  capo: number
  content: string
}

export type UpdateChordSheetInput = CreateChordSheetInput

export interface ChordSheetFilters {
  q: string
  key: ChordSheetKeyFilter
  sort: ChordSheetSort
}

export interface ChordSheetNavState {
  fromSearch?: string
}
```

### 3.3 React Query Key Factory & 4xx Retry Policy (`FR-5`, `FR-10`, `FR-14`, `EC-20`)

```ts
// app/src/app/queryClient.ts (retry predicate, D22)
retry: (failureCount, error) => {
  if (isApiError(error) && error.status >= 400 && error.status < 500 && error.status !== 429) {
    return false
  }
  return failureCount < 1
}

// app/src/features/chord-sheets/apis/queries/chordSheet.queries.ts
export const chordSheetKeys = {
  all: ['chord-sheets'] as const,
  lists: (authorId: string) => [...chordSheetKeys.all, 'list', authorId] as const,
  details: (authorId: string) => [...chordSheetKeys.all, 'detail', authorId] as const,
  detail: (authorId: string, id: string) =>
    [...chordSheetKeys.details(authorId), id] as const,
}
```

### 3.4 Firestore Security Rules Blueprint (`firestore.rules`, `FR-4`, `AC-11`)

```js
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() {
      return request.auth != null;
    }

    function isValidMusicalKey(key) {
      return key == null || (
        key is string && key in [
          'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B',
          'Cm', 'C#m', 'Dm', 'D#m', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'A#m', 'Bm'
        ]
      );
    }

    function isValidChordSheet(data) {
      return data.keys().hasAll([
          'type', 'authorId', 'name', 'instrument', 'key',
          'tempo', 'capo', 'content', 'createdAt', 'updatedAt'
        ])
        && data.keys().hasOnly([
          'type', 'authorId', 'name', 'instrument', 'key',
          'tempo', 'capo', 'content', 'createdAt', 'updatedAt'
        ])
        && data.type == 'chord-sheet'
        && data.authorId is string
        && data.name is string
        && data.name == data.name.trim()
        && data.name.size() >= 1
        && data.name.size() <= 120
        && data.instrument == 'guitar'
        && isValidMusicalKey(data.key)
        && (data.tempo == null || (data.tempo is int && data.tempo >= 20 && data.tempo <= 300))
        && data.capo is int
        && data.capo >= 0
        && data.capo <= 12
        && data.content is string
        && data.content.size() >= 1
        && data.content.size() <= 50000
        && data.content.trim().size() >= 1
        && data.createdAt is timestamp
        && data.updatedAt is timestamp;
    }

    match /compositions/{compositionId} {
      // Note: Firestore returns permission-denied when reading non-existent
      // documents because `resource` is null, reinforcing non-enumeration (FR-14).
      allow read: if isSignedIn() && resource.data.authorId == request.auth.uid;

      allow create: if isSignedIn()
        && request.resource.data.authorId == request.auth.uid
        && isValidChordSheet(request.resource.data)
        && request.resource.data.createdAt == request.time
        && request.resource.data.updatedAt == request.time;

      allow update: if isSignedIn()
        && resource.data.authorId == request.auth.uid
        && resource.data.type == 'chord-sheet'
        && request.resource.data.authorId == resource.data.authorId
        && request.resource.data.type == resource.data.type
        && request.resource.data.createdAt == resource.data.createdAt
        && isValidChordSheet(request.resource.data)
        && request.resource.data.updatedAt == request.time;

      allow delete: if isSignedIn() && resource.data.authorId == request.auth.uid;
    }

    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

### 3.5 Automatic Musical Key Detection Algorithm (`detectMusicalKey.ts`, `FR-9`)

1. **Line-level chord extraction (capo-independent, written shapes):**
   - Splits `content` by `\n`. For each line, strips common section markers (`[Verso]`, `[Coro 1]`, `Intro:`, `Estribillo:`) and punctuation separators (`|`, `-`, `·`, `,`, `(x2)`).
   - Evaluates tokens against a strict case-sensitive American chord symbol regex supporting Unicode accidentals/diminished symbols and parenthesized extensions:
     `^([A-G])([#b♯♭])?(m(?!aj)|maj|M|min|dim|°|aug|\+|sus[24]?|add\d+)?(\d+)?(\(?([#b♯♭]\d+|add\d+|no\d+)\)?)*(\/[A-G][#b♯♭]?)?$`
   - Accepts tokens from a line only if **≥ 50%** of remaining non-empty tokens on that line are valid chord symbols (and for single-token lines with bare letters like `A` or `E`, counts them only when the sheet contains at least one unambiguous multi-char chord or multi-chord line). Eliminates false positives from Spanish/English lyrics (`"A veces..."`, `"E imagino..."`, `"Am I..."`), Latin chords (`Do Sol Lam`), lowercase tokens (`am g c`), and ChordPro inline lines (`[Am]Letra`).
   - Normalizes Unicode accidentals (`♯ → #`, `♭ → b`) and enharmonic root spellings to the canonical 12-semitone sharp catalog (`Bb → A#`, `Db → C#`, `Eb → D#`, `Gb → F#`, `Ab → G#`, `Cb → B`, `Fb → E`, `E# → F`, `B# → C`) and classifies triad quality (`major`, `minor`, `dim`, `neutral` for power/sus chords).
2. **24-key diatonic + cadence scoring:**
   - Scores all 12 major keys (`I +3`, `ii +1.5`, `iii +1`, `IV +2`, `V +2.5` [+0.5 if dominant 7th], `vi +1.5`, `vii° +1`) and 12 minor keys (`i +3`, `ii° +1`, `III +1.5`, `iv +2`, `v +1.5`, harmonic-minor `V +2.5` [+0.5 if dominant 7th], `VI +1.5`, `VII +1.5`).
   - Out-of-key chords apply `-1.0` penalty.
   - Relative major/minor disambiguation: adds `+3.0` if the **first** extracted chord matches the candidate tonic (`I`/`i`) and `+2.5` if the **last** extracted chord matches the candidate tonic.
3. **Confidence, performance & determinism:**
   - Returns `null` if `< 2` chord occurrences were extracted, if `< 50%` of occurrences are diatonic to the top candidate, or if the top score `<= 0`.
   - Ties break deterministically: first-chord tonic match → last-chord tonic match → canonical `MUSICAL_KEYS` order.
   - Live inline preview uses `useDeferredValue(watchedContent)` to protect `INP < 200ms` on 50,000-character sheets; submit evaluation runs synchronously on exact `values.content`.

---

## 4. Decisions (with rejected alternatives)

| # | Decision | Chosen | Rejected alternative | Rationale | Covers |
|---|----------|--------|----------------------|-----------|--------|
| D1 | Firestore collection layout | Unified `compositions` collection with immutable `type: 'chord-sheet'` discriminator; `getById` enforces `type === 'chord-sheet'`; mapper uses `serverTimestamps: 'estimate'` | Dedicated `chordSheets` collection, or reading any `compositions` doc without checking `type` | Enables future **Mis composiciones** hub without migration while isolating chord-sheet routes from future tabs/sheet-music docs and preventing null-timestamp crashes on pending cache snapshots. | FR-3, FR-4, EC-16, EC-24 |
| D2 | List query & filter/sort execution | Owner-scoped equality query (`where('authorId', '==', uid)` + `where('type', '==', 'chord-sheet')`); filter (`q`, `key` including `'none'`) & sort client-side in pure utilities | Multiple Firestore `orderBy` composite indexes + server prefix queries | Avoids Firestore's lack of case-/diacritic-insensitive substring search, removes composite-index deployment failure modes, provides instant zero-read filter/sort switching, and gives true Spanish locale collation. | FR-5, FR-6, EC-3, EC-5 |
| D3 | Cross-feature user identity | Promote domain-agnostic `id: string` onto `SessionProfile` (`shared/interfaces/session.interface.ts`) | Import `useAuthStore` from `@/features/auth` inside `features/chord-sheets` | Preserves zero cross-feature imports and satisfies `react-shared` Promotion Gate (written by `auth`, read by `chord-sheets` and future composition modules; zero Firebase types in `shared`). | FR-16, Constitution §3 |
| D4 | SDK error normalization | `ApiError` + `isApiError` in `shared/interfaces/apiError.interface.ts` + `mapFirestoreError` in `shared/apis/firebase/firestoreErrors.ts` | Catch raw `FirestoreError` directly in React components | Complies with `react-data` (UI/hooks consume `ApiError` only), centralizes Spanish errors, and lets Detail/Edit cleanly separate `403`/`404` from transient `503`/`0` network failures. | FR-14, FR-15, EC-18, EC-22 |
| D5 | Local & E2E Firestore emulation & bundle split | Isolate `db` + `connectFirestoreEmulator` in `shared/apis/firebase/firestore.ts` (gated by `env.useFirebaseEmulator`) + update `playwright.config.ts` to `--only auth,firestore` waiting on both Auth (`9099`) and Firestore (`8080`) | Co-locate `firebase/firestore` in initial `client.ts` (bloating entry bundle > 300KB gzipped), mock Firestore via MSW, or check only port `9099` | Complies with `react-data`, keeps initial entry JS `< 200KB` gzipped (Constitution §6), validates real `firestore.rules` + cross-user isolation end-to-end, and prevents cold-start race flakiness. | FR-4, FR-15, AC-11 |
| D6 | Firestore Security Rules design | Explicit default-deny + shared `isValidChordSheet(data)` validator (incl. `data.name == data.name.trim()`) used identically on `create` and `update`, `resource.data.type == 'chord-sheet'` on `update`, immutable `authorId`/`type`/`createdAt`, `request.time` timestamps, tested with `@firebase/rules-unit-testing` | Permissive Spec 001 rule or divergent create/update rules | Closes every `firebase-security-rules-auditor` vector (update bypass, authority spoofing, storage abuse, untrimmed smuggling, missing type checks) and scores `5/5 (Secure)`. | FR-4, AC-11, EC-7, EC-9 |
| D7 | Unauthorized vs missing vs network-error UX | Render identical neutral Spanish `ChordSheetNotFound` view for `403`/`404`/wrong-`type`, and a distinct retryable `Alert` for transient `503`/`0` network errors | Show distinct "Sin permisos" vs "No existe" screens, or treat offline errors as not-found | Prevents document ID enumeration across users while never misleading offline users into thinking their chord sheet disappeared. | FR-10, FR-11, FR-14, EC-16, EC-22 |
| D8 | URL search param state & filter retention | `nuqs` (`NuqsAdapter` wrapping `<RootLayout />` in `app.router.tsx`) with `history: 'replace'`, debounced `q` updates (`limitUrlUpdates: debounce(200)`), `clearFilters` resetting only `q`+`key` (keeping `sort`), and router state `{ fromSearch }` so Detail's back link restores active filters | Local `useState` filters, unbounded `replaceState` on every keystroke, or bare `/chord-sheets` back link | Complies with `react-routing` & `react-stack`, avoids Safari/Firefox `replaceState` rate-limit errors, preserves back-button sanity, and keeps active filters intact when inspecting a sheet. | FR-6, FR-7, FR-10, EC-4, EC-30 |
| D9 | Reusable form stack | Single `<ChordSheetForm />` (`react-hook-form` + `zodResolver` from `@hookform/resolvers/zod`) shared by Create and Edit pages, disabling Edit submit when `!isDirty` | Duplicate Create/Edit form components, or allow no-op Edit saves bumping `updatedAt` | Complies with `react-forms` & `react-stack`, guarantees identical validation/a11y/key-detection across Create and Edit, and avoids unnecessary Firestore writes. | FR-8, FR-11, EC-25 |
| D10 | Zero-`useEffect` Edit form hydration | `ChordSheetEditPage` renders `<ChordSheetForm key={chordSheet.id} defaultValues={toFormValues(chordSheet)} />` only after `useChordSheet` resolves | Mount form early and call `reset(data)` inside a `useEffect` | Complies with Constitution §3 & `react-effects` Alternative #3 (keyed mount); avoids stale-default flashes and extra render cycles. | FR-11, AC-8, Constitution §3 |
| D11 | Preserving chord-over-lyric spacing | Trim `name` before 120-char check & save; normalize `content` `\r\n` → `\n` before 50,000-char check & save without stripping leading spaces | Call `.trim()` on `content` before save | Stripping leading whitespace on line 1 destroys chord alignment above lyrics (e.g. `"      Am   G\nHoy vuelvo"`). | FR-3, FR-8, EC-6, EC-7 |
| D12 | Pure client-side musical key detection | Zero-dependency `detectMusicalKey(content)` in `features/chord-sheets/utils/` (capo-independent written shapes, canonical sharp labels, Unicode chord support, chord-line filter, 24-key diatonic + harmonic-minor `V`/`V7` + cadence scoring, ≥ 2 chords / ≥ 50% fit) deferred via `useDeferredValue` during typing | External music-theory NPM package, backend/LLM call, or un-deferred synchronous 50k-char scan on every keystroke | Zero bundle bloat, protects `INP < 200ms` (Constitution §6), offline-capable, zero `useEffect`, deterministic testing, and immune to Spanish lyric false positives. | FR-9, EC-11, EC-12 |
| D13 | Dual opt-in UX for detected key | Live inline `KeyDetectionBanner` (`dismissedKey` state without dirtying form) **plus** submit-time `KeyDetectionDialog` (3 actions: `"Usar <Key> y guardar"`, `"Guardar sin tonalidad"`, `"Cancelar"`/`Escape`); suppressed on Edit submit when `key` was already `null` and `content` wasn't modified | Silent auto-fill, 2-button dialog with no Escape cancel, or nagging on every Edit of a `key: null` sheet | Respects user agency, satisfies WCAG 2.2 Escape-close for dialogs, stays visible below the fold on mobile, and never annoys users editing titles on keyless sheets. | FR-9, AC-6, EC-13..EC-15 |
| D14 | Unsaved-changes guard without `useEffect` | `features/chord-sheets/hooks/useUnsavedChanges.ts` combining React Router v7 `useBlocker` (gated on `isAuthenticated && isDirty && !isSubmitting` + synchronous `allowNavigationRef` bypass for post-save navigation) and `useBeforeUnload` | Custom `window.addEventListener('beforeunload')` in `useEffect`, or relying on async `form.reset()` before `navigate()` | Prevents the React 19 post-save `useBlocker` race condition, allows `RequireAuth` redirects on external session expiry, uses zero raw `useEffect`, and respects `react-shared`'s 2-feature promotion gate. | FR-13, AC-10, EC-19, EC-21, Constitution §3 |
| D15 | Home Hero card semantics & Spec 002 amendment | Discriminated union `HomeModuleItem` (navigable `<Link to="/chord-sheets">` with `"Disponible"` badge vs upcoming toast `<button>`), updating `HomePage.tsx` and amending `specs/002-home-mvp/spec.md` | Keep dead `toastMessage` on `chord-sheets`, keep `<button>` calling `navigate()`, or leave Spec 002 unamended | Preserves clean types, HTML5/a11y navigation semantics, and strict compliance with Constitution §4 (Spec Governance). | FR-2, AC-1, Constitution §4 |
| D16 | Detail monospace sheet alignment at `320px` | `<pre tabIndex={0} className="font-mono whitespace-pre overflow-x-auto">` inside a bordered card; standard `Tab` behavior in `<Textarea>` | `whitespace-pre-wrap` wrapping chords mid-measure, or intercepting `Tab` inside `<Textarea>` | Preserves chord-to-lyric alignment, honors WCAG 2.2 `1.4.10 Reflow` at `320px`, and guarantees WCAG 2.2 `2.1.2 No Keyboard Trap`. | FR-8, FR-10, AC-7, EC-8, EC-28 |
| D17 | Card layout & permanent delete flow | Card title as sole detail `<Link>` (no redundant `"Ver"` button) + `"Editar"` & `"Eliminar"`; hard delete gated by `DeleteChordSheetDialog` naming `"¿Eliminar «<Nombre>»?"` from both List and Detail; empty-library check evaluates `total === 0` before filter check | Duplicate title + `"Ver"` links per card, soft delete, or showing empty-filter state after deleting the final sheet | Cleaner keyboard/screen-reader tab stops, explicit destructive confirmation, and accurate empty state after deleting the last sheet while filtered. | FR-5, FR-12, AC-3, AC-9, EC-17, EC-23 |
| D18 | Form & dialog UI primitives | Install `shadcn/ui` `input`, `textarea`, `label`, `select`, `alert-dialog`, `skeleton` into `shared/components/shadcn/ui/` | Hand-written custom modal/select widgets | Follows Constitution §3, `react-shared`, `react-forms`, and `react-a11y` (Radix focus trap, keyboard navigation, ARIA attributes, theme token parity). | FR-5..FR-13, FR-17 |
| D19 | Pure Spanish formatting helpers | `Intl.DateTimeFormat('es', ...)` in `features/chord-sheets/utils/formatChordSheet.ts` (period-free short month, same-day `HH:mm` edited label, first 3 non-empty lines preview) | Add `date-fns` / `dayjs`, or take literal blank leading lines in preview | Zero extra bundle dependency (Constitution §6), unambiguous same-day edit feedback, and clean card previews even when sheets start with blank lines. | FR-5, FR-10, EC-26, EC-27, Constitution §6 |
| D20 | Vitest coverage boundary for third-party `shadcn/ui` | Exclude `src/shared/components/shadcn/ui/**` (and `tests/rules/**`) in `app/vite.config.ts` | Measure 90% branch/function coverage across unused Radix wrapper sub-exports inside generated shadcn files | Preserves an honest, strict ≥ 90% threshold (Constitution §4) across 100% of Melodium-authored code without writing artificial tests for unused third-party generated exports. | AC-13, Constitution §4 |
| D21 | Intentional deviation from `react-forms` i18n & `shared/components/forms` | Centralize Spanish copy in `chordSheetConstants.ts` (`CHORD_SHEET_COPY`) and use `shadcn/ui` primitives directly (no `react-i18next` or `shared/components/forms/` wrapper yet) | Install `react-i18next` for a single-language Spanish app, or create premature `shared/components/forms/` for 1 feature | Aligns with Constitution §8 (Spanish-only UI), Spec 002 (`HOME_COPY`), and `react-shared`'s 2-feature promotion gate; documented explicitly for code review (`react-conventions`). | FR-8, Constitution §8 |
| D22 | React Query 4xx no-retry predicate | Update `app/src/app/queryClient.ts` `queries.retry` to skip retries on `ApiError` with `400 <= status < 500 && status !== 429` | Leave global `retry: 1` retrying `403` / `404` | Complies with `react-data` ("do not retry 4xx") and eliminates wasted latency before rendering `ChordSheetNotFound`. | FR-14, AC-11 |
| D23 | Numeric text input for optional `Tempo (BPM)` | `<Input type="text" inputMode="numeric" />` validated by Zod integer regex/range `20–300` (empty `""` → `null`) | `<Input type="number" />` | Prevents browsers from silently reporting `value === ""` on invalid entries like `"12e"` (which would save `null` instead of surfacing a validation error). | FR-8, EC-10 |
| D24 | Radix `<Select>` sentinel value for `"Sin tonalidad"` | Use `'none'` as `<SelectItem value="none">` in form and filter selects, mapping `'none'` ↔ `null` at the schema/filter boundary | Pass `value=""` to Radix `<SelectItem>` | Prevents Radix UI runtime crash (`<Select.Item /> must have a value prop that is not an empty string`). | FR-6, FR-8, FR-9 |

---

## 5. RF Coverage Matrix

| Requirement / Gate | Covered by (Modules) | Decisions | Verified by (Tests) |
|--------------------|----------------------|-----------|---------------------|
| **FR-1** (Protected `/chord-sheets/*` routes inside `RootLayout` `max-w-5xl` + `ChordSheetsLayout`) | `protected.router.tsx`, `chordSheets.routes.tsx`, `ChordSheetsLayout.tsx`, `chord-sheets/index.ts`, `RootLayout.tsx` | — | `router.test.tsx`, `chord-sheets.spec.ts` |
| **FR-2** (Home Hero **Hojas de acordes** `<Link>` + `"Disponible"` badge + Spec 002 amendment) | `home.interface.ts`, `homeModules.ts`, `HomeModuleCard.tsx`, `HomePage.tsx`, `specs/002-home-mvp/spec.md` | D15 | `HomePage.test.tsx`, `home.spec.ts`, `chord-sheets.spec.ts` |
| **FR-3** (Firestore `compositions` contract, field rules, leading-space preservation, `type` check, pending timestamps) | `chordSheet.type.ts`, `chordSheet.interface.ts`, `chordSheetConstants.ts`, `chordSheet.schema.ts`, `chordSheet.service.ts` | D1, D11 | `chordSheet.schema.test.ts`, `chordSheet.service.test.ts`, `firestore.rules.test.ts` |
| **FR-4** (Strict owner-only `firestore.rules`, trimmed `name`, update `type` guard, audited `5/5`) | `firestore.rules` | D1, D5, D6 | `firestore.rules.test.ts`, `chord-sheets.spec.ts`, `firebase-security-rules-auditor` |
| **FR-5** (List page `/chord-sheets` — responsive cards, title link, 3-line non-empty preview, Editar/Eliminar, async states) | `ChordSheetsListPage.tsx`, `ChordSheetCard.tsx`, `ChordSheetEmptyState.tsx`, `formatChordSheet.ts`, `chordSheet.queries.ts`, `skeleton.tsx` | D2, D17, D18, D19 | `ChordSheetsListPage.test.tsx`, `formatChordSheet.test.ts`, `chord-sheets.spec.ts` |
| **FR-6** (Name search accent/case-insensitive, key filter incl. `'none'`, 4-mode sort, clearFilters keeping sort, polite count) | `filterAndSortChordSheets.ts`, `ChordSheetToolbar.tsx`, `ChordSheetsListPage.tsx` | D2, D8, D24 | `filterAndSortChordSheets.test.ts`, `ChordSheetsListPage.test.tsx`, `chord-sheets.spec.ts` |
| **FR-7** (URL search params `?q=&key=&sort=` via `nuqs` with `replace` + debounced `q` + fallback recovery) | `app.router.tsx`, `useChordSheetFilters.ts`, `ChordSheetsListPage.tsx` | D8 | `router.test.tsx`, `ChordSheetsListPage.test.tsx`, `chord-sheets.spec.ts` |
| **FR-8** (Create page `/chord-sheets/new`, RHF + Zod, fixed Guitarra, `inputMode="numeric"` BPM, `>=40k` counter, redirect + toast) | `ChordSheetCreatePage.tsx`, `ChordSheetForm.tsx`, `chordSheet.schema.ts`, `chordSheet.mutations.ts`, `input.tsx`, `textarea.tsx`, `select.tsx`, `label.tsx` | D9, D11, D18, D21, D23, D24 | `chordSheet.schema.test.ts`, `ChordSheetForm.test.tsx`, `ChordSheetCreatePage.test.tsx`, `chord-sheets.spec.ts` |
| **FR-9** (Automatic opt-in key detection: pure capo-independent analyzer, `useDeferredValue` inline banner, 3-action submit `AlertDialog`, Edit non-reprompt) | `detectMusicalKey.ts`, `KeyDetectionBanner.tsx`, `KeyDetectionDialog.tsx`, `ChordSheetForm.tsx` | D12, D13, D18, D24 | `detectMusicalKey.test.ts`, `ChordSheetForm.test.tsx`, `chord-sheets.spec.ts` |
| **FR-10** (Read-only Detail page `/chord-sheets/:chordSheetId`, filter-preserving back link, null metadata omitted, same-day edited time, alignment-preserving canvas, network retry) | `ChordSheetDetailPage.tsx`, `formatChordSheet.ts`, `chordSheet.queries.ts` | D7, D8, D16, D19 | `ChordSheetDetailPage.test.tsx`, `chord-sheets.spec.ts` |
| **FR-11** (Edit page `/chord-sheets/:chordSheetId/edit`, eyebrow back link, keyed hydration without `useEffect`, `!isDirty` disabled submit, network retry) | `ChordSheetEditPage.tsx`, `ChordSheetForm.tsx`, `chordSheet.mutations.ts` | D7, D9, D10, D13 | `ChordSheetEditPage.test.tsx`, `chordSheet.mutations.test.ts`, `chord-sheets.spec.ts` |
| **FR-12** (Permanent delete with `AlertDialog` from list & detail + cache cleanup + empty-library transition + toast) | `DeleteChordSheetDialog.tsx`, `ChordSheetsListPage.tsx`, `ChordSheetDetailPage.tsx`, `chordSheet.mutations.ts`, `alert-dialog.tsx` | D17, D18 | `ChordSheetsListPage.test.tsx`, `ChordSheetDetailPage.test.tsx`, `chordSheet.mutations.test.ts`, `chord-sheets.spec.ts` |
| **FR-13** (Unsaved-changes guard via `useBlocker` + synchronous `allowNavigationRef` bypass + `!isAuthenticated` release + `useBeforeUnload`) | `useUnsavedChanges.ts`, `UnsavedChangesDialog.tsx`, `ChordSheetForm.tsx` | D14, D18 | `useUnsavedChanges.test.tsx`, `ChordSheetForm.test.tsx`, `chord-sheets.spec.ts` |
| **FR-14** (Non-enumerable neutral not-found / permission-denied / wrong-type state + `queryClient` 4xx no-retry) | `ChordSheetNotFound.tsx`, `ChordSheetDetailPage.tsx`, `ChordSheetEditPage.tsx`, `firestoreErrors.ts`, `queryClient.ts` | D4, D7, D22 | `queryClient.test.ts`, `firestoreErrors.test.ts`, `ChordSheetDetailPage.test.tsx`, `ChordSheetEditPage.test.tsx`, `chord-sheets.spec.ts` |
| **FR-15** (Normalized `ApiError` + `connectFirestoreEmulator` wiring + dual-port Playwright readiness) | `apiError.interface.ts`, `firestoreErrors.ts`, `client.ts`, `firestore.ts`, `env.ts`, `playwright.config.ts` | D4, D5 | `firebase.client.test.ts`, `firestoreErrors.test.ts`, `chordSheet.service.test.ts`, `chord-sheets.spec.ts` |
| **FR-16** (Shared `SessionProfile.id` promotion gate, zero cross-feature imports) | `session.interface.ts`, `initAuthSession.ts`, `chordSheet.queries.ts` | D3 | `session.store.test.ts`, `initAuthSession.test.ts`, `pnpm lint` + `pnpm typecheck` |
| **FR-17** (Dual `light` / `dark` / `system` theme parity) | All `features/chord-sheets/` UI + `shadcn/ui` primitives | D18 | `ChordSheetsListPage.test.tsx`, `ChordSheetDetailPage.test.tsx`, `chord-sheets.spec.ts` |
| **NFR — WCAG 2.2** (`2.1.2` Tab no trap, `2.4.11` `scroll-mt-20`, `2.5.8` targets, `1.4.10` `320px` reflow, `16px` mobile inputs, `setFocus`, `AlertDialog` trap/Escape/restore) | All `features/chord-sheets/components/` & `pages/` | D13, D14, D15, D16, D18 | `jest-axe` across all page/form tests + `chord-sheets.spec.ts` (`320px` reflow) |
| **NFR — Performance, Coverage & Zero `useEffect`** (CWV, `useDeferredValue`, `< 200KB` initial gzipped JS, lazy chunks, ≥ 90% coverage excl. shadcn, zero new effects) | Lazy `chordSheets.routes.tsx`, `vite.config.ts`, pure utils, keyed Edit mount, `useBlocker`/`useBeforeUnload`, `Skeleton` | D10, D12, D13, D14, D19, D20 | `pnpm test:coverage`, `pnpm build` chunk size inspection + grep audit for zero new `useEffect` |

---

## 6. Test Strategy

All unit and integration tests live under `app/tests/` mirroring `app/src/` (`react-testing`); security rules tests live under `app/tests/rules/`; E2E tests live under `app/tests/e2e/`. Threshold: **≥ 90%** across lines, functions, branches, and statements on all Melodium-authored code (`src/shared/components/shadcn/ui/**` excluded per `D20`).

### 6.1 Unit & Component Tests (Vitest + Testing Library + `jest-axe`)

1. **Pure utilities (`tests/features/chord-sheets/`):**
   - `chordSheet.schema.test.ts`: required/blank `name` (trim-before-max 120) & `content` (`\r\n` → `\n` before 50,000 limit), `'none'` → `null` key, numeric text tempo (`""` → `null`, `"12e"`, `"19"`, `"20"`, `"300"`, `"301"`, `"120.5"`), capo bounds (`-1`, `0`, `12`, `13`), leading-space preservation, exact Spanish error copy.
   - `detectMusicalKey.test.ts`: major keys (`C G Am F`, `G D Em C`, `D A Bm G`), relative minor disambiguation (`Am G C F`, `Em C G D`), harmonic-minor `V`/`V7` (`Am Dm E7 Am`, `Em Am B7 Em`), enharmonic flats (`Bb F Gm Eb` → `A#`, `Eb Ab Bb` → `D#`), Unicode symbols (`B°`, `F♯m`, `B♭`, `Bm7(b5)`, `G(add9)`), section headers/separators (`[Verso]`, `Intro: Am - G - C - F`), slash chords (`G/B`, `D/F#`), 2-chord minimal (`Am G`), insufficient chords (`< 2` → `null`), lyric false-positive guards (`"A veces miro al cielo\nE imagino el mar\nAm I dreaming?"`), Latin chords (`Do Sol Lam`), lowercase (`am g c`), ChordPro inline (`[Am]Letra`), low-confidence sequences → `null`, deterministic tie-breaking.
   - `filterAndSortChordSheets.test.ts`: accent/case-insensitive search, key filter (`all`, `none`, specific key), duplicate names, all 4 sort modes (`created-desc`, `created-asc`, `name-asc`, `name-desc`) with Spanish collation and tie-breakers.
   - `formatChordSheet.test.ts`: instrument label, capo labels (`0` → `"Sin capo"`, `1..12` → `"Traste N"`), BPM formatting, Spanish short dates (no trailing period), same-day (`HH:mm`) vs different-day edited label, first 3 non-empty lines preview preserving indentation.
2. **Shared, app & data layer (`tests/shared/`, `tests/app/`, `tests/features/chord-sheets/`):**
   - `firestoreErrors.test.ts`: verifies mapping of `permission-denied`, `not-found`, `unauthenticated`, `unavailable`, `invalid-argument`, and unknown errors into `ApiError`.
   - `queryClient.test.ts`: verifies 4xx `ApiError`s (`400`, `403`, `404`) do not retry while transient errors (`503`, `0`, `429`) retry once.
   - `chordSheet.service.test.ts`: verifies Firestore query filters (`authorId`, `type`), `type === 'chord-sheet'` and author verification on `getById`, `serverTimestamps: 'estimate'` pending snapshot safety, create/update payloads (`serverTimestamp()`), delete, and `ApiError` normalization.
   - `chordSheet.queries.test.ts` & `chordSheet.mutations.test.ts`: verifies query keys, `enabled` gating on `authorId`, and cache invalidation/removal on create, update, and delete.
3. **Hooks, components & pages (`tests/features/chord-sheets/`):**
   - `useUnsavedChanges.test.tsx`: blocking on dirty navigation, reset/proceed callbacks, synchronous `bypassNextNavigation()` preventing post-save race, disabled while submitting or `!isAuthenticated`, `useBeforeUnload` registration.
   - `ChordSheetForm.test.tsx`: exact Spanish validation messages, `setFocus` on first invalid field, `inputMode="numeric"` BPM rejection of `"12e"`, `>= 40,000` char counter, leading-space preservation, standard `Tab` movement, inline key detection (`Aplicar` / `Ignorar` without dirtying / auto-reset on new detected key / capo-independent), submit-time key dialog (`Usar <Key> y guardar` / `Guardar sin tonalidad` / `Cancelar` & `Escape`), Edit non-reprompt when `content` untouched on `key: null` sheet, Edit `!isDirty` disabled submit, explicit key untouched, double-submit disabled state, `jest-axe` zero violations.
   - `ChordSheetsListPage.test.tsx`, `ChordSheetDetailPage.test.tsx`, `ChordSheetCreatePage.test.tsx`, `ChordSheetEditPage.test.tsx`: full loading / empty / transient error + retry / not-found / success coverage, URL search param sync (`q`, `key=none`, `sort`) & invalid param fallback, `"Limpiar filtros"` keeping `sort`, filter-preserving back link, deleting last item while filtered → empty-library state, concurrent-delete `404` on Edit save, keyed Edit hydration, `jest-axe` zero violations.
4. **Regression updates (`tests/shared/`, `tests/app/`, `tests/features/auth/`, `tests/features/home/`):**
   - Update `SessionProfile` fixtures with `id`; update `HomePage.test.tsx` for `<Link to="/chord-sheets">` + `"Disponible"`; update `router.test.tsx` for `/chord-sheets/*` auth protection, `NuqsAdapter`, `/chord-sheets/new/edit`, and `/chord-sheets/foo/bar`.

### 6.2 Firestore Security Rules Tests (`tests/rules/firestore.rules.test.ts`)

Run via `firebase emulators:exec --only firestore --project melodium-development "vitest run --config vitest.rules.config.ts"`:
- Denies all unauthenticated reads/writes on `compositions` and any other path.
- Allows author to create, get, list (owner-scoped), update, and delete valid `chord-sheet` documents.
- Denies User B from reading (get or list), updating, or deleting User A's documents.
- Denies author spoofing (`authorId != auth.uid`) on create.
- Denies modifying immutable fields (`authorId`, `type`, `createdAt`) and updating non-`chord-sheet` documents on update.
- Denies invalid schema/type/enum/size payloads (missing/extra fields, untrimmed `name`, blank `name`/`content`, `name > 120`, `content > 50,000`, invalid `instrument`/`type`/`key`, float or out-of-range `tempo`/`capo`, forged timestamps) identically on **both** create and update.

### 6.3 E2E Tests (Playwright + Firebase Auth & Firestore Emulators)

1. **`tests/e2e/home.spec.ts` (Modify):** Verify **Hojas de acordes** Hero card displays `"Disponible"` and navigates to `/chord-sheets`, while the other 4 upcoming cards retain Spec 002 toast behavior.
2. **`tests/e2e/chord-sheets.spec.ts` (New):**
   - **Empty library → Create → Detail → Edit → Delete:** Full CRUD round-trip verifying Spanish toasts, metadata display (null omitted, same-day edited time), preserved leading whitespace in monospace content, Edit `"Guardar cambios"` disabled until dirty, zero false unsaved-changes prompt after save, and confirmation dialog delete from both list and detail.
   - **Automatic key detection flows:** (a) accept inline suggestion (`Aplicar Am`), (b) leave unselected and accept via submit dialog (`Usar G y guardar`), (c) decline via `Guardar sin tonalidad`, (d) cancel dialog via `Cancelar` / `Escape` returning to form, (e) Edit title on `key: null` sheet saves without re-prompting, (f) lyric-only content saves directly without prompting.
   - **Filters, sort, URL persistence & filter-preserving back link:** Accent-insensitive search (`"cancion"` matches `"Canción"`), key filter including `"Sin tonalidad"`, all 4 sort modes, `"Limpiar filtros"` keeping `sort`, reload preserving `?q=&key=&sort=`, and Detail `"Volver a hojas de acordes"` restoring active list query params.
   - **Unsaved-changes guard:** Modify form → click Back / `"Cancelar"` → verify dialog blocks → `"Seguir editando"` preserves input → `"Salir sin guardar"` leaves.
   - **Cross-user isolation (Security E2E):** User A creates a chord sheet → signs out → User B signs in → `/chord-sheets` shows empty state (never User A's sheet) and visiting User A's `/chord-sheets/<userASheetId>` & `/edit` renders the neutral not-found screen.
   - **Theme & `320px` responsive check:** Verify light/dark parity and zero page-level horizontal overflow on mobile with wide chord lines.

### 6.4 Quality, Security & Performance Gates (Constitution §3–§7)

- `cd app && pnpm typecheck` (`tsc -b`) — 0 errors.
- `cd app && pnpm lint` (`oxlint`) — 0 warnings/errors.
- `cd app && pnpm test:coverage` — 100% pass, ≥ 90% coverage across lines, functions, branches, statements (excluding third-party `src/shared/components/shadcn/ui/**`).
- `cd app && pnpm test:rules` (against Firestore Emulator) — 100% pass.
- `cd app && pnpm e2e` (against Auth + Firestore Emulators + production preview build) — 100% pass (`login.spec.ts`, `home.spec.ts`, `chord-sheets.spec.ts`).
- `cd app && pnpm build` — verify initial JS bundle `< 200KB` gzipped and lazy chunks for all 4 Chord Sheets pages + `ChordSheetsLayout`.
- Architecture, governance, effect & security audits: zero new `useEffect`/`useLayoutEffect`/`useInsertionEffect`/`useEffectEvent` hooks; zero cross-feature imports; `specs/002-home-mvp/spec.md` amended; `firebase-security-rules-auditor` score `5/5 (Secure)`.

---

## 7. Files to Create / Modify

### Create
- **Config:** `app/vitest.rules.config.ts`
- **Shared:** `app/src/shared/interfaces/apiError.interface.ts`, `app/src/shared/apis/firebase/firestore.ts`, `app/src/shared/apis/firebase/firestoreErrors.ts`, `app/src/shared/components/shadcn/ui/{alert-dialog,input,label,select,skeleton,textarea}.tsx`
- **Feature `chord-sheets`:** `app/src/features/chord-sheets/index.ts`, `routes/chordSheets.routes.tsx`, `layouts/ChordSheetsLayout.tsx`, `types/{chordSheet.type.ts,chordSheet.form.type.ts}`, `interfaces/chordSheet.interface.ts`, `utils/{chordSheetConstants.ts,chordSheet.schema.ts,detectMusicalKey.ts,filterAndSortChordSheets.ts,formatChordSheet.ts}`, `apis/services/chordSheet.service.ts`, `apis/queries/chordSheet.queries.ts`, `apis/mutations/chordSheet.mutations.ts`, `hooks/{useChordSheetFilters.ts,useUnsavedChanges.ts}`, `components/{ChordSheetToolbar,ChordSheetCard,ChordSheetEmptyState,ChordSheetForm,KeyDetectionBanner,KeyDetectionDialog,DeleteChordSheetDialog,UnsavedChangesDialog,ChordSheetNotFound}.tsx`, `pages/{ChordSheetsListPage,ChordSheetCreatePage,ChordSheetDetailPage,ChordSheetEditPage}.tsx`
- **Tests:** `app/tests/app/queryClient.test.ts`, `app/tests/shared/firestoreErrors.test.ts`, `app/tests/features/chord-sheets/{chordSheet.schema,detectMusicalKey,filterAndSortChordSheets,formatChordSheet,chordSheet.service,chordSheet.queries,chordSheet.mutations}.test.ts`, `app/tests/features/chord-sheets/{useUnsavedChanges,ChordSheetForm,ChordSheetsListPage,ChordSheetDetailPage,ChordSheetCreatePage,ChordSheetEditPage}.test.tsx`, `app/tests/rules/firestore.rules.test.ts`, `app/tests/e2e/chord-sheets.spec.ts`

### Modify
- **Root / Specs / Config:** `firestore.rules`, `specs/002-home-mvp/spec.md`, `app/.env.example`, `app/package.json`, `app/tsconfig.test.json`, `app/vite.config.ts`, `app/playwright.config.ts`
- **App / Routes:** `app/src/app/queryClient.ts`, `app/src/routes/app.router.tsx`, `app/src/routes/protected.router.tsx`
- **Shared:** `app/src/shared/config/env.ts`, `app/src/shared/interfaces/session.interface.ts`, `app/src/shared/apis/firebase/client.ts`
- **Features:** `app/src/features/auth/utils/initAuthSession.ts`, `app/src/features/home/interfaces/home.interface.ts`, `app/src/features/home/utils/homeModules.ts`, `app/src/features/home/components/HomeModuleCard.tsx`, `app/src/features/home/pages/HomePage.tsx`
- **Tests:** `app/tests/setup.ts`, `app/tests/shared/firebase.client.test.ts`, `app/tests/shared/session.store.test.ts`, `app/tests/app/router.test.tsx`, `app/tests/features/auth/initAuthSession.test.ts`, `app/tests/features/home/{HomeAccountCard,HomePage}.test.tsx`, `app/tests/e2e/home.spec.ts`

### Unchanged (explicitly verified)
- `app/src/app/App.tsx`, `app/src/app/bootstrap.ts`, `app/src/app/layouts/RootLayout.tsx`
- `app/src/features/home/index.ts`, `app/src/features/home/routes/home.routes.tsx`
- `app/src/features/auth/index.ts`, `app/src/features/auth/stores/auth.store.ts`
