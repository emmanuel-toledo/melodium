# Spec 003 — Chord Sheets CRUD MVP

**Status:** Draft
**Version:** 1.1.0
**Supersedes:** Spec 002 `FR-5`, `FR-6`, `FR-7`, `AC-4`, `AC-5` for the **Hojas de acordes** Hero card only (activates navigation to `/chord-sheets` with `"Disponible"` badge; the other 4 upcoming cards remain unchanged; `specs/002-home-mvp/spec.md` will be amended in lockstep per Constitution §4).

## 1. Overview & Goal
Deliver Melodium's first functional musical module: an authenticated,
owner-isolated CRUD for guitar **Hojas de acordes** (chord sheets) backed by
Cloud Firestore. Authenticated musicians navigate from the Home Bento Grid (or
directly via `/chord-sheets`) to browse, search, filter, sort, create, read,
edit, and permanently delete their own chord sheets.

Documents live in a unified Firestore `compositions` collection tagged with
`type: 'chord-sheet'` so the upcoming **Mis composiciones** hub can aggregate
chord sheets, tablatures, and sheet music without a schema migration. Strict
author ownership (`authorId == request.auth.uid`) is enforced in both client
queries and audited Firestore Security Rules.

When a musician creates or edits a chord sheet without selecting a musical key
(`"Sin tonalidad"`), Melodium evaluates the written chords in the sheet's
content purely on the client, suggests the detected key (from the 24-key
American cipher catalog), and applies it only if the user explicitly opts in.

## 2. User Stories
- As an authenticated musician on Home (`/`), I can click the **Hojas de
  acordes** Hero card to open `/chord-sheets` and start managing my songs.
- As an authenticated musician on `/chord-sheets`, I see only the chord sheets
  that I authored, and I can search them by name (ignoring accents/case),
  filter by musical key (including `"Sin tonalidad"`), and sort by creation
  date (newest/oldest) or name (A–Z / Z–A), with my filters preserved in the
  URL and when returning from a sheet's detail view.
- As a guitarist, I can create a new chord sheet with name (duplicates allowed
  for alternate arrangements), instrument (Guitarra), optional musical key,
  optional tempo (BPM), optional capo fret, and monospace content whose spacing
  and line breaks stay intact so chords remain aligned over lyrics.
- As a musician who leaves the musical key blank, I want Melodium to analyze
  the written chords in my content, tell me which key it detected, and let me
  decide whether to apply it, keep the sheet without a key, or cancel to keep
  editing.
- As a musician, I can open a clean read-only detail page to consult my chord
  sheet comfortably while playing, and jump to edit or delete it when needed.
- As a musician, I can edit an existing chord sheet safely (with an
  unsaved-changes warning if I navigate away mid-edit) or permanently delete a
  chord sheet after confirming its title in a dialog.
- As an authenticated user, my chord sheets are strictly private: no other user
  can list, view, edit, or delete my compositions, even by guessing a document
  ID.

## 3. Functional Requirements
- **FR-1 (Protected route tree & feature layout):** Add a protected feature
  route tree under `/chord-sheets` registered in `protected.router.tsx`
  (`RequireAuth`), rendering inside the existing `RootLayout` (`max-w-5xl`,
  sticky header, `ThemeToggle`, skip link, `<main>`, footer preserved
  untouched):
  - `/chord-sheets` — List page (`ChordSheetsListPage`)
  - `/chord-sheets/new` — Create page (`ChordSheetCreatePage`)
  - `/chord-sheets/:chordSheetId` — Read-only detail page (`ChordSheetDetailPage`)
  - `/chord-sheets/:chordSheetId/edit` — Edit page (`ChordSheetEditPage`)
  All four pages are lazy-loaded in `features/chord-sheets/routes/chordSheets.routes.tsx`,
  nested under `ChordSheetsLayout` (which owns `<Suspense>` and `<Outlet />`)
  with `errorElement: <RouteErrorBoundary />`.
- **FR-2 (Home Hero card activation & Spec 002 amendment):** Update the
  **Hojas de acordes** Hero card in `features/home` (`home.interface.ts`,
  `homeModules.ts`, `HomeModuleCard.tsx`, `HomePage.tsx`):
  - Model `HomeModuleItem` as a clean discriminated union (navigable module
    with `to: string` vs upcoming module with `toastId` + `toastMessage`),
    removing the obsolete `"próximo lanzamiento"` toast copy from
    `chord-sheets`.
  - Badge changes from `"Próximo lanzamiento"` to `"Disponible"`.
  - Renders as a semantic React Router `<Link to="/chord-sheets">` (native
    `<a>` containing phrasing `<span>` children only, preserving the filled
    brand violet gradient, white text, `"Am · G · C · F"` `aria-hidden="true"`
    motif, subtle `ArrowRight` affordance, and WCAG 2.2 target/focus styles).
  - While `signingOut === true`, disables interaction safely
    (`aria-disabled="true"`, `tabIndex={-1}`, click prevented, reduced opacity).
  - The other 4 upcoming module cards (`Mis composiciones`, `Repertorios`,
    `Tablaturas`, `Partituras`) continue to render as `<button>` controls firing
    their Spec 002 Sonner toasts with no navigation.
  - Amend `specs/002-home-mvp/spec.md` (`FR-5`, `FR-6`, `FR-7`, `AC-4`, `AC-5`)
    to record that **Hojas de acordes** was superseded by Spec
    `003-chord-sheets-mvp` (Constitution §4).
- **FR-3 (Firestore `compositions` data contract & field rules):** Persist
  chord sheets in Cloud Firestore collection `compositions/{compositionId}`
  with the exact 10 fields below:
  - `type`: `'chord-sheet'` (literal discriminator; immutable after create).
  - `authorId`: `string` (authenticated user's `uid`; immutable after create).
  - `name`: `string` (required; trimmed before validation and save; `1–120`
    characters after trim; must contain at least one non-whitespace character;
    duplicate names by the same author are allowed).
  - `instrument`: `'guitar'` (fixed canonical value in v1; displayed in UI as
    `"Guitarra"`).
  - `key`: `MusicalKey | null` (optional; `null` when unselected; American
    cipher catalog of 24 canonical sharp-notation keys: 12 major `C`, `C#`, `D`,
    `D#`, `E`, `F`, `F#`, `G`, `G#`, `A`, `A#`, `B` and 12 minor `Cm`, `C#m`,
    `Dm`, `D#m`, `Em`, `Fm`, `F#m`, `Gm`, `G#m`, `Am`, `A#m`, `Bm`).
  - `tempo`: `number | null` (optional integer BPM; `null` when omitted; valid
    range `20–300`).
  - `capo`: `number` (optional in UX, defaults to `0`; integer `0–12`, where
    `0` displays as `"Sin capo"` and `1–12` display as `"Traste 1"` …
    `"Traste 12"`).
  - `content`: `string` (required; normalized `\r\n` → `\n` before length check
    and save; `1–50,000` characters; must contain at least one non-whitespace
    character; **never strips leading spaces or indentation** so manual
    chord-over-lyric alignment on line 1 and all subsequent lines is preserved
    verbatim).
  - `createdAt`: Firestore `Timestamp` written with `serverTimestamp()` on
    create; immutable on update.
  - `updatedAt`: Firestore `Timestamp` written with `serverTimestamp()` on
    create and update.
  - Service reads must handle pending local cache timestamps safely
    (`snap.data({ serverTimestamps: 'estimate' })` with fallback `Date`) and
    verify `data.type === 'chord-sheet' && data.authorId === authorId` on
    single-document fetches (`getChordSheetById`) so future non-chord-sheet
    compositions in the unified collection are never misread.
- **FR-4 (Strict owner-only Firestore Security Rules):** Replace the Spec 001
  permissive baseline (`match /{document=**}`) in `firestore.rules` with
  explicit default-deny plus strict `match /compositions/{compositionId}` rules
  audited per `firebase-security-rules-auditor`:
  - `read` (`get` + `list`): `request.auth != null && resource.data.authorId == request.auth.uid`.
  - `create`: `request.auth != null`, `request.resource.data.authorId == request.auth.uid`,
    exact 10-field whitelist (`keys().hasOnly(...) && keys().hasAll(...)`),
    shared `isValidChordSheet(data)` type/enum/size validator (`type == 'chord-sheet'`,
    `instrument == 'guitar'`, `name` trimmed `1–120` non-blank with
    `data.name == data.name.trim()`, `key` null or in 24-key enum, `tempo` null
    or int `20–300`, `capo` int `0–12`, `content` `1–50,000` non-blank), and
    `createdAt == request.time && updatedAt == request.time`.
  - `update`: `request.auth != null && resource.data.authorId == request.auth.uid && resource.data.type == 'chord-sheet'`,
    immutable guards (`authorId`, `type`, `createdAt` unchanged), the **exact
    same** `isValidChordSheet(request.resource.data)` validator (eliminating
    create/update drift), and `request.resource.data.updatedAt == request.time`.
  - `delete`: `request.auth != null && resource.data.authorId == request.auth.uid`.
- **FR-5 (List page `/chord-sheets`):**
  - Fetches only the authenticated user's chord sheets
    (`where('authorId', '==', authorId)` and `where('type', '==', 'chord-sheet')`)
    via React Query (`useChordSheets`).
  - Header displays a `"Volver al inicio"` link (`/`), `<h1>Hojas de acordes</h1>`,
    concise subtitle/count, and primary CTA link `"Nueva hoja de acordes"`
    (`/chord-sheets/new`).
  - Renders chord sheets in a responsive card grid (`1` col mobile, `2` cols
    `sm`, `3` cols `lg`). Each card shows:
    - Composition `name` as the single detail `<Link>` to `/chord-sheets/:id`
      (passing current `location.search` in router state so Detail can return
      with filters preserved; wraps cleanly on long unbreakable titles; no
      redundant `"Ver"` link).
    - Metadata badges: `"Guitarra"`, `key` (when non-null), `"<tempo> BPM"`
      (when non-null), and `"Capo traste <capo>"` (when `capo > 0`).
    - Compact monospace preview snippet displaying the **first 3 non-empty
      lines** of `content` (skipping leading blank lines, preserving leading
      indentation within each line, `aria-hidden="true"`, truncating cleanly).
    - Creation date formatted in Spanish short format via
      `Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' })`
      with any trailing period stripped from abbreviated months (e.g.,
      `"30 nov 2026"`).
    - Accessible footer actions: `"Editar"` (link to
      `/chord-sheets/:id/edit`, passing current `location.search` in state) and
      `"Eliminar"` (button opening the confirmation dialog).
  - Handles all async states:
    - **Loading:** Accessible skeleton grid (`aria-busy="true"`).
    - **Empty library (total sheets `=== 0`, regardless of active URL filters):**
      `"Aún no tienes hojas de acordes"` with primary CTA
      `"Crear mi primera hoja de acordes"` (`/chord-sheets/new`).
    - **Empty filtered results (total sheets `> 0`, filtered `=== 0`):**
      `"No encontramos hojas de acordes con esos filtros"` with
      `"Limpiar filtros"` button.
    - **Error:** Accessible error `Alert` (`"No pudimos cargar tus hojas de acordes."`)
      with `"Reintentar"` button calling `refetch()`.
- **FR-6 (Filtering & sorting):**
  - **Search by name:** Text input (`type="search"`, placeholder
    `"Buscar por nombre…"`), matching `name` via case-insensitive and
    diacritic/accent-insensitive substring matching (e.g., `"cancion"` matches
    `"Canción de Otoño"`), with a clear button when non-empty.
  - **Filter by musical key:** Select dropdown (`"Tonalidad"`) offering:
    - `"Todas las tonalidades"` (`'all'`) — shows all sheets regardless of key
    - `"Sin tonalidad"` (`'none'`) — shows only sheets where `key === null`
    - Grouped `"Mayores"` (`C`–`B`) and `"Menores"` (`Cm`–`Bm`) — shows only
      sheets matching that exact key.
  - **Sort order:** Select dropdown (`"Ordenar por"`) supporting all 4 modes:
    - `created-desc` *(default)* — `"Más recientes primero"` (creation date descending)
    - `created-asc` — `"Más antiguas primero"` (creation date ascending)
    - `name-asc` — `"Nombre (A–Z)"` (Spanish locale collation ascending)
    - `name-desc` — `"Nombre (Z–A)"` (Spanish locale collation descending)
    Ties break deterministically (secondary sort by `createdAt` desc, then `id` asc).
  - Provide a `"Limpiar filtros"` button whenever `q` or `key` is active;
    clicking it resets **only `q` (`""`) and `key` (`"all"`)**, preserving the
    user's selected `sort`. Announce the visible result count in a polite
    `aria-live="polite"` region.
- **FR-7 (URL as source of truth for filters & sort):** Synchronize `q`, `key`,
  and `sort` with URL search parameters via `nuqs` (`NuqsAdapter` wrapping
  `<RootLayout />` in `app.router.tsx`), using `history: 'replace'` and
  debounced URL updates (`limitUrlUpdates: debounce(200)`) for `q` so rapid
  typing never pollutes browser history or hits browser `replaceState` rate
  limits. Omit default values (`q=""`, `key="all"`, `sort="created-desc"`) for
  clean URLs. Preserve state across browser reload and back/forward navigation;
  invalid or tampered query params (e.g. `?key=INVALID&sort=bogus`) fall back
  silently to defaults without error.
- **FR-8 (Create page `/chord-sheets/new`):**
  - Renders `"Volver a hojas de acordes"` link (`/chord-sheets`),
    `<h1>Nueva hoja de acordes</h1>`, and `<ChordSheetForm mode="create" />`
    (`react-hook-form` + `Zod` via `zodResolver`).
  - Inputs reuse `shadcn/ui` primitives:
    1. **Nombre** *(required)* — `<Input />`, placeholder `"Ej. Lamento Boliviano"`,
       max 120 chars after trim.
    2. **Instrumento** *(fixed `'guitar'`)* — `<Select>` pre-selected to
       `"Guitarra"` (`'guitar'`), disabled with helper text
       `"Más instrumentos próximamente"`.
    3. **Tonalidad** *(optional)* — `<Select>` using sentinel value `'none'`
       for `"Sin tonalidad"` (never `value=""`, preventing Radix Select runtime
       errors) + grouped `"Mayores"` (`C`–`B`) and `"Menores"` (`Cm`–`Bm`).
    4. **Tempo (BPM)** *(optional)* — `<Input type="text" inputMode="numeric" />`
       (avoids `<input type="number">` silent empty-string quirk on invalid
       strings like `"12e"`), placeholder `"Ej. 120"`, suffix/hint `"BPM"`.
    5. **Capotraste** *(optional, default `'0'`)* — `<Select>` with `"Sin capo"`
       (`'0'`) and `"Traste 1"` (`'1'`) … `"Traste 12"` (`'12'`).
    6. **Contenido** *(required)* — monospace `<Textarea />` (`spellCheck={false}`,
       `min-h-72`, whitespace preserved, standard `Tab` focus behavior per
       WCAG 2.2 `2.1.2` with no keyboard trap; live character counter shown once
       length reaches `>= 40,000` chars, e.g. `"42,150 / 50,000 caracteres"`).
  - Exact Spanish inline validation messages:
    - Name blank: `"El nombre es obligatorio."`
    - Name > 120 chars: `"El nombre no puede superar los 120 caracteres."`
    - Tempo non-integer or outside `20–300`: `"Ingresa un tempo entero entre 20 y 300 BPM."`
    - Capo invalid: `"Selecciona un traste válido (0 a 12)."`
    - Content blank: `"El contenido es obligatorio."`
    - Content > 50,000 chars: `"El contenido no puede superar los 50,000 caracteres."`
  - Submit button `"Guardar hoja de acordes"` disables with `<Spinner />` and
    `"Guardando…"` while pending (preventing double submit).
  - On success: bypasses the unsaved-changes blocker synchronously via ref,
    resets dirty state, invalidates list query, navigates to
    `/chord-sheets/:newId`, and fires Sonner success toast
    `"Hoja de acordes creada."`.
  - On failure: keeps user input intact, displays Spanish error toast
    `"No se pudo guardar la hoja de acordes. Intenta de nuevo."`, and keeps the
    unsaved-changes guard active.
- **FR-9 (Automatic opt-in musical key detection when `Tonalidad` is unset):**
  - Whenever `Tonalidad` is unselected (`'none'` / `"Sin tonalidad"`), a pure
    client-side analyzer (`detectMusicalKey(content)`) evaluates the **written
    chord shapes** in `content` (ignoring `capo`, e.g., `G · D · Em · C` with
    Capo 2 detects `G`) without `useEffect` or external dependencies:
    - Extracts American-notation chord symbols (case-sensitive root `[A-G]`,
      supporting `#`/`b`/`♯`/`♭`, standard qualities/extensions including
      `m`, `maj7`, `dim`, `°`, `aug`, `sus2`, `sus4`, `add9`, `7`, `(b5)`,
      `(add9)`, and slash basses `/G`) only from chord-dominant lines (ignoring
      normal Spanish/English lyric lines such as `"A veces pienso en ti"` or
      `"E imagino el mar"`, Latin chords like `Do Sol Lam`, and ChordPro inline
      bracket lines), strips common section tags (`[Verso]`, `[Coro]`, `Intro:`)
      and separators (`-`, `|`, `·`, `(x2)`), and normalizes enharmonic flats
      (`Bb → A#`, `Db → C#`, `Eb → D#`, `Gb → F#`, `Ab → G#`, `Cb → B`,
      `Fb → E`, `E# → F`, `B# → C`) to the canonical 24-key sharp catalog.
    - Scores all 24 candidate keys using diatonic harmony weights, harmonic-minor
      dominant `V`/`V7` weighting (distinguishing relative minor from major, e.g.
      `E7 → Am` vs `C`), and first-chord / last-chord tonic cadence bonuses
      (`Am · G · C · F` → `Am`; `C · G · Am · F` → `C`).
    - Applies a confidence gate: requires at least `2` extracted chord
      occurrences, at least `50%` diatonic fit, and positive winning score;
      otherwise returns `null`.
    - Live render evaluation defers `watchedContent` via React 19
      `useDeferredValue` to protect `INP < 200ms` on large (`50,000`-char)
      sheets; submit evaluation runs exact `detectMusicalKey(values.content)`
      synchronously in `onSubmit`.
  - **Inline suggestion:** When `Tonalidad` is `'none'`, `detectedKey !== null`,
    and `dismissedKey !== detectedKey`, renders an accessible `aria-live="polite"`
    callout directly below the `Tonalidad` field:
    - Message: `"Tonalidad detectada: <Key>"`
    - Primary action: `"Aplicar <Key>"` (sets `key` to `detectedKey` via
      `setValue(..., { shouldDirty: true, shouldValidate: true })`, hiding the
      callout immediately).
    - Dismiss action: `"Ignorar"` (sets `dismissedKey = detectedKey` without
      marking the form dirty; resets automatically without `useEffect` if
      subsequent edits yield a different detected key).
  - **Submit-time confirmation (`KeyDetectionDialog`):**
    - Triggers on submit when `Tonalidad` is still `'none'`,
      `detectedKey !== null`, `dismissedKey !== detectedKey`, AND **either**:
      - `mode === 'create'`, OR
      - `mode === 'edit'` AND (`dirtyFields.content === true` OR the sheet
        originally had a non-null `key` that the user cleared to `'none'`).
      *(In Edit mode, if a sheet was already saved with `key: null` and the user
      did NOT edit `content`—e.g. only fixed a typo in `name`—the inline banner
      remains available, but submitting does NOT re-open the confirmation
      dialog.)*
    - Dialog content:
      - Title: `"Tonalidad detectada: <Key>"`
      - Description: `"Detectamos que tu hoja de acordes está en <Key>. ¿Deseas asignar esta tonalidad antes de guardar?"`
      - Actions:
        1. `"Usar <Key> y guardar"` (applies `detectedKey` and runs the
           create/update mutation).
        2. `"Guardar sin tonalidad"` (runs the mutation with `key: null`).
        3. `"Cancelar"` (also triggered by pressing `Escape`, closing the dialog
           and returning focus to the form without saving).
  - **Non-intrusive guarantee:** Never overwrites or prompts when the user has
    explicitly chosen a key; stays completely silent when `detectMusicalKey`
    returns `null` or when the user already clicked `"Ignorar"`.
- **FR-10 (Read-only Detail page `/chord-sheets/:chordSheetId`):**
  - Fetches the document via React Query (`useChordSheet`).
  - Handles all async states:
    - **Loading:** Accessible skeleton (`aria-busy="true"`).
    - **Not found / unauthorized (`status === 403 || status === 404`):**
      Neutral `ChordSheetNotFound` (`FR-14`).
    - **Transient network/server error (`status === 0 || status >= 500`):**
      Accessible error `Alert` (`"No pudimos cargar esta hoja de acordes."`)
      with `"Reintentar"` button calling `refetch()`.
  - Renders top bar with `"Volver a hojas de acordes"` link (preserving prior
    list search string from navigation state when present, otherwise
    `/chord-sheets`) and action controls `"Editar"` (link to
    `/chord-sheets/:chordSheetId/edit`, forwarding list state) and `"Eliminar"`
    (button opening the confirmation `AlertDialog`).
  - Displays `<h1>` composition `name` (`break-words` safe at `320px`), Spanish
    creation date (`"Creada el 30 nov 2026"`) and, when
    `updatedAt.getTime() > createdAt.getTime()`, edited timestamp
    (`"Editada el <fecha>"` if on a different local calendar day, or
    `"Editada el <fecha>, HH:mm"` if edited on the same local calendar day).
  - Clean metadata strip displays `"Guitarra"`, Capotraste (`"Sin capo"` or
    `"Traste N"`), and **omits** `Tonalidad` and `Tempo` chips whenever they are
    `null` (no empty placeholders or gaps).
  - Read-only monospace chord sheet canvas (`<pre>` with
    `font-mono whitespace-pre overflow-x-auto`, `tabIndex={0}`,
    `aria-label="Contenido de la hoja de acordes"`) preserving exact
    chord-over-lyric alignment on every viewport without causing page-level
    horizontal overflow.
- **FR-11 (Edit page `/chord-sheets/:chordSheetId/edit`):**
  - Fetches the existing chord sheet via `useChordSheet`; renders skeleton while
    loading, neutral `ChordSheetNotFound` on `403`/`404` (`FR-14`), and
    accessible error `Alert` with `"Reintentar"` on transient network/server
    errors (`status === 0 || status >= 500`).
  - Renders eyebrow back link `"Volver al detalle"` (`/chord-sheets/:chordSheetId`),
    heading `<h1>Editar hoja de acordes</h1>`, and—once loaded—mounts
    `<ChordSheetForm key={chordSheet.id} mode="edit" defaultValues={toFormValues(chordSheet)} />`
    (zero `useEffect` hydration), with submit button `"Guardar cambios"`
    (**disabled while `!formState.isDirty || isPending`**) and `"Cancelar"` link
    back to `/chord-sheets/:chordSheetId`.
  - Supports `FR-9` automatic key detection per the Edit rules above.
  - On success: bypasses the unsaved-changes blocker synchronously via ref,
    resets dirty state, invalidates list and detail queries, navigates to
    `/chord-sheets/:chordSheetId` (forwarding list state), and shows Sonner
    success toast `"Cambios guardados."`.
  - On failure (including `not-found` if deleted concurrently in another tab):
    keeps form input intact, shows Spanish error toast
    (`"Esta hoja de acordes ya no existe."` for `404`, or
    `"No se pudo guardar la hoja de acordes. Intenta de nuevo."`), and keeps the
    unsaved-changes guard active.
- **FR-12 (Permanent delete with confirmation):**
  - Available from both each card on `/chord-sheets` and the header bar on
    `/chord-sheets/:chordSheetId`.
  - Clicking `"Eliminar"` opens an accessible `shadcn/ui` `AlertDialog`:
    - Title: `"¿Eliminar «<Nombre>»?"`
    - Description: `"Esta acción eliminará permanentemente esta hoja de acordes y no se puede deshacer."`
    - Actions: `"Cancelar"` and destructive `"Eliminar"` (switches to
      `"Eliminando…"` with `<Spinner />` and disables both buttons while
      `isPending === true`).
  - On success: invalidates list queries, removes detail query from cache,
    navigates to `/chord-sheets` (preserving list search params when available)
    if triggered from the detail page, and displays Sonner success toast
    `"Hoja de acordes eliminada."`.
  - On failure: keeps dialog/item intact and shows Sonner error toast
    `"No se pudo eliminar la hoja de acordes. Intenta de nuevo."`.
- **FR-13 (Unsaved-changes guard):**
  - Active on Create and Edit pages whenever
    `isAuthenticated && formState.isDirty && !isPending` (explicitly disabled if
    session expires so `RequireAuth` redirects to `/login` cleanly without
    blocking).
  - Internal navigation blocked via React Router `useBlocker` (checking a
    synchronous `allowNavigationRef` so post-save `navigate()` never races with
    React 19 batched `reset()`), displaying an accessible `AlertDialog`:
    - Title: `"Tienes cambios sin guardar"`
    - Description: `"Si sales ahora, perderás los cambios realizados en esta hoja de acordes."`
    - Actions: `"Seguir editando"` (`blocker.reset()`) and `"Salir sin guardar"`
      (`blocker.proceed()`).
  - Browser close/reload guarded via React Router `useBeforeUnload` (zero raw
    `useEffect`).
  - Disabled automatically while submitting and after successful save;
    re-enabled if the mutation fails.
- **FR-14 (Non-enumerable not-found / unauthorized handling):**
  - On `/chord-sheets/:chordSheetId` and `/chord-sheets/:chordSheetId/edit`,
    both non-existent document IDs (`not-found` / `404`), documents of another
    `type`, and documents belonging to another user (`permission-denied` / `403`
    from Firestore Rules) render the exact same neutral Spanish state
    (`"No encontramos esta hoja de acordes o no tienes permiso para verla."`)
    with a `"Volver a hojas de acordes"` link, preventing ID enumeration.
  - React Query's global `retry` policy in `app/src/app/queryClient.ts` is
    updated to **skip retries on `4xx` `ApiError` responses** (except `429`),
    complying with `react-data` and avoiding delayed error renders on `403`/`404`.
- **FR-15 (Normalized `ApiError` & Firestore Emulator wiring):**
  - Introduce domain-agnostic `ApiError` (`status`, `message`, `code?`,
    `details?`) in `shared/interfaces/apiError.interface.ts` and
    `mapFirestoreError` in `shared/apis/firebase/firestoreErrors.ts` so feature
    hooks and UI never consume raw Firebase `FirestoreError`.
  - Wire `connectFirestoreEmulator(db, host, port)` in
    `shared/apis/firebase/client.ts` gated strictly by `env.useFirebaseEmulator`,
    reading optional `VITE_FIREBASE_FIRESTORE_EMULATOR_HOST` (`127.0.0.1`) and
    `VITE_FIREBASE_FIRESTORE_EMULATOR_PORT` (`8080`) exclusively in
    `shared/config/env.ts`.
- **FR-16 (Shared `SessionProfile.id` promotion gate):**
  - Extend domain-agnostic `SessionProfile` (`shared/interfaces/session.interface.ts`)
    with `id: string`, written atomically by `features/auth` (`initAuthSession.ts`)
    and read by `features/chord-sheets` to scope Firestore queries and React
    Query cache keys per user with zero cross-feature imports.
- **FR-17 (Dual theme parity):**
  - All Chord Sheets pages, cards, filters, form inputs/selects, monospace
    sheet canvas, dialogs, and Sonner toasts support `light` / `dark` / `system`
    themes using semantic design tokens in `app/src/index.css`.

## 4. Non-Functional Requirements
- **Performance:**
  - Target Core Web Vitals: `LCP < 2.5s`, `INP < 200ms`, `CLS < 0.1` (skeletons
    reserve layout height; `useDeferredValue` protects INP on 50k-char key
    detection; debounced URL updates prevent `replaceState` churn).
  - Bundle budgets per Constitution §6 & `react-performance`: initial gzipped
    JS stays `< 200KB`; all 4 Chord Sheets pages and `ChordSheetsLayout` load in
    lazy route chunks; no heavy third-party date or music-theory libraries added.
- **Accessibility (WCAG 2.2 baseline):**
  - Valid HTML5 heading hierarchy (`h1` per page, no skipped levels, no
    headings inside `<button>` or `<a>`).
  - Every input/select/textarea has a visible associated `<label>`,
    `aria-invalid` on error, and `aria-describedby` linked to its inline
    Spanish error message.
  - Submit validation focuses the first invalid field via `setFocus` in the
    submit error handler (event-driven, zero `useEffect`).
  - `AlertDialog` primitives enforce focus trap, initial focus, `Escape` close,
    and focus restore on close.
  - **WCAG 2.2 2.1.2 No Keyboard Trap:** Pressing `Tab` inside the monospace
    `<Textarea>` moves focus to the next control cleanly.
  - **WCAG 2.2 2.4.11 Focus Not Obscured:** Interactive controls and inputs
    apply `scroll-mt-20` so sticky `RootLayout` header never obscures focused
    elements.
  - **WCAG 2.2 2.5.8 Target Size:** All interactive controls meet ≥ 24×24px
    minimum (targeting ≥ 44×44px on touch).
  - **WCAG 2.2 1.4.10 Reflow:** Every page reflows cleanly at `320px` width and
    `200%–400%` zoom without page-level horizontal overflow (detail chord sheet
    uses contained `overflow-x-auto` inside its own card).
  - **Mobile native craft (`mobile-native`):** Form inputs use `text-base`
    (`16px`) on mobile viewports to prevent unwanted iOS Safari auto-zoom.
  - AA contrast (`≥ 4.5:1` text, `≥ 3:1` UI components) in both light and dark
    themes; respect `prefers-reduced-motion`.
  - Dynamic announcements (search result counts, key detection callout, loading
    states, toasts) use polite `aria-live="polite"` regions without stealing
    focus.
- **Security:**
  - `firestore.rules` must achieve a `5 (Secure)` score on the
    `firebase-security-rules-auditor` red-team checklist and pass automated
    rules unit tests before sign-off.
  - Zero secrets in repo; emulator connections gated exclusively by
    `VITE_USE_FIREBASE_EMULATOR`.
- **Language Policy (Constitution §8):**
  - All user-facing copy, labels, validation errors, dialogs, empty states,
    badges, dates, and toasts are in **Spanish**.
  - All code, comments, types, routes, Firestore field names, commit messages,
    and documentation are in **English**.
- **Engineering & Coverage:**
  - Zero new `useEffect`, `useLayoutEffect`, `useInsertionEffect`, or
    `useEffectEvent` hooks (Constitution §3, `react-effects`).
  - Strict TypeScript (no unjustified `any`); zero cross-feature imports
    (`app/routes → features → shared`).
  - Unit test coverage ≥ 90% across lines, functions, branches, and statements
    on all Melodium-authored code (`src/shared/components/shadcn/ui/**` excluded
    in `app/vite.config.ts` as third-party generated UI primitives).

## 5. UI/UX
- **Layout alignment:** All routes render inside `RootLayout`'s `max-w-5xl`
  container with generous vertical padding and consistent back-navigation
  eyebrow links (`"← Inicio"`, `"← Hojas de acordes"`, `"← Volver al detalle"`),
  keeping the global sticky header (Melodium brand + `ThemeToggle`) and footer
  untouched.
- **Home Hero card (`/`) update:**
  - **Hojas de acordes** retains its filled brand violet gradient, white text,
    and decorative `"Am · G · C · F"` motif, updates its badge to
    `"Disponible"`, adds a subtle directional affordance (`ArrowRight` icon,
    `aria-hidden="true"`), and navigates to `/chord-sheets`.
- **List view (`/chord-sheets`):**
  - Top row: `"← Inicio"` back link, `<h1>Hojas de acordes</h1>` with active
    count subtitle, and prominent primary `"Nueva hoja de acordes"` button.
  - Filter bar (card/surface strip): search input (`"Buscar por nombre…"`),
    `Tonalidad` select (`Todas las tonalidades`, `Sin tonalidad`, `Mayores`,
    `Menores`), `Ordenar por` select, and conditional `"Limpiar filtros"` button
    (resets `q` + `key`, keeps `sort`); wraps cleanly from single column on
    mobile to a compact horizontal bar on tablet/desktop.
  - Responsive card grid (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4`):
    clean elevated cards with linked composition title, metadata badges
    (`Guitarra`, optional `Key`, optional `BPM`, optional `Capo`), subtle muted
    3-line non-empty monospace preview, creation date, and explicit `"Editar"`
    and `"Eliminar"` footer actions.
- **Create & Edit views (`/chord-sheets/new`, `/chord-sheets/:id/edit`):**
  - Single-column editorial form container (`max-w-3xl`) with eyebrow back link
    and two balanced sections:
    1. **Datos musicales** — Nombre (full width), plus responsive 2×2 grid for
       Instrumento (`Guitarra`), Tonalidad (with inline `"Tonalidad detectada"`
       callout directly below when applicable), Tempo (`BPM`), and Capotraste
       (`Sin capo` / `Traste 1–12`).
    2. **Hoja de acordes** — Full-width monospace `<Textarea />` with generous
       min-height, helpful chord+lyric placeholder, and live character counter
       once `>= 40,000` chars.
  - Clear footer action row (`"Cancelar"` + primary `"Guardar hoja de acordes"` /
    `"Guardar cambios"`).
- **Detail view (`/chord-sheets/:chordSheetId`):**
  - Minimalist, distraction-free reading layout crafted for playing guitar:
    - Top bar: `"← Hojas de acordes"` (preserves prior list filters) + `"Editar"`
      + destructive-outline `"Eliminar"`.
    - Editorial header: `<h1>` title + Spanish creation/edited dates.
    - Metadata summary strip (`Guitarra`, Capotraste, plus `Tonalidad` and
      `Tempo` only when non-null).
    - Monospace sheet card: comfortable font size (`text-sm sm:text-base`),
      generous line-height (`leading-relaxed`), `whitespace-pre overflow-x-auto`
      inside a clean theme-adapted surface.
- **Design skills to apply during implementation:** `frontend-design`,
  `apple-design`, `shadcn`, `tailwind-design-system`, `react-a11y`,
  `mobile-native`, `break-ui`, `ask-sonner`.

## 6. Architecture, Shared Promotion Gate & Dependencies

### 6.1 Shared Promotion Gate (`react-shared`)
1. **`SessionProfile.id`** (`app/src/shared/interfaces/session.interface.ts`):
   - **Consumers (3 features):** `features/auth` writes `id` atomically from
     Firebase `user.uid`; `features/chord-sheets` reads `id` to scope Firestore
     queries and React Query keys; `features/home` continues reading display
     fields cleanly. Future composition modules (`compositions`, `setlists`,
     `tabs`, `sheet-music`) will also consume `id`.
   - **Why domain-agnostic:** Opaque string session identifier (`id: string`) —
     no Firebase SDK types, no `AuthUser` dependency, no domain logic.
   - **Updated public contract:**
     ```ts
     export interface SessionProfile {
       id: string
       displayName: string | null
       email: string | null
       photoURL: string | null
     }
     ```
2. **Normalized `ApiError` & Firestore error mapper**
   (`app/src/shared/interfaces/apiError.interface.ts`,
   `app/src/shared/apis/firebase/firestoreErrors.ts`):
   - **Consumers:** Shared Firebase transport layer (`shared/apis/firebase/`),
     `app/queryClient.ts` (4xx retry skip), and `features/chord-sheets` (plus
     every subsequent Firestore-backed feature).
   - **Why domain-agnostic:** Standard error contract defined by `react-data`
     (`status`, `message`, `code?`, `details?`); maps generic Firebase SDK error
     codes to HTTP-like status codes (`401`, `403`, `404`, `400`, `503`, `0`)
     without importing any feature module.
3. **`shadcn/ui` primitives** under `app/src/shared/components/shadcn/ui/`:
   - `input.tsx`, `textarea.tsx`, `label.tsx`, `select.tsx`,
     `alert-dialog.tsx`, `skeleton.tsx`.
4. **Deferred promotions (stay in feature for v1):**
   - `useUnsavedChanges` lives in
     `app/src/features/chord-sheets/hooks/useUnsavedChanges.ts` in Spec 003
     because only one feature currently has forms (honoring `react-shared`'s
     2-feature gate). It will be promoted to `shared/hooks/useUnsavedChanges.ts`
     when a second form-bearing feature is added.
   - No `shared/components/forms/` wrapper folder is introduced yet; forms reuse
     `shared/components/shadcn/ui/` primitives directly until a second feature
     needs shared field wrappers.

### 6.2 Approved Dependencies (`react-stack`, `react-architecture`)
- `@hookform/resolvers` *(runtime)* — `zodResolver` binding `react-hook-form`
  with Zod v4 (`react-forms`).
- `nuqs` *(runtime)* — type-safe URL search params (`NuqsAdapter` for React
  Router v7, `react-routing`).
- `@firebase/rules-unit-testing` *(devDependency)* — automated Firestore
  Security Rules red-team test suite against the local Firestore Emulator.

### 6.3 Feature Graph
```text
app/App (QueryClientProvider, RouterProvider, AppToaster)
  ├── app/bootstrap → features/auth (initAuthSession) + shared (theme.store)
  └── routes (NuqsAdapter → RootLayout) → features (auth, home, chord-sheets)
features → shared
all layers → shared
(zero cross-feature imports; zero new React effects)
```

## 7. Acceptance Criteria
- **AC-1:** On `/`, the **Hojas de acordes** Hero card displays `"Disponible"`,
  navigates to `/chord-sheets` via click or keyboard, disables safely while
  `signingOut === true`, leaves the other 4 upcoming module cards unchanged, and
  `specs/002-home-mvp/spec.md` is amended to record the supersession.
- **AC-2:** Visiting `/chord-sheets`, `/chord-sheets/new`,
  `/chord-sheets/:id`, or `/chord-sheets/:id/edit` while unauthenticated
  redirects to `/login`; while authenticated, renders inside `RootLayout`
  (`max-w-5xl` unchanged).
- **AC-3:** `/chord-sheets` displays only chord sheets authored by the
  logged-in user (`authorId == uid`, `type == 'chord-sheet'`), with linked card
  titles (no redundant `"Ver"` button), 3-line non-empty previews, `"Editar"` /
  `"Eliminar"` actions, loading skeletons, empty-library CTA, empty-filter CTA,
  and error retry state.
- **AC-4:** Searching by name (case- and accent-insensitive), filtering by any
  of the 24 American keys or `"Sin tonalidad"`, and sorting by `createdAt`
  (desc/asc) or `name` (A–Z / Z–A) work accurately, synchronize to URL params
  (`?q=&key=&sort=` using `replace` + debounced search), persist across reloads
  and `"Volver a hojas de acordes"` from Detail, clear only `q`+`key` on
  `"Limpiar filtros"` (keeping `sort`), and recover safely from invalid query
  params.
- **AC-5:** Creating a chord sheet on `/chord-sheets/new` validates required
  `name` (trimmed `1–120`, duplicates allowed) and `content` (`1–50,000` after
  `\r\n` → `\n` normalization, preserving leading spaces), enforces optional
  `tempo` (`20–300` integer via `inputMode="numeric"`) and `capo` (`0–12`),
  keeps `instrument` fixed to `"Guitarra"`, writes to Firestore `compositions`,
  bypasses the unsaved-changes blocker cleanly on save, redirects to
  `/chord-sheets/:newId`, and shows `"Hoja de acordes creada."`.
- **AC-6:** Automatic opt-in key detection (`FR-9`): when `Tonalidad` is
  `'none'` and `content` contains recognizable written chord lines (ignoring
  `capo`), an inline callout (`"Tonalidad detectada: <Key>"`) offers
  `"Aplicar <Key>"` and `"Ignorar"`; submitting on Create (or Edit with modified
  content / cleared key) while still unset and not ignored prompts via an
  accessible `AlertDialog` (`"Usar <Key> y guardar"`, `"Guardar sin tonalidad"`,
  `"Cancelar"` / `Escape`); Edit without modifying `content` on a `key: null`
  sheet does not re-prompt on submit; explicitly selected keys are never
  overridden, and lyric-only text produces no false suggestion.
- **AC-7:** `/chord-sheets/:chordSheetId` presents a clean read-only detail
  view with title, Spanish creation/edited dates (with `HH:mm` if edited the
  same day), metadata (`Guitarra`, capo, and `Tonalidad`/`Tempo` omitted when
  `null`), alignment-preserving monospace canvas (`whitespace-pre` + contained
  horizontal scroll), transient network error retry state, and working
  filter-preserving **Volver**, **Editar**, and **Eliminar** controls.
- **AC-8:** `/chord-sheets/:chordSheetId/edit` hydrates existing values without
  `useEffect`, disables `"Guardar cambios"` while `!isDirty`, persists edits
  updating `updatedAt` while keeping `authorId`, `type`, and `createdAt`
  immutable, bypasses `useBlocker` cleanly on save, redirects to
  `/chord-sheets/:chordSheetId`, and shows `"Cambios guardados."`.
- **AC-9:** Permanent delete works from both list cards and detail view via an
  accessible `AlertDialog` explicitly naming the composition, removes the
  document from Firestore, invalidates cache, switches to empty-library state if
  the user's final sheet was deleted while filtered, redirects to
  `/chord-sheets` when triggered from detail, and displays
  `"Hoja de acordes eliminada."`.
- **AC-10:** Navigating away from a dirty Create or Edit form triggers the
  accessible unsaved-changes `AlertDialog` (and `beforeunload` on tab close);
  the guard disables during submission, after save, and upon external session
  expiry, and re-enables on failed submission.
- **AC-11:** Firestore Security Rules pass 100% of red-team automated tests
  (unauthenticated blocked, cross-user list/get/update/delete blocked,
  `authorId` spoofing blocked, immutable fields enforced, create/update schema,
  trimmed `name`, type, & size parity enforced, score `5/5` under
  `firebase-security-rules-auditor`); `403`/`404` errors are not retried by
  React Query, and Detail/Edit show the same neutral Spanish not-found view for
  missing, non-chord-sheet, and unauthorized IDs.
- **AC-12:** Toggling `light` / `dark` / `system` updates all Chord Sheets
  routes, inputs, monospace canvas, badges, dialogs, and toasts consistently
  with AA contrast.
- **AC-13:** Automated accessibility checks (`jest-axe`) pass with zero
  violations across List, Detail, Create, Edit, and Dialogs; WCAG 2.2 checks
  pass at `320px` and 200% zoom (including no keyboard trap on `Tab` in
  `<Textarea>`); zero new `useEffect` hooks and zero cross-feature imports
  exist; initial JS bundle stays `< 200KB` gzipped; unit test coverage ≥ 90%
  (excluding third-party generated `src/shared/components/shadcn/ui/**`).

## 8. Test Plan
- **Unit & Component Tests (Vitest + RTL + `jest-axe`):**
  - Pure utilities (`tests/features/chord-sheets/`):
    - `chordSheet.schema.test.ts`: valid/invalid names (trim-before-max 120),
      optional key (`'none'` → `null`) & tempo (`""` → `null`, `"12e"`, `"19"`,
      `"20"`, `"300"`, `"301"`, `"120.5"`), capo bounds (`-1`, `0`, `12`, `13`),
      content non-blank & `50,000` limit after `\r\n` → `\n` normalization,
      leading-space preservation.
    - `detectMusicalKey.test.ts`: major keys (`C G Am F` → `C`, `G D Em C` →
      `G`), relative minor disambiguation (`Am G C F` → `Am`, `Em C G D` → `Em`),
      harmonic-minor dominant (`Am Dm E7 Am` → `Am`), enharmonic flat
      normalization (`Bb F Gm Eb` → `A#`), Unicode chord symbols (`B°`, `F♯m`,
      `B♭`, `Bm7(b5)`, `G(add9)`), section labels/separators (`[Verso]`,
      `Intro: Am - G - C - F`), slash chords (`G/B`, `D/F#`), 2-chord minimal
      progression (`Am G`), insufficient chords (`< 2` → `null`), lyric-only
      Spanish/English false-positive guards (`"A veces miro al cielo\nE imagino el mar"`),
      lowercase (`am g c`), Latin chords (`Do Sol Lam`), ChordPro inline
      (`[Am]Letra`), low diatonic fit → `null`, deterministic tie-breaking.
    - `filterAndSortChordSheets.test.ts`: accent/case-insensitive search, key
      filter (`all`, `none`, specific key), all 4 sort orders (`created-desc`,
      `created-asc`, `name-asc`, `name-desc`) with Spanish collation and
      deterministic tie-breakers.
    - `formatChordSheet.test.ts`: instrument label (`"Guitarra"`), capo label
      (`"Sin capo"` / `"Traste N"`), BPM label, Spanish short date formatting
      (period-free abbreviated months), same-day vs different-day edited label,
      first 3 non-empty lines preview snippet preserving indentation.
  - Data layer, error mapping & QueryClient:
    - `firestoreErrors.test.ts` (`tests/shared/`): maps Firestore error codes to
      normalized `ApiError` with Spanish messages.
    - `queryClient.test.ts` (`tests/app/`): verifies 4xx `ApiError`s (`403`,
      `404`, `400`) are never retried while transient errors (`503`, `0`, `429`)
      retry up to once.
    - `chordSheet.service.test.ts`: verifies owner-scoped queries, `type === 'chord-sheet'`
      validation on `getById`, `serverTimestamps: 'estimate'` handling on
      pending snapshots, create/update payloads (`serverTimestamp()`), delete,
      and `ApiError` normalization.
    - `chordSheet.queries.test.ts` & `chordSheet.mutations.test.ts`: query keys,
      enabled gating on `authorId`, cache invalidation & removal on mutations.
  - Hooks, Components & Pages:
    - `useUnsavedChanges.test.tsx`: `useBlocker` blocking/reset/proceed,
      synchronous `bypassNextNavigation()` preventing post-save race, disabled
      while submitting or `!isAuthenticated`, `useBeforeUnload` registration.
    - `ChordSheetForm.test.tsx`: exact Spanish validation errors + `setFocus` on
      first error, `text`/`inputMode="numeric"` tempo handling, `>= 40,000` char
      counter, leading-space preservation, standard `Tab` behavior, inline key
      detection (`Aplicar` / `Ignorar` / auto-reset on changed detection,
      capo-independent), submit-time `KeyDetectionDialog` (`Usar <Key> y guardar`
      / `Guardar sin tonalidad` / `Cancelar` & `Escape`), Edit-mode non-reprompt
      when `content` untouched on `key: null` sheet, Edit `!isDirty` disabled
      submit, explicit key never overridden, double-submit prevention, `jest-axe`
      zero violations.
    - `ChordSheetsListPage.test.tsx`: loading, empty library (including after
      deleting last sheet while filtered), empty filters, error + retry,
      search/key (`none` + 24 keys)/sort URL sync, `"Limpiar filtros"` keeping
      `sort`, card link structure (title link + Editar/Eliminar), delete
      confirmation dialog, `jest-axe` zero violations.
    - `ChordSheetDetailPage.test.tsx`: metadata (omitting null key/tempo),
      same-day vs different-day edited date, monospace canvas, filter-preserving
      back link, neutral not-found/unauthorized view, transient network error +
      retry, delete confirmation + redirect, `jest-axe` zero violations.
    - `ChordSheetCreatePage.test.tsx` & `ChordSheetEditPage.test.tsx`: create
      redirect + toast + post-save blocker bypass, keyed edit hydration without
      `useEffect`, concurrent-delete `404` error handling, transient network
      error + retry, unsaved-changes dialog, `jest-axe` zero violations.
    - Regression updates: `HomePage.test.tsx`, `HomeAccountCard.test.tsx`,
      `session.store.test.ts`, `initAuthSession.test.ts`, `router.test.tsx`.
- **Firestore Security Rules Tests (`tests/rules/firestore.rules.test.ts`):**
  - Runs against the local Firestore Emulator using `@firebase/rules-unit-testing`:
    - Unauthenticated read/write denied on `compositions` and arbitrary
      collections.
    - Author create/read/list/update/delete succeeds with valid payload.
    - Cross-user get, list (unfiltered or filtered for User A), update, and
      delete denied for User B.
    - Author spoofing (`authorId != request.auth.uid`) denied on create.
    - Immutable field tampering (`authorId`, `type`, `createdAt`) and updating
      non-`chord-sheet` documents denied on update.
    - Schema bypasses (extra unknown fields, missing fields, untrimmed `name`,
      blank `name`/`content`, `name > 120`, `content > 50,000`, invalid
      `type`/`instrument`/`key`, float or out-of-range `tempo`/`capo`, forged
      client timestamps) denied identically on both create and update.
- **E2E Tests (Playwright + Firebase Auth & Firestore Emulators):**
  - Update `tests/e2e/home.spec.ts` to verify **Hojas de acordes** now shows
    `"Disponible"` and navigates to `/chord-sheets`.
  - Add `tests/e2e/chord-sheets.spec.ts` covering:
    - Full CRUD lifecycle (create → detail → edit → list → delete with
      confirmation; verifying Edit `"Guardar cambios"` disabled until dirty).
    - Leading-space preservation in monospace content from create to detail.
    - Automatic key detection opt-in flows (inline apply, submit dialog accept,
      submit dialog decline, submit dialog cancel/Escape, Edit untouched
      `key: null` no reprompt, lyric-only no prompt).
    - Filtering (accent-insensitive search, key filter including `"Sin tonalidad"`),
      sorting (all 4 modes), `"Limpiar filtros"` keeping `sort`, URL reload
      persistence, and filter-preserving `"Volver a hojas de acordes"` from
      Detail.
    - Unsaved-changes guard dialog when navigating away with dirty edits (and
      confirming zero false prompt immediately after saving).
    - Cross-user isolation: User A creates a sheet → signs out → User B signs
      in → User B sees empty list and gets the neutral not-found screen when
      visiting User A's `/chord-sheets/<id>` and `/chord-sheets/<id>/edit`.
    - Dual theme parity and mobile `320px` reflow verification.
- **Quality & Governance Gates:**
  - Coverage ≥ 90% (Constitution §4, excluding third-party generated
    `src/shared/components/shadcn/ui/**`).
  - `pnpm typecheck`, `pnpm lint`, `pnpm test:coverage`, `pnpm test:rules`,
    `pnpm e2e`, `pnpm build` (bundle budget check), zero `useEffect` & zero
    cross-feature import audit, `firebase-security-rules-auditor` audit (`5/5`),
    and Spec 002 amendment check.

## 9. Out of Scope
- Chord transposition (semitone shifting or capo-adjusted sounding-key
  detection).
- ChordPro syntax parsing (`[Am]Letra`) or visual chord-over-lyric parser; v1
  is plain monospace text.
- Latin chord recognition (`Do Sol Lam`) inside `detectMusicalKey`.
- Visual section-tag highlighting (`[Verso]`, `[Coro]`) or auto-scroll stage
  mode.
- Copy-to-clipboard button, print/PDF export, or chord diagram popups.
- Instruments other than Guitarra (`piano`, `ukulele`, `bass`).
- Sharing, public links, or collaborative editing between users.
- Server-side cursor pagination or list virtualization (to be evaluated when
  personal libraries exceed hundreds of compositions).
- The **Mis composiciones**, **Repertorios**, **Tablaturas**, and
  **Partituras** modules (remain upcoming on Home).

## 10. Implementation Notes
- Keep `RootLayout.tsx` untouched; place back links and module headings inside
  the Chord Sheets pages and own `<Suspense>` inside `ChordSheetsLayout.tsx`.
- Wrap `<RootLayout />` inside `<NuqsAdapter>` (from
  `nuqs/adapters/react-router/v7`) in `app/src/routes/app.router.tsx` so `nuqs`
  operates inside React Router context while keeping `RootLayout.tsx` untouched.
- Install `shadcn/ui` primitives (`input`, `textarea`, `label`, `select`,
  `alert-dialog`, `skeleton`) exclusively under
  `app/src/shared/components/shadcn/ui/` and exclude
  `src/shared/components/shadcn/ui/**` from Vitest coverage in
  `app/vite.config.ts`.
- Keep `ChordSheetForm` keyed on `chordSheet.id` on Edit so `useForm` hydrates
  directly from `defaultValues` without `useEffect`.
- Keep `detectMusicalKey` 100% pure inside
  `features/chord-sheets/utils/detectMusicalKey.ts` with zero React or SDK
  imports; wrap `watchedContent` in `useDeferredValue` for the inline banner.
- Use `'none'` (never `""`) as the Radix `<SelectItem>` value for
  `"Sin tonalidad"`.
- Guard post-save navigation in `useUnsavedChanges` via a synchronous
  `allowNavigationRef` so `navigate()` right after save never races with
  React 19's batched `form.reset()`.
- Update `app/playwright.config.ts` to start `--only auth,firestore`, wait until
  **both** Auth (`9099`) and Firestore (`8080`) emulators are ready, and clear
  Firestore emulator data between E2E tests via the emulator REST reset
  endpoint.

## 11. Edge Cases
- **EC-1:** Authenticated user has `0` chord sheets → list renders warm empty
  state with `"Crear mi primera hoja de acordes"` CTA (never confuses it with
  an empty filter state, even if URL has active `?q=`/`?key=` params).
- **EC-2:** User has chord sheets (`> 0`), but active search/key filters yield
  `0` matches → renders `"No encontramos hojas de acordes con esos filtros"`
  with `"Limpiar filtros"` resetting `q` + `key` while keeping `sort`.
- **EC-3:** Search query uses different casing or omits/adds Spanish accents
  (e.g. `"cancion"` vs `"Canción de Otoño"`, `"ACÚSTICA"` vs `"acustica"`) →
  matches reliably via Unicode NFD diacritic stripping.
- **EC-4:** Tampered or invalid URL search params (e.g.
  `/chord-sheets?key=H#&sort=invalid`) → fall back silently to defaults
  (`key='all'`, `sort='created-desc'`) without throwing.
- **EC-5:** Optional fields omitted (`key === null`, `tempo === null`,
  `capo === 0`) → cards omit null key/tempo chips and zero-capo noise; Detail
  displays `"Guitarra"` and `"Sin capo"` and **omits** `Tonalidad`/`Tempo`
  chips cleanly without empty gaps; list filter `"Sin tonalidad"` (`key=none`)
  isolates sheets with `key === null`.
- **EC-6:** `content` begins with leading spaces on line 1 (e.g.
  `"      Am    G\nHoy vuelvo a cantar"`) or contains Windows `\r\n` line
  endings → leading spaces are preserved intact and `\r\n` normalizes to `\n`
  before validation and save so chord alignment never shifts.
- **EC-7:** `name` (`"   "`) or `content` (`"   \n\t  "`) contains only
  whitespace → rejected by both client Zod validation and Firestore Security
  Rules; leading/trailing spaces on `name` are trimmed before enforcing the
  `120`-char limit and before saving (`data.name == data.name.trim()`).
- **EC-8:** Unbreakable 120-character title or 140-character wide chord lines
  at `320px` viewport → titles wrap safely (`break-words`), detail sheet scrolls
  horizontally strictly inside its own canvas container, zero page-level
  overflow.
- **EC-9:** `content` exactly `50,000` characters (after `\r\n` → `\n`) →
  accepted; `50,001` characters → rejected with `"El contenido no puede superar los 50,000 caracteres."`
  on client and denied by Firestore Rules; live counter appears once length
  reaches `>= 40,000`.
- **EC-10:** Invalid `tempo` (`"19"`, `"301"`, `"120.5"`, `"-10"`, `"12e"`,
  `"abc"`) entered into `<Input type="text" inputMode="numeric" />` → triggers
  inline error `"Ingresa un tempo entero entre 20 y 300 BPM."`; clearing the
  input to `""` saves `tempo: null`.
- **EC-11:** Lyric-only `content` containing words matching note letters
  (`"A veces miro al cielo\nE imagino el mar\nAm I dreaming?"`), Latin chords
  (`"Do  Sol  Lam  Fa"`), lowercase tokens (`"am  g  c  f"`), or ChordPro
  inline lines (`"[Am]Hoy vuelvo"`) → `detectMusicalKey` returns `null`; no
  inline suggestion and no submit dialog.
- **EC-12:** Relative major vs minor progressions (`"Am  G  C  F"` → `Am`,
  `"C  G  Am  F"` → `C`, `"Am  Dm  E7  Am"` → `Am`), 2-chord progressions
  (`"Am  G"` → `Am`), Unicode chord symbols (`B°`, `F♯m`, `B♭`, `Bm7(b5)`),
  flat notation (`"Bb  F  Gm  Eb"` → `A#`), and sheets with `capo > 0`
  (`"G  D  Em  C"` + Capo 2 → `G`, written shapes) → detected deterministically
  and mapped cleanly to the canonical 24-key sharp catalog.
- **EC-13:** User clicks `"Ignorar"` on inline suggestion for `Am` (does not
  mark form dirty), then clicks `"Guardar"` → saves immediately with `key: null`
  without re-opening the submit dialog; if user edits `content` so the detected
  key shifts to `G`, the new suggestion for `G` surfaces automatically (zero
  `useEffect`). Pressing `Escape` or `"Cancelar"` in `KeyDetectionDialog` closes
  the dialog and returns focus to the form without saving.
- **EC-14:** User explicitly selects `D` in `Tonalidad` even when chords in
  `content` resemble `G` → detection stays hidden and save persists `D` with no
  confirmation prompt.
- **EC-15:** Editing an existing sheet saved with `key: null`: if the user only
  modifies `name`/`tempo`/`capo` without editing `content`, the inline banner
  appears, `"Guardar cambios"` saves directly without re-opening
  `KeyDetectionDialog`; if the user edits `content` (or clears a previously set
  `key` to `'none'`), `KeyDetectionDialog` prompts on submit unless already
  ignored.
- **EC-16:** Direct URL visit to a non-existent ID, another user's document ID,
  a `compositions` document whose `type !== 'chord-sheet'`, or
  `/chord-sheets/new/edit` → all render the identical neutral Spanish
  `ChordSheetNotFound` state without retrying (`4xx` no-retry) and without ID
  enumeration; invalid subpaths like `/chord-sheets/foo/bar` render `404`.
- **EC-17:** Rapid double-click on `"Guardar hoja de acordes"`,
  `"Guardar cambios"`, or confirmation `"Eliminar"` → controls disable
  immediately while `isPending === true`, preventing duplicate writes/deletes.
- **EC-18:** Network or Firestore failure during create, update (including
  concurrent deletion in another tab returning `404`), or delete → Spanish error
  toast appears; form preserves unsaved input and keeps the unsaved-changes
  guard active; failed delete leaves the sheet untouched.
- **EC-19:** User modifies form fields and clicks `"Cancelar"`, eyebrow back
  link, browser Back, or the Melodium header logo → unsaved-changes
  `AlertDialog` intercepts navigation (`"Seguir editando"` keeps form state;
  `"Salir sin guardar"` navigates); successful submit bypasses the blocker
  synchronously via ref and navigates cleanly without a false warning.
- **EC-20:** Account switch in the same browser tab (User A logs out → User B
  logs in) → `queryClient.clear()` + user-scoped query keys ensure User B never
  sees stale cached chord sheets from User A.
- **EC-21:** External session expiry while on any `/chord-sheets/*` route
  (including with a dirty form or open dialog) → `useBlocker` disables when
  `!isAuthenticated`, `RequireAuth` redirects declaratively to `/login`, cache
  clears, and active toasts are dismissed.
- **EC-22:** Transient network/server error (`unavailable`, `503`, `0`) when
  loading Detail or Edit → renders an accessible error `Alert` with
  `"Reintentar"` (distinct from `ChordSheetNotFound`, never misreporting an
  offline error as missing/unauthorized).
- **EC-23:** Deleting the user's **last remaining** chord sheet while search or
  key filters are active → transitions immediately to the empty-library state
  (`EC-1`) instead of the empty-filter state (`EC-2`).
- **EC-24:** Pending `serverTimestamp()` in Firestore local cache snapshot
  immediately after create/update → mapped via
  `snap.data({ serverTimestamps: 'estimate' })` with `Date` fallback so Detail
  and List never crash with null `.toDate()`.
- **EC-25:** On Edit, opening a sheet without changing any field →
  `"Guardar cambios"` remains disabled (`!isDirty`), preventing unnecessary
  writes and `updatedAt` bumps.
- **EC-26:** Sheet created and edited on the same local calendar day → Detail
  displays `"Creada el <fecha> · Editada el <fecha>, HH:mm"`; edited on a later
  day displays `"Creada el <fecha1> · Editada el <fecha2>"`.
- **EC-27:** Sheet `content` starts with blank lines (`"\n\nAm  G\nLetra"`) →
  card preview skips leading blank lines and renders the first 3 non-empty
  lines preserving indentation.
- **EC-28:** Keyboard user presses `Tab` inside the monospace `<Textarea>` →
  focus advances naturally to the next control (no keyboard trap, WCAG 2.2
  `2.1.2`).
- **EC-29:** Musician creates multiple chord sheets with the exact same `name`
  (e.g., two arrangements of `"Lamento Boliviano"`) → allowed without conflict
  and ordered deterministically by `createdAt` desc then `id` asc.
- **EC-30:** Navigating from `/chord-sheets?q=sol&key=Am&sort=name-asc` to
  Detail (or Detail → Edit → Detail) and clicking `"Volver a hojas de acordes"`
  → restores `/chord-sheets?q=sol&key=Am&sort=name-asc`; direct URL visit to
  Detail falls back cleanly to `/chord-sheets`.
