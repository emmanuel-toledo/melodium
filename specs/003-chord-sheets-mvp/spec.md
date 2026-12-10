# Spec 003 — Chord Sheets CRUD MVP

**Status:** Draft
**Version:** 1.5.0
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

While creating or editing a chord sheet (v1.2.0–v1.4.1), the editor renders as
a full-width, full-height **3-panel collapsible studio workspace** (`w-full`
edge-to-edge with no horizontal max-width cap and no global footer) anchored by
a fixed studio toolbar (back navigation and live title on the left; paired
`Acordes` + `Información` collapse toggles next to `Cancelar` and `Guardar` on
the right): a collapsible **left** chord panel pinned to the left edge organizing
**"Acordes en esta hoja"** (live diagrams of every unique bracketed chord `[Am]`,
`[G]` in the sheet) and the instrument-scoped **"Biblioteca de acordes"** (132
guitar diagrams with fingers `1–4`, barres, voicings, dynamic capo bar + `"Suena
como ..."` readout, and click-to-insert as `[<Chord>]` at the cursor) into
segmented tabs (`En esta hoja (N)` | `Biblioteca`), a wide **center** chord-sheet
content canvas that expands seamlessly as side panels animate closed, and a
collapsible **right** metadata inspector panel pinned to the right edge (`Nombre`,
`Instrumento`, `Tonalidad`, `Tempo (BPM)`, `Capotraste`) persisted per user in
`localStorage`. Both desktop panels and mobile `< lg` `Sheet` drawers animate
smoothly on open and close while respecting `prefers-reduced-motion: reduce`. On
the read-only Detail view (v1.3.0), musicians also have their song's used chord
diagrams **always in view while playing** via a collapsible desktop sticky
sidebar (`Ocultar acordes` / `Mostrar acordes (N)`) and a sticky collapsible
horizontal diagram carousel below the mobile header—automatically hidden when a
sheet contains no bracketed chords.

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
- As a guitarist creating or editing a chord sheet, I can consult an
  instrument-scoped **Biblioteca de acordes** right next to the editor with
  clear fretboard diagrams (fingers, barres, voicings), see how my selected
  **Capotraste** affects every chord diagram and its real sounding pitch, and
  click any chord to insert it cleanly at my cursor position.
- As a guitarist composing or editing a song, I can see a live **"Acordes en
  esta hoja"** panel summarizing every unique chord currently used in my sheet
  with its capo-adjusted diagram so I can verify fingerings without leaving the
  editor.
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
  (`RequireAuth`), rendering inside `RootLayout` (preserving the uniform
  full-viewport edge-to-edge sticky translucent header `w-full h-14 px-4 sm:px-5`,
  `ThemeToggle`, skip link, `<main>` with zero-`useEffect` scroll-to-top on
  every route change, and global dual-theme ambient gradient in `index.css`;
  *amended by Spec `004-portal-sidebar`: authenticated routes render inside the
  portal shell with the full-height left `PortalSidebar` alongside the compact
  `h-14` top bar, auto-collapsing the desktop sidebar to mini-rail upon entering
  `layoutMode: 'studio'` routes*;
  List fits within `max-w-5xl` *(amended to `max-w-[90rem]` by Spec
  `005-chord-sheets-list` `FR-1`)* with global footer, and Detail, Create, and
  Edit declare route metadata `handle: { layoutMode: 'studio' }` *(Detail
  amended by Spec `006-chord-sheet-detail` `FR-1`)* so `RootLayout` locks
  desktop height to `lg:h-dvh lg:overflow-hidden` for independent panel
  scrolling and omits the global footer per `FR-18` / `006 FR-1`):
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
    `"Guitarra"`). *(Amended by Spec `008-piano-instrument` `FR-1`: expanded to
    `'guitar' | 'piano'` displayed as `"Guitarra"` / `"Piano"` under
    `"Instrumento original"`, with `capo === 0` enforced when
    `instrument === 'piano'`.)*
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
    `createdAt == request.time && updatedAt == request.time`. *(Amended by Spec
    `008-piano-instrument` `FR-1`: `instrument in ['guitar', 'piano']` and
    `capo == 0` when `instrument == 'piano'` on both `create` and `update`.)*
  - `update`: `request.auth != null && resource.data.authorId == request.auth.uid && resource.data.type == 'chord-sheet'`,
    immutable guards (`authorId`, `type`, `createdAt` unchanged), the **exact
    same** `isValidChordSheet(request.resource.data)` validator (eliminating
    create/update drift), and `request.resource.data.updatedAt == request.time`.
  - `delete`: `request.auth != null && resource.data.authorId == request.auth.uid`.
- **FR-5 (List page `/chord-sheets`):** *(Superseded in layout/presentation by
  Spec `005-chord-sheets-list` `FR-1..FR-9`: replaces the card grid with a
  prominent violet gradient `"Nueva hoja de acordes"` banner-card, an integrated
  full-width search + compact `Tonalidad` toolbar, a sortable 6-column `md+`
  table showing `Nombre` with subtle detected chord preview, `Instrumento`,
  `Tonalidad`, `BPM`, `Capotraste`, `Modificación`, and compact `Editar`/
  `Eliminar` actions, `< md` adaptive stacked rows, table skeletons, and an
  integrated empty-library state without duplicating the create CTA; author-only
  Firestore query and delete confirmation flow remain intact.)*
  - Fetches only the authenticated user's chord sheets
    (`where('authorId', '==', authorId)` and `where('type', '==', 'chord-sheet')`)
    via React Query (`useChordSheets`).
  - Header displays a `"Volver al inicio"` link (`/`), `<h1>Hojas de acordes</h1>`,
    concise subtitle/count, and primary CTA link `"Nueva hoja de acordes"`
    (`/chord-sheets/new`). *(Amended by Spec `004-portal-sidebar` `FR-9`: the
    redundant `"Volver al inicio"` link on `ChordSheetsListPage` was removed now
    that `"Inicio"` is persistently accessible in the portal sidebar; Detail,
    Create, and Edit retain `"Volver a hojas de acordes"`.)*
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
- **FR-6 (Filtering & sorting):** *(Amended by Spec `005-chord-sheets-list`
  `FR-3`, `FR-5`, `FR-6`, `FR-8`: desktop `"Ordenar por"` dropdown removed in
  favor of clickable table column headers supporting 12 asc/desc modes across
  all 6 columns with `updated-desc` default, nulls always last, and a compact
  mobile sort bar on `< md`; search and `Tonalidad` filter behavior preserved.)*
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
  limits. Omit default values (`q=""`, `key="all"`, `sort="created-desc"` —
  *amended to `sort="updated-desc"` with 12 column sort modes by Spec
  `005-chord-sheets-list` `FR-7`*) for clean URLs. Preserve state across browser
  reload and back/forward navigation; invalid or tampered query params (e.g.
  `?key=INVALID&sort=bogus`) fall back silently to defaults without error.
- **FR-8 (Create page `/chord-sheets/new`):**
  - Renders `"Volver a hojas de acordes"` link (`/chord-sheets`),
    `<h1>Nueva hoja de acordes</h1>`, and `<ChordSheetForm mode="create" />`
    (`react-hook-form` + `Zod` via `zodResolver`).
  - Inputs reuse `shadcn/ui` primitives:
    1. **Nombre** *(required)* — `<Input />`, placeholder `"Ej. Lamento Boliviano"`,
       max 120 chars after trim.
    2. **Instrumento** *(fixed `'guitar'`)* — `<Select>` pre-selected to
       `"Guitarra"` (`'guitar'`), disabled with helper text
       `"Más instrumentos próximamente"`. *(Amended by Spec
       `008-piano-instrument` `FR-4`/`FR-5`: renamed to `"Instrumento original"`,
       enabled with `"Guitarra"` and `"Piano"`, hides `Capotraste` for piano,
       and prompts via `GuitarToPianoCapoDialog` when switching from Guitarra
       with `capo > 0` and ≥ 1 chord to Piano.)*
    3. **Tonalidad** *(optional)* — `<Select>` using sentinel value `'none'`
       for `"Sin tonalidad"` (never `value=""`, preventing Radix Select runtime
       errors) + grouped `"Mayores"` (`C`–`B`) and `"Menores"` (`Cm`–`Bm`).
    4. **Tempo (BPM)** *(optional)* — `<Input type="text" inputMode="numeric" />`
       (avoids `<input type="number">` silent empty-string quirk on invalid
       strings like `"12e"`), placeholder `"Ej. 120"`, suffix/hint `"BPM"`.
    5. **Capotraste** *(optional, default `'0'`)* — `<Select>` with `"Sin capo"`
       (`'0'`) and `"Traste 1"` (`'1'`) … `"Traste 12"` (`'12'`).
    6. **Contenido** *(required)* — monospace `<Textarea />` (`spellCheck={false}`,
       `min-h-72`, whitespace preserved, placeholder showing bracketed chord
       syntax `[Am]`, `[G]`, subtle helper hint `"Usa corchetes para acordes
       (ej. [Am], [G]) para detectarlos automáticamente."`, standard `Tab` focus
       behavior per WCAG 2.2 `2.1.2` with no keyboard trap; live character
       counter shown once length reaches `>= 40,000` chars, e.g.
       `"42,150 / 50,000 caracteres"`). *(Amended by Spec
       `011-unbracketed-chords-detection` `FR-1`..`FR-5`: adds memoized live
       opt-in detection of unbracketed American chords on chord lines across
       both Create and Edit—in `Escritura` and `Lectura` modes—via
       `UnbracketedChordsBanner` with 1-click `[Chord]` wrapping + guarded 8s
       Sonner `"Deshacer"` undo, deterministic focus handoff, and self-resetting
       session `"Ignorar"`, plus atomic submit-time `UnbracketedChordsDialog` on
       Create and on Edit when `content` is dirty.)*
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
    - Extracts American-notation chord symbols **only when wrapped in square
      brackets** (`[Am]`, `[G]`, `[D/F#]`, `[Bb]`, `[F♯m]`, `[B°]`,
      `[Bm7(b5)]`, `[G(add9)]`, etc. — case-sensitive root `[A-G]`, no inner
      whitespace, matching `CHORD_TOKEN_REGEX`) anywhere in `content` (both on
      chord-only lines like `[Am]   [G]` and inline within lyrics like
      `Hoy [Am]canto para [G]ti`), automatically ignoring unbracketed text,
      section tags (`[Verso]`, `[Coro 1]`, `[Intro]`), lowercase tokens
      (`[am]`), Latin chords (`[Do]`), and bracketed phrases with spaces
      (`[Am G]`, `[Capo 2]`), and normalizes enharmonic flats (`Bb → A#`,
      `Db → C#`, `Eb → D#`, `Gb → F#`, `Ab → G#`, `Cb → B`, `Fb → E`,
      `E# → F`, `B# → C`) to the canonical 24-key sharp catalog.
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
      dialog.)* *(Amended by Spec `011-unbracketed-chords-detection` `FR-5`:
      `UnbracketedChordsDialog` is evaluated first in an atomic staged submit
      chain before `ApplyTranspositionDialog` and `KeyDetectionDialog`, so
      choosing `"Ajustar y guardar"` stages wrapped chords directly into musical
      key detection without mutating the editor if the user cancels a later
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
- **FR-10 (Read-only Detail page `/chord-sheets/:chordSheetId`):** *(Superseded
  by Spec `006-chord-sheet-detail` `FR-1..FR-9`: adopts `layoutMode: 'studio'`,
  compact studio header with live musical badges + on-demand `Info` popover for
  creation/edited timestamps, compact `"Editar"` + discrete `"Eliminar"` icon
  button, collapsible left read-only chords panel / `< lg` left `Sheet` drawer,
  interactive read-only `ChordSheetReader` with hovercard/modal diagrams,
  temporary in-memory transposition `-11..+11`, and persisted `rem`/`em`
  `A− / A+` font scaling; async loading/403/404/retry and permanent delete
  semantics remain unchanged.)*
- **FR-11 (Edit page `/chord-sheets/:chordSheetId/edit`):**
  - Fetches the existing chord sheet via `useChordSheet`; renders skeleton while
    loading, neutral `ChordSheetNotFound` on `403`/`404` (`FR-14`), and
    accessible error `Alert` with `"Reintentar"` on transient network/server
    errors (`status === 0 || status >= 500`).
  - Renders studio header back link `"Volver a hojas de acordes"` (`/chord-sheets`,
    preserving list query state via `fromSearch` when present), live heading
    `<h1><Nombre></h1>` (falling back to `"Editar"`), and—once loaded—mounts
    `<ChordSheetForm key={chordSheet.id} mode="edit" defaultValues={toFormValues(chordSheet)} />`
    (zero `useEffect` hydration), with submit button `"Guardar cambios"`
    (**disabled while `!formState.isDirty || isPending`**) and `"Cancelar"` link
    back to `/chord-sheets/:chordSheetId`.
  - Supports `FR-9` automatic key detection per the Edit rules above. *(Amended
    by Spec `011-unbracketed-chords-detection` `FR-3`..`FR-5`: displays
    `UnbracketedChordsBanner` live in both `Escritura` and `Lectura` on Edit,
    dismisses any active Undo toast immediately on save so saved edits cannot be
    reverted by a lingering toast, and triggers submit-time
    `UnbracketedChordsDialog` in Edit mode strictly when `dirtyFields.content`
    is `true`—never interrupting metadata-only saves.)*
  - On success: resets dirty state (disabling `"Guardar cambios"` again and
    keeping the unsaved-changes guard active for future edits), invalidates
    list and detail queries, keeps the user in the Edit studio, and shows
    Sonner success toast `"Cambios guardados."`.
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
    sheet canvas, SVG chord diagrams, sidebar panels, mobile sheet drawer,
    dialogs, and Sonner toasts support `light` / `dark` / `system` themes using
    semantic design tokens in `app/src/index.css`.
- **FR-18 (Editor 3-panel collapsible studio workspace & dual mobile drawers, Create & Edit only, v1.4.1):**
  - Create (`/chord-sheets/new`) and Edit (`/chord-sheets/:chordSheetId/edit`)
    declare `handle: { layoutMode: 'studio' }` and compose `ChordSheetForm` as
    a full-width, full-height 3-panel studio workspace (`w-full` edge-to-edge
    with no horizontal max-width cap, `lg:h-dvh`, no global footer) anchored by
    a fixed studio top bar (`data-slot="editor-studio-bar"`):
    - **Studio top bar (`ChordSheetEditorHeader`):** displays back navigation
      (`"Volver a hojas de acordes"`, navigating to `/chord-sheets` and preserving
      list filter query state on Edit) and semantic `<h1>` (live composition title
      or `"Nueva hoja de acordes"` / `"Editar"`) on the left, paired with a
      unified right-side control row
      grouping both panel toggles side by side (`"Acordes"` / `"Acordes (N)"`
      immediately next to `"Información"` with `aria-expanded`, `aria-controls`,
      and an accessible error indicator when metadata validation errors exist
      while closed) alongside `"Cancelar"` and primary submit (`"Guardar hoja
      de acordes"` / `"Guardar cambios"`), plus compact interactive metadata HUD
      pills whenever the right panel is closed.
    - **Left collapsible panel (`<aside id="editor-chords-panel" aria-label="Herramientas de acordes">`):**
      anchored flush to the left viewport edge, fixed inner studio width
      (`w-80 xl:w-[21rem]`), animating smoothly (`300ms cubic-bezier(0.32, 0.72, 0, 1)`,
      `motion-reduce:transition-none`) across width, edge translation, opacity,
      and visibility while applying `inert` + `aria-hidden="true"` when collapsed
      (zero `useEffect`, zero content squishing), independently scrollable
      (`.studio-scroll`: `overscroll-behavior: contain`, `scrollbar-gutter: stable`),
      organizing **"Acordes en esta hoja"** and **"Biblioteca de acordes"** into
      a single-row accessible segmented `tablist` (`"En esta hoja"` with live
      count badge when `> 0`, `"Biblioteca"`) with WAI-ARIA arrow/Home/End
      keyboard navigation and non-color-only active styling (WCAG 1.4.1).
      Defaults to `"Biblioteca"` on Create (or sheets with 0 chords) and
      `"En esta hoja"` on Edit when `usedChords.length > 0`, preserving shared
      voicing selection and library filters across tab switches and collapse
      cycles.
    - **Center content canvas (`<section aria-labelledby="chord-sheet-content-heading">`):**
      occupies `flex-1 min-w-0`, expanding smoothly across 100% of freed
      horizontal width whenever either or both side panels collapse, with a
      full-height monospace `<Textarea />` and polite character counter
      (`>= 40,000`). Whenever `KeyDetectionBanner` (`FR-9`) is active while the
      right metadata panel is closed (desktop collapsed or mobile drawer closed),
      renders that single banner non-intrusively above the center canvas instead
      of inside the hidden panel.
    - **Right collapsible panel (`<aside id="editor-metadata-panel" aria-label="Información de la hoja de acordes">`):**
      anchored flush to the right viewport edge, fixed inner studio width
      (`w-[18.5rem] xl:w-80`), animating symmetrically (`300ms cubic-bezier(0.32, 0.72, 0, 1)`,
      `motion-reduce:transition-none`) with `inert` + `aria-hidden="true"` when
      collapsed, independently scrollable (`.studio-scroll`), rendering the 5
      metadata fields (`Nombre`, `Instrumento`, `Tonalidad` + inline
      `KeyDetectionBanner` only when open, `Tempo (BPM)`, `Capotraste`) via
      single-mounted React Hook Form `<Controller>` inputs (preserving entered
      values seamlessly across collapse/expand and viewport changes with zero
      duplicate DOM IDs).
  - **Persistence & breakpoint adaptation:** Desktop collapse preferences
    (`leftPanelOpen`, `rightPanelOpen`, `hasCustomPanelLayout`) persist in
    `localStorage` via feature-scoped Zustand store
    (`features/chord-sheets/stores/chordSheetEditor.store.ts`) with safe
    fallback on corrupted storage (zero `useEffect`) *(amended by Spec
    `007-configuration` `FR-8`/`FR-12`: upgraded to two independent tri-state
    modes `editorLeftPanelMode` and `editorRightPanelMode`
    (`'auto' | 'open' | 'closed'`), consolidated into shared
    `usePreferencesStore` under `localStorage['melodium:preferences']` with
    legacy migration/cleanup, cross-device Firestore sync via
    `userPreferences/{uid}`, and configurable controls in `/settings`)*:
    - On `xl+` (`≥ 1280px`), both panels default to **open**.
    - On `lg` (`1024px–1279px`) before the user customizes layout
      (`!hasCustomPanelLayout`), starts adapted to preserve comfortable center
      width (Create: right open / left collapsed; Edit: left open / right
      collapsed); once toggled manually, user preferences apply persistently.
  - **Validation focus with closed metadata panel:** Submitting with a
    validation error on any metadata field (`name`, `tempo`, etc.) while the
    right panel/drawer is closed automatically expands the right panel (or
    opens the mobile right `Sheet`) and focuses the first invalid field
    (event-driven, zero `useEffect`).
  - **Mobile & tablet (`< lg`, `< 1024px`):** Preserves the left–center–right
    spatial metaphor with two animated slide-over `shadcn/ui` `Sheet` drawers
    (`300ms` enter / `250ms` exit, `cubic-bezier(0.32, 0.72, 0, 1)`,
    `fill-mode-both`, `fade-in-0`/`fade-out-0`, `motion-reduce:animate-none`)
    triggered from the paired toggle group in the studio bar: `"Acordes"` /
    `"Acordes (N)"` opens `Sheet side="left"` (tabbed `"En esta hoja"` /
    `"Biblioteca"`, staying open for multi-chord insertion and restoring caret
    on close); `"Información"` opens `Sheet side="right"` hosting the
    single-mounted metadata fields.
  - This 3-panel studio workspace (including **"Biblioteca de acordes"** and
    click-to-insert controls) appears **exclusively on Create and Edit**
    screens; the read-only Detail page (`/chord-sheets/:chordSheetId`) keeps
    its `FR-23` read-only layout unchanged.
- **FR-19 (Instrument Chord Library panel — `"Biblioteca de acordes"`):**
  - Resolves available chords dynamically from an instrument-keyed registry
    (`CHORD_CATALOG_BY_INSTRUMENT[instrument]`), starting with Guitarra
    (`'guitar'`) so future instruments plug in cleanly without UI refactoring.
    *(Amended by Spec `008-piano-instrument` `FR-2`/`FR-3`: registers the
    132-chord + real slash-bass Piano catalog with 2-octave SVG keyboard
    diagrams and inversions alongside Guitarra; further amended by Spec
    `009-chord-library` `FR-2`/`FR-8`: promotes the instrument registry, chord
    theory/catalog engine, SVG diagram primitives, and zero-dependency Web Audio
    synthesizer to `app/src/shared/` and adds click-to-listen audio playback to
    `ChordLibraryPanel`, `UsedChordsPanel`, and `ChordDiagramModal`.)*
  - Includes a curated, music-theory-verified catalog of **132 canonical guitar
    chords** (`12` roots `C`–`B` × `11` qualities: `Mayor`, `Menor`, `7`,
    `maj7`, `m7`, `sus2`, `sus4`, `dim`, `aug`, `add9`, `5`), each with `2–3`
    authentic playable voicings (open positions where natural plus movable
    CAGED/barre shapes).
  - Provides instant client-side filtering (strictly local editor state, **not**
    synced to URL params) without network calls:
    - Search input (`"Buscar acorde…"`) matching chord symbols case-insensitively
      and normalizing flat/Unicode/alias queries (`"Bb"`, `"B♭"`, `"F♯m"`,
      `"Dsus"`, `"B°"`).
    - Root-note filter chips (`"Todas"`, `C`, `C#`, `D`, `D#`, `E`, `F`, `F#`,
      `G`, `G#`, `A`, `A#`, `B`).
    - Quality select (`"Todos"` + 11 chord qualities).
    - **Batch rendering for `INP < 200ms`:** When no filter is active, renders
      batches of **24** chord cards with a `"Mostrar más"` button (`+24` per
      click); when any search, root, or quality filter is active, renders all
      matching chords immediately.
    - Polite result count and `"Limpiar filtros"` reset when no chords match.
  - Clicking **`Insertar`** on any chord card:
    - Inserts the chord symbol wrapped in square brackets (`[<Symbol>]`, e.g.
      `[Am]`, `[G/B]`) into `Contenido` at the user's current cursor/selection
      range (replacing selected text when `selectionStart !== selectionEnd`), or
      appends to the end of `Contenido` if the user has not yet interacted with
      the `<Textarea>` cursor (tracked via an event-driven ref, avoiding Edit
      mode's `selectionStart === 0` trap), with smart surrounding spaces so
      consecutive clicks build clean progressions (`[Am] [G] [C] `).
    - Marks the form dirty (`shouldDirty: true`).
    - On **desktop (`lg+`)**, restores focus and caret immediately after the
      inserted chord (event-driven, zero `useEffect`).
    - Inside the **mobile/tablet `Sheet` drawer (`< lg`)**, keeps the `Sheet`
      **open** so musicians can insert multiple chords in sequence (with a
      subtle confirmation toast/status `"Acorde <X> insertado"` and live count
      update) and restores focus + caret to `Contenido` when the `Sheet` closes.
    - If inserting would exceed the `50,000`-character limit, skips insertion
      without truncating and fires an informational Spanish Sonner toast
      (`"No hay espacio disponible: el límite es de 50,000 caracteres."`).
    - Disables while `isSubmitting === true`.
- **FR-20 (Dynamic Capotraste reflection on chord diagrams):**
  - Every diagram in both **"Acordes en esta hoja"** and **"Biblioteca de
    acordes"** updates live whenever `Capotraste` (`0–12`) changes (zero
    `useEffect`, derived directly from `useWatch({ control, name: 'capo' })`):
    - **`capo === 0` (`"Sin capo"`):** Draws a standard nut bar for `baseFret === 1`
      or a Spanish left fret label **`"Tr. N"`** (`Tr. 2`, `Tr. 5`, etc.) for
      higher positions; displays no transposition label.
    - **`capo > 0` (`"Traste N"`):** Preserves the written chord shape relative
      to the capo (consistent with guitar chord sheets & `FR-9`), showing a
      brief contextual note `"Posiciones relativas al capo"` in the sidebar:
      - For open-position shapes (`baseFret === 1`), draws a distinct,
        high-contrast branded **Capo clamp bar** across all 6 strings labeled
        `"Capo N"` (with no redundant fret numeral beneath the bar), keeping
        open-string `○` / muted `×` markers and relative fingerings (`1–4`).
      - For upper-neck shapes (`baseFret > 1`), displays a `"Capo N"` badge and
        shifts the left fret indicator to the actual physical fret in Spanish
        (**`"Tr. N"`**, where `N = capo + baseFret`, e.g., `"Tr. 4"` for a
        relative fret-2 shape with Capo 2). When `capo + maxFret > 19`, shows a
        subtle `"Traste alto (> 19)"` note.
      - Displays a **`Suena como <TransposedChord>`** pill on every chord card,
        transposing the chord's root (and optional slash bass) by `+capo`
        semitones into canonical sharp notation (e.g., `G` + Capo 2 → `"Suena
        como A"`, `D/F#` + Capo 2 → `"Suena como E/G#"`).
  - *(Amended by Spec `007-configuration` `FR-6`: capo clamp bar `"Capo N"` and
    Spanish `"Tr. N"` fret labels remain upright and legible when
    `leftHandedChords` mirrors string positions horizontally.)*
- **FR-21 (Live `"Acordes en esta hoja"` panel):**
  - Continuously extracts unique written bracketed chord symbols (`[Am]`, `[G]`)
    from `deferredContent` (`useDeferredValue(watchedContent)`, reusing the
    shared bracketed chord extractor from `detectMusicalKey.ts`) anywhere in
    `content` (both chord lines and inline within lyrics) in **order of first
    appearance**, ignoring unbracketed text and non-chord bracket tags like
    `[Verso]` or `[Coro]`.
  - Every valid bracketed chord—including single-letter chords `[A]` and `[E]`—is
    recognized immediately even as the sole chord in `Contenido`, with zero
    false positives from Spanish/English prose.
  - Deduplicates by written symbol (without outer brackets) after Unicode
    accidental normalization (`♯ → #`, `♭ → b`), preserving the user's written
    spelling as the card title (e.g., `[Bb]` displays `"Bb"` while resolving the
    `A#` diagram; `[G]` and `[G/B]` display as separate cards).
  - Displays live chord count badge, active capo badge when `capo > 0`, and a
    2-column grid of interactive chord diagram cards (capo-aware, shared
    voicing selection synced with the Library, and `Insertar` action).
  - Resolves enharmonic flat spellings (`Bb → A#`) and exact aliases
    (`sus → sus4`, `maj → major`, `M → major`, `min → m`, `° → dim`,
    `+ → aug`), falls back gracefully to the base chord diagram for slash
    chords not explicitly in the catalog (annotating `"Digitación base"`), and
    renders a calm neutral card (`"Diagrama no disponible"`) for unsupported
    exotic chords without hiding valid chords.
  - When no recognizable bracketed chords are present yet, displays a calm empty
    state: `"Escribe acordes entre corchetes (ej. [Am], [G]) en el contenido para ver sus diagramas aquí."`.
- **FR-22 (Accessible dual-theme SVG guitar chord diagrams):**
  - Renders each guitar diagram as pure inline `<svg>` with a **uniform fixed
    `viewBox`** across all cards (4 fret rows by default, 5 rows only when a
    voicing spans 5 frets, keeping identical card height across the 2-column
    grid): `6` strings ordered low E to high e, finger numerals `1–4` inside
    fretted dots, rounded barre bars, `○` open / `×` muted string markers,
    dynamic capo bar, Spanish `"Tr. N"` left fret labels, and voicing switcher
    `< 1/N >` (shared per canonical chord symbol across both panels without
    dirtying the form).
  - Uses semantic CSS theme tokens with WCAG AA contrast in both light and dark
    modes, exposes a descriptive Spanish `aria-label` on `<svg role="img">`,
    requires zero external image/network requests, and adds zero new npm
    packages. *(Amended by Spec `007-configuration` `FR-6`: supports the global
    `leftHandedChords` preference—mirroring strings `1ª`→`6ª` left-to-right,
    gauge taper, open/muted indicators, dots, and positive-width barres while
    keeping finger numerals, `"Tr. N"`, and `"Capo N"` upright and appending
    `", vista para zurdos"` to `aria-label`; amended by Spec `009-chord-library`
    `FR-2`/`FR-8`: `GuitarChordDiagram`, `PianoChordDiagram`, and
    `ChordDiagramCard` are promoted to `app/src/shared/components/ui/` and
    support optional non-nested click-to-listen Web Audio playback respecting
    active `capo`.)*
- **FR-23 (Always-visible read-only used chords on Detail page `/chord-sheets/:chordSheetId`, v1.3.0):**
  *(Amended by Spec `006-chord-sheet-detail` `FR-3`: desktop `lg+` now mounts
  the read-only `<UsedChordsPanel variant="studio" />` in a collapsible animated
  **left** studio panel `<aside id="detail-used-chords-aside">` mirroring the
  editor's spatial ergonomics, while `< lg` mobile/tablet opens a left
  slide-over `<Sheet>` triggered from the studio header's `Acordes (N)` button,
  replacing the stacked `DetailChordsMobileBar`. Strict read-only omission of
  `"Biblioteca"` and `"+ Insertar"`, live `capo` + transposition reflection,
  shared voicing cycling `< 1/N >`, and complete omission on `0`-chord sheets
  are preserved.)*
- **FR-24 (Custom decoupled chord-sheet content editor, monospace hybrid ChordPro reader, visual/applied transposition & callback-driven chord previews — Create & Edit only, v1.5.0):**
  - The center studio canvas renders a dedicated custom component
    (`ChordSheetContentEditor` composing pure `ChordSheetReader`) strictly
    decoupled from chord catalogs, stores, or modal data sources: it accepts
    raw content, view mode, transposition offset, and interaction callbacks
    (`onChordHover`, `onChordHoverEnd`, `onChordClick`), delegating diagram
    lookup and overlay rendering entirely to the parent (`ChordSheetForm`),
    keeping `ChordSheetReader` ready for future Detail reuse without changes.
  - **Quick-action song structure buttons (Write view only):**
    - Renders a single-row compact horizontal scrollable toolbar (`overflow-x-auto`
      on narrow mobile widths) with 7 buttons: `Intro`, `Verso`, `Pre-Coro`,
      `Coro`, `Puente`, `Solo`, `Outro`.
    - Clicking any section inserts `[<Section>]` at the active cursor position
      (or appends at the end when the user has not interacted with `Contenido`
      yet, matching `EC-34`), adding clean stanza line breaks and placing the
      caret on the new line underneath, marking `isDirty: true` and enforcing
      the `50,000`-character limit without silent truncation.
  - **Write & Read views (`Escritura` | `Lectura`):**
    - Defaults to `Escritura` on both Create and Edit; switching views never
      marks the form dirty (`isDirty` unchanged) and preserves form value and
      cursor position cleanly via RHF `<Controller name="content" />`.
    - While in `Lectura`, `+ Insertar` buttons in the left chord panel are
      disabled (while tab switching, filtering, and voicing cycling remain
      interactive).
    - `ChordSheetReader` renders in **monospace typography (`font-mono`)** per
      Constitution §2, highlighting section headers (`[Intro]`, `[Coro]`, etc.)
      with semantic accent styling and generous spacing, rendering lines with
      mixed chords & lyrics (`[Em]Me quieren [Bm]agitar`) in **hybrid ChordPro
      format** (each interactive chord button floating directly above its exact
      starting syllable) and chord-only lines (`[Am]   [G]`) as compact
      clickable chips preserving horizontal spacing above space-aligned lyrics.
    - **Reading font scale (`A− / % / A+`, synced with Detail `Spec 006 FR-7`):**
      In `Lectura`, the right side of the reading toolbar renders the shared
      `ReaderFontScaleControls` (`sm` `88%` · `md` `100%` · `lg` `119%` · `xl`
      `138%` in `rem`/`em`), persisting `readerFontScale` across Editor and
      Detail via `useChordSheetDetailStore` (`localStorage['melodium:chord-sheet-detail-ui']`),
      announcing adjustments via a polite `role="status"` live region (zero
      `useEffect`), remaining enabled on `0`-chord sheets, never dirtying
      `isDirty`, and leaving the `Escritura` `<Textarea>` font untouched.
  - **Visual & applied semitone transposition (`-11` to `+11`, canonical `#`):**
    - Available in `Lectura` (`−`, current offset pill + live key preview
      `Em → F#m` when `Tonalidad` is set, `+`, `"Restablecer"`, and
      `"Aplicar transposición"`), disabled cleanly when the sheet has `0` valid
      bracketed chords. *(Amended by Spec `008-piano-instrument` `FR-6`/`FR-7`:
      `Lectura` toolbar also mounts `ReadingInstrumentSwitcher` (`Guitarra` |
      `Piano`), automatically adapting Guitar sheets with `capo > 0` to real
      sounding pitch when viewed in Piano while keeping `"Aplicar
      transposición"` scoped strictly to `transposeSemitones`.)*
    - Preview changes (`semitones ≠ 0`) never mutate the underlying content or
      `isDirty`, persist across `Lectura ↔ Escritura` toggles, temporarily sync
      transposed chords into the left `"Acordes en esta hoja"` panel (with a
      `"Vista transpuesta (+N st)"` badge), and temporarily hide `FR-9`'s
      `KeyDetectionBanner` to prevent visual key contradiction.
    - Confirming `"Aplicar transposición"` via `AlertDialog` rewrites every
      valid `[Chord]` token in `content` (leaving section headers and lyrics
      untouched, enforcing the `50,000`-char bound), updates `Tonalidad` when
      previously selected (`Em → F#m`), resets visual offset to `0`, and marks
      the form dirty (`isDirty: true`) for explicit save.
    - Clicking `"Guardar hoja de acordes"` / `"Guardar cambios"` while an
      unapplied visual transposition (`semitones ≠ 0` with valid chords) is
      active opens a 3-action `AlertDialog` (`"Aplicar y guardar"`,
      `"Guardar tono original"`, `"Cancelar"`), chaining cleanly with
      `KeyDetectionDialog` (`FR-9`) when applicable. *(Amended by Spec
      `011-unbracketed-chords-detection` `FR-3`/`FR-5`:
      `UnbracketedChordsBanner` remains visible and actionable in `Lectura` as
      well as `Escritura` with deterministic `focus({ preventScroll: true })`
      handoff to the reader container on dismiss/adjust, and
      `UnbracketedChordsDialog` runs first in the atomic staged submit chain
      prior to `ApplyTranspositionDialog` (gated strictly on synchronous
      pre-wrap `activeSubmitTransposeSemitones !== 0`) so newly wrapped chords
      participate if the user applies an active pending transposition, with zero
      mutation if cancelled.)*
  - **Callback-driven chord previews (`Hover` & `Click/Tap`):**
    - Desktop mouse hover (`pointerType === 'mouse'`) triggers a single
      parent-owned, viewport-clamped, non-focusable floating preview card
      (`ChordPreviewHoverCard`, WCAG 3.2.1 & 1.4.13 — dismissible via `Escape`,
      scroll, or pointer leave) showing the chord diagram in exact order
      `visual transposition → diagram resolution → active capo`.
    - Clicking/tapping (or keyboard `Enter`/`Space` on) any chord opens a
      single parent-owned centered `Dialog` (`ChordDiagramModal` using
      `shared/components/shadcn/ui/dialog.tsx` on existing `radix-ui`) with an
      interactive `< 1/N >` voicing cycler synchronized with the left chord
      panel (`voicingBySymbol`), original-chord badge when transposed, capo
      context, and calm `"Diagrama no disponible"` fallback (`EC-33`).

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
- **Layout alignment:** All routes render inside `RootLayout` with a uniform
  full-viewport edge-to-edge sticky translucent header (`w-full h-14 px-4 sm:px-5`,
  preserving brand and `ThemeToggle` coordinates without horizontal shift across
  routes), global dual-theme ambient radial gradient, scroll-to-top route
  transitions, and consistent back-navigation links (`"Volver al inicio"`,
  `"Volver a hojas de acordes"`). *(Amended by Spec `004-portal-sidebar`:
  authenticated routes render inside the portal shell with the full-height left
  `PortalSidebar` + compact `h-14` top bar, auto-collapsing to mini-rail in
  studio mode, and removing `"Volver al inicio"` on the list page.)* List content
  stays within `max-w-[90rem]` with global footer *(per Spec
  `005-chord-sheets-list`)*; Detail, Create, and Edit opt into
  `handle: { layoutMode: 'studio' }` locking desktop height to `lg:h-dvh` and
  omitting the global footer to maximize workspace ergonomics (`FR-18`,
  `006-chord-sheet-detail`).
- **Home Hero card (`/`) update:**
  - **Hojas de acordes** retains its filled brand violet gradient, white text,
    and decorative `"Am · G · C · F"` motif, updates its badge to
    `"Disponible"`, adds a subtle directional affordance (`ArrowRight` icon,
    `aria-hidden="true"`), and navigates to `/chord-sheets`.
- **List view (`/chord-sheets`):** *(Superseded by Spec `005-chord-sheets-list`:
  wide `max-w-[90rem]` layout leading with `<h1>Hojas de acordes</h1>` +
  subtitle, prominent Melodium violet gradient `"Nueva hoja de acordes"`
  banner-card below, unified table container with full-width search + compact
  `Tonalidad` filter at top, sortable 6-column `md+` table with subtle chord
  preview under `Nombre` and compact `Editar`/`Eliminar` actions, and adaptive
  stacked rows with mobile sort control on `< md`.)*
- **Create & Edit views (`/chord-sheets/new`, `/chord-sheets/:id/edit`, v1.4.1):**
  - Full-width, full-height 3-panel collapsible studio workspace (`w-full`
    edge-to-edge, `lg:h-dvh`, no global footer) headed by a fixed translucent
    studio bar (`ChordSheetEditorHeader`): back link and live `<h1>` title on
    the left; paired panel toggles (`Acordes (N)` next to `Información`, with
    error indicator if invalid while closed) beside `"Cancelar"` and primary
    `"Guardar hoja de acordes"` / `"Guardar cambios"` on the right, plus
    compact metadata HUD pills when the right panel is closed.
    - **Left collapsible panel (`lg+`, `<aside>`):** Single-row segmented tabs
      (`"En esta hoja"` with count badge | `"Biblioteca"`) with full-height
      independent scroll (`.studio-scroll`), giving maximum vertical space to
      the 2-column SVG chord diagram grid, local library filters, shared
      voicing cycler, and `"Insertar"` actions.
    - **Center canvas (`flex-1 min-w-0`):** Clean elevated studio sheet surface
      expanding smoothly to fill all freed horizontal space when side panels
      collapse, hosting the full-height monospace `<Textarea />`, live
      `>= 40,000` char counter, and inline `KeyDetectionBanner` whenever the
      right panel is closed.
    - **Right collapsible panel (`lg+`, `<aside>`):** Clean single-column
      **Datos musicales** inspector (`Nombre`, `Instrumento` `Guitarra`,
      `Tonalidad` + inline `KeyDetectionBanner` when open, `Tempo (BPM)`, and
      `Capotraste` `Sin capo` / `Traste 1–12`) with independent scroll.
    - **Mobile & Tablet (`< lg`):** Center content canvas leads immediately;
      studio bar triggers left `Sheet side="left"` (tabbed Chords) and right
      `Sheet side="right"` (Metadata), auto-opening the right drawer on
      metadata validation errors.
- **Detail view (`/chord-sheets/:chordSheetId`):** *(Superseded by Spec
  `006-chord-sheet-detail`: full-viewport 2-panel Live Reading Studio without
  global footer, compact studio header with live musical badges + on-demand
  `Info` popover + discrete `Eliminar` icon button, collapsible left read-only
  `UsedChordsPanel` / `< lg` left `Sheet`, and full-width `ChordSheetReader`
  with hovercard/modal diagrams, temporary `-11..+11` transposition, and
  persisted `rem`/`em` `A− / A+` font scaling.)*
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
     `alert-dialog.tsx`, `skeleton.tsx`, `sheet.tsx`.
4. **`useMediaQuery` hook** (`app/src/shared/hooks/useMediaQuery.ts`, v1.4.0):
   - **Consumers (2 layers):** `shared/components/feedback/AppToaster.tsx`
     (replacing its inline `matchMedia` listener) and
     `features/chord-sheets/components/ChordSheetForm.tsx` (single-mounting
     desktop `<aside>` vs `< lg` mobile `<Sheet>` panels and `xl+` vs `lg`
     breakpoint adaptation).
   - **Why domain-agnostic:** Thin `useSyncExternalStore` wrapper over
     `window.matchMedia(query)` returning `boolean` (zero `useEffect`, zero
     feature or domain imports).
   - **Public contract:** `export function useMediaQuery(query: string): boolean`.
5. **Deferred promotions (stay in feature for v1):**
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
app/App (QueryClientProvider, TooltipProvider, RouterProvider, AppToaster)
  ├── app/bootstrap → features/auth (initAuthSession) + shared (theme.store)
  └── routes (NuqsAdapter → RootLayout → PortalSidebar) → features (auth, home, chord-sheets)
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
  (`max-w-[90rem]` with footer on List per Spec `005-chord-sheets-list`;
  full-width, full-height studio mode `w-full` without global footer on Detail,
  Create, and Edit per `FR-18` and Spec `006-chord-sheet-detail`, coexisting
  with the auto-collapsed `PortalSidebar` mini-rail per Spec
  `004-portal-sidebar`).
- **AC-3:** `/chord-sheets` displays only chord sheets authored by the
  logged-in user (`authorId == uid`, `type == 'chord-sheet'`), rendered inside
  the sortable 6-column table (`md+`) / adaptive stacked rows (`< md`) with
  prominent create banner-card, linked song titles with subtle detected chord
  previews, compact `"Editar"` / `"Eliminar"` actions, table skeletons,
  integrated empty-library state, empty-filter CTA, and error retry state
  *(amended by Spec `005-chord-sheets-list` `AC-1..AC-7`)*.
- **AC-4:** Searching by name (case- and accent-insensitive), filtering by any
  of the 24 American keys or `"Sin tonalidad"`, and sorting across all 6 table
  columns (`name`, `instrument`, `key`, `tempo`, `capo`, `updated` — default
  `updated-desc`, nulls always last; *amended by Spec `005-chord-sheets-list`
  `AC-3`/`AC-5`*) work accurately, synchronize to URL params (`?q=&key=&sort=`
  using `replace` + debounced search), persist across reloads and `"Volver a
  hojas de acordes"` from Detail, clear only `q`+`key` on `"Limpiar filtros"`
  (keeping `sort`), and recover safely from invalid query params.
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
- **AC-7:** `/chord-sheets/:chordSheetId` presents the read-only Live Reading
  Studio (`Spec 006-chord-sheet-detail` `AC-1..AC-8`) with title, musical badges
  (`Tonalidad`/`Tempo` omitted when `null`), creation/edited dates in the `Info`
  popover, interactive monospace `ChordSheetReader` with hover/click diagrams,
  temporary transposition, persisted `A− / A+` font scaling, transient network
  error retry state, and filter-preserving **Volver**, **Editar**, and discrete
  **Eliminar** controls.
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
  violations across List, Detail, Create, Edit, Chord Panels, Mobile Sheet, and
  Dialogs; WCAG 2.2 checks pass at `320px` and 200% zoom (including no keyboard
  trap on `Tab` in `<Textarea>`); zero new `useEffect` hooks and zero
  cross-feature imports exist; initial JS bundle stays `< 200KB` gzipped; unit
  test coverage ≥ 90% (excluding third-party generated
  `src/shared/components/shadcn/ui/**`).
- **AC-14:** On Create (`/chord-sheets/new`) and Edit
  (`/chord-sheets/:id/edit`), desktop (`xl+`) renders the full-width (`w-full`
  edge-to-edge), full-height 3-panel collapsible studio workspace (no global
  footer) with left and right panels anchored to their respective viewport
  edges, a fixed top studio bar grouping `Acordes` immediately beside
  `Información` next to `Cancelar` and `Guardar`, a collapsible animated
  **left** chord panel with segmented tabs (`"En esta hoja"` | `"Biblioteca"`),
  an expanding **center** content canvas, and a collapsible animated **right**
  metadata inspector (`Nombre`, `Instrumento`, `Tonalidad`, `Tempo`,
  `Capotraste`); collapsing either or both side panels smoothly animates them
  closed (`inert` + `aria-hidden="true"`, respecting `prefers-reduced-motion`),
  visibly widens the center editor to full viewport width, and persists in
  `localStorage`; on `lg` (`1024–1279px`) without prior custom preference,
  starts adapted to avoid cramping the center; on `< lg` mobile/tablet, paired
  studio bar buttons open animated left (`side="left"` chords) and right
  (`side="right"` metadata) `Sheet` drawers with zero horizontal overflow;
  Detail (`/chord-sheets/:id`) never shows the editor `"Herramientas de
  acordes"` / `"Biblioteca de acordes"` sidebar.
- **AC-19:** Submitting Create or Edit with an invalid metadata field (`Nombre`
  or `Tempo`) while the right metadata panel (desktop) or right `Sheet`
  (mobile) is closed automatically opens the metadata panel/drawer and focuses
  the first invalid field without `useEffect`; collapsing and re-expanding the
  right panel preserves all entered metadata values, and `KeyDetectionBanner`
  relocates cleanly to the top of the center canvas whenever the right panel is
  closed.
- **AC-15:** **"Biblioteca de acordes"** loads the 132-chord Guitarra catalog
  (`12` roots × `11` qualities, `2–3` voicings each), renders initial batches of
  `24` cards with `"Mostrar más"` when unfiltered (all matches when filtered),
  supports local search (including flat/alias queries like `Bb`, `Dsus`),
  root-note pills, quality filtering, shared voicing cycling (`1/N` synced
  across both panels without marking the form dirty), and click-to-insert
  writing the chord at the editor's cursor/selection (or end if untouched,
  keeping mobile `Sheet` open with subtle confirmation and restoring focus on
  close; showing Spanish toast if `50,000`-char limit would be exceeded) and
  marking `isDirty: true`.
- **AC-16:** Changing `Capotraste` (`0–12`) immediately updates all uniform-size
  SVG chord diagrams in both panels: `capo === 0` shows standard nut or Spanish
  `"Tr. N"` fret labels with no transposition pill; `capo > 0` displays
  `"Posiciones relativas al capo"`, renders a high-contrast **`Capo N`** clamp
  bar (for `baseFret === 1`, no extra fret numeral below it) or Spanish physical
  fret `"Tr. N"` (`N = capo + baseFret` for `baseFret > 1`, plus subtle
  `"Traste alto (> 19)"` note if `capo + maxFret > 19`), and displays a
  **`Suena como <TransposedChord>`** pill (including transposed slash basses).
- **AC-17:** **"Acordes en esta hoja"** updates live in order of first
  appearance as bracketed chords (`[Am]`, `[G]`) are typed or inserted anywhere
  in `Contenido` (both chord lines and inline inside lyrics, recognizing `[A]`
  and `[E]` immediately while ignoring unbracketed text and section labels like
  `[Verso]`), preserves written spelling (`[Bb]` shows `"Bb"` using `A#`'s
  diagram; `[G]` and `[G/B]` separate), maps exact aliases (`sus→sus4`,
  `maj→major`, `min→m`, `°→dim`, `+→aug`), falls back cleanly on slash and
  unsupported chords, and passes mathematical EADGBE fretboard pitch-class
  verification across all 132 chords and voicings.
- **AC-18:** On Detail (`/chord-sheets/:id`), *(amended by Spec
  `006-chord-sheet-detail` `AC-4`/`AC-7`)* when `sheet.content` contains at
  least one bracketed chord, desktop (`lg+`) renders the collapsible left
  read-only `<aside aria-label="Acordes en esta hoja">` reflecting live
  transposition, `sheet.capo`, and shared voicing cycling `< 1/N >` (zero
  `"Biblioteca de acordes"`, zero `"Insertar"`), and `< lg` opens a left
  slide-over `Sheet` drawer from `Acordes (N)` with zero page overflow at
  `320px`; sheets with `0` bracketed chords omit the panel, drawer, and toggle
  cleanly and pass `jest-axe`.
- **AC-20 (v1.5.0 — Quick structure sections & monospace hybrid Write/Read views):**
  On Create and Edit, the center canvas defaults to `Escritura` displaying the 7
  quick-action section buttons (`Intro`, `Verso`, `Pre-Coro`, `Coro`, `Puente`,
  `Solo`, `Outro`) in a mobile-safe horizontally scrollable row; clicking a
  section inserts `[<Section>]` with clean line breaks and marks `isDirty: true`.
  Switching to `Lectura` hides section buttons, disables `+ Insertar` in the
  left chord panel, preserves content via `<Controller>` without dirtying, and
  renders monospace (`font-mono`) formatted sections, elevated chords above
  syllables (`[Em]Me quieren [Bm]agitar`), and space-aligned chord lines with
  the shared `A− / % / A+` reading font scale synced with Detail (`Spec 006 FR-7`)
  without dirtying the form, zero `jest-axe` violations, and zero `320px` page
  overflow.
- **AC-21 (v1.5.0 — Visual & applied transposition `-11..+11` with submit guard):**
  In `Lectura`, stepping semitones (`-11..+11`) updates displayed chords and
  temporarily syncs `"Acordes en esta hoja"` (`"Vista transpuesta (+N st)"`)
  while hiding `KeyDetectionBanner` (`FR-9`), keeping `isDirty` unchanged, and
  retaining the offset across `Lectura ↔ Escritura` toggles; controls disable
  cleanly on chordless sheets. Confirming `"Aplicar transposición"` rewrites
  chords in `content`, updates `Tonalidad` if set (`Em → F#m`), resets offset to
  `0`, and marks `isDirty: true`; submitting with an unapplied visual
  transposition prompts `"Aplicar y guardar"` / `"Guardar tono original"` /
  `"Cancelar"`.
- **AC-22 (v1.5.0 — Decoupled hover preview & click modal with shared voicings):**
  `ChordSheetContentEditor` and `ChordSheetReader` emit `onChordHover`,
  `onChordHoverEnd`, and `onChordClick` without importing chord catalogs;
  desktop mouse hover displays a non-blocking, viewport-clamped, `Escape`-dismissible
  diagram preview reflecting transposition + capo, and clicking/tapping opens
  the centered `ChordDiagramModal` (`Dialog`) whose `< 1/N >` voicing cycler
  stays synchronized with `"Acordes en esta hoja"` and `"Biblioteca de acordes"`.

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
    - `guitarChords.test.ts`: verifies all `132` guitar chords (`12` roots ×
      `11` qualities) have ≥ 2 playable voicings, mathematically proves every
      single voicing produces the exact required pitch classes on standard
      EADGBE tuning, and verifies `transposeChordSymbol` across frets `0–12`
      (including slash chords), flat-to-sharp resolution (`Bb → A#`), slash base
      fallback, and library search/root/quality filters.
    - `extractUsedChords.test.ts`: verifies order of first appearance,
      deduplication, Spanish/English lyric rejection, flat/Unicode resolution,
      unsupported chord fallback, and `insertChordIntoText` smart spacing +
      `50,000`-char guard.
    - `GuitarChordDiagram.test.tsx` & `ChordSheetsSidebar.test.tsx`: verifies
      `capo === 0` vs `capo > 0` (capo bar, physical fret offset `capo + baseFret`,
      `"Suena como ..."` pill), finger numerals `1–4`, `O`/`X`, barre bars,
      voicing cycling without dirtying form, live `"Acordes en esta hoja"`,
      library filters, mobile `Sheet` drawer open/Escape/close, and `jest-axe`
      zero violations.
    - `ChordSheetForm.test.tsx`: exact Spanish validation errors + `setFocus` on
      first error, `text`/`inputMode="numeric"` tempo handling, `>= 40,000` char
      counter, leading-space preservation, standard `Tab` behavior, clicking
      `"Insertar"` from chord panels at cursor (marking `isDirty: true` and
      updating `"Acordes en esta hoja"` live), inline key detection (`Aplicar` /
      `Ignorar` / auto-reset on changed detection, capo-independent),
      submit-time `KeyDetectionDialog` (`Usar <Key> y guardar` / `Guardar sin
      tonalidad` / `Cancelar` & `Escape`), Edit-mode non-reprompt when `content`
      untouched on `key: null` sheet, Edit `!isDirty` disabled submit, explicit
      key never overridden, double-submit prevention, `jest-axe` zero violations.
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
    - Chord library & live used chords panels (`AC-14`–`AC-17`): desktop right
      sidebar rendering both panels, searching/filtering chords, clicking
      `"Insertar"` inserting chords into `Contenido` and updating `"Acordes en
      esta hoja"` live, changing `Capotraste` to `Traste 2` showing `Capo 2` +
      `"Suena como A"` on `G`, cycling voicings, and mobile `320px` `Sheet`
      drawer with zero horizontal overflow.
    - Dual theme parity and mobile `320px` reflow verification.
- **Quality & Governance Gates:**
  - Coverage ≥ 90% (Constitution §4, excluding third-party generated
    `src/shared/components/shadcn/ui/**`).
  - `pnpm typecheck`, `pnpm lint`, `pnpm test:coverage`, `pnpm test:rules`,
    `pnpm e2e`, `pnpm build` (bundle budget check), zero `useEffect` & zero
    cross-feature import audit, `firebase-security-rules-auditor` audit (`5/5`),
    and Spec 002 amendment check.

## 9. Out of Scope
- Sheet-wide chord text transposition (rewriting chords inside `content` or
  capo-adjusted sounding-key detection in `FR-9`; v1.2.0 only displays a
  `"Suena como ..."` sounding-pitch badge on chord diagrams).
- Visual chord-over-lyric rendering of `[Am]Letra` in Detail view *(delivered in
  Spec `006-chord-sheet-detail`)*.
- Latin chord recognition (`Do Sol Lam`) inside `detectMusicalKey`.
- Visual section-tag highlighting (`[Verso]`, `[Coro]`) or auto-scroll stage
  mode.
- Copy-to-clipboard button, print/PDF export, or the **"Biblioteca de acordes"**
  catalog / chord insertion on the read-only Detail page
  (`/chord-sheets/:chordSheetId`).
- Instruments other than Guitarra (`piano`, `ukulele`, `bass`), although the
  catalog registry is keyed by `InstrumentId` for future instruments. *(`piano`
  delivered in Spec `008-piano-instrument`; `ukulele` and `bass` remain out of
  scope.)*
- Audio playback/strumming of chord diagrams.
- Sharing, public links, or collaborative editing between users.
- Server-side cursor pagination or list virtualization (to be evaluated when
  personal libraries exceed hundreds of compositions).
- The **Mis composiciones**, **Repertorios**, **Tablaturas**, and
  **Partituras** modules (remain upcoming on Home).

## 10. Implementation Notes
- Place back links and module headings inside the Chord Sheets pages and own
  `<Suspense>` inside `ChordSheetsLayout.tsx`. `RootLayout.tsx` provides
  global route-change scroll-to-top (`PUSH`/`REPLACE`/`POP`, zero `useEffect`)
  and translucent sticky header (`data-slot="app-header"`) over the global
  dual-theme ambient gradient in `app/src/index.css`.
- Wrap `<RootLayout />` inside `<NuqsAdapter>` (from
  `nuqs/adapters/react-router/v7`) in `app/src/routes/app.router.tsx` so `nuqs`
  operates inside React Router context.
- Install `shadcn/ui` primitives (`input`, `textarea`, `label`, `select`,
  `alert-dialog`, `skeleton`, `sheet`) exclusively under
  `app/src/shared/components/shadcn/ui/` and exclude
  `src/shared/components/shadcn/ui/**` from Vitest coverage in
  `app/vite.config.ts`.
- Export pure `extractChordTokens(content)` from `detectMusicalKey.ts` so key
  detection and the live `"Acordes en esta hoja"` panel share one single
  lyric-safe chord parser; keep the guitar chord catalog (`guitarChords.ts`)
  and SVG diagram renderer (`GuitarChordDiagram.tsx`) 100% pure/zero-dependency
  and merge `contentTextareaRef` with `register('content').ref` for event-driven
  cursor insertion without `useEffect`.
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
  state inside the table container directly beneath the prominent `"Nueva hoja
  de acordes"` banner-card *(amended by Spec `005-chord-sheets-list` `FR-9`: no
  duplicated second create CTA button; never confuses empty library with an
  empty filter state, even if URL has active `?q=`/`?key=` params)*.
- **EC-2:** User has chord sheets (`> 0`), but active search/key filters yield
  `0` matches → renders `"No encontramos hojas de acordes con esos filtros"`
  with `"Limpiar filtros"` resetting `q` + `key` while keeping `sort`.
- **EC-3:** Search query uses different casing or omits/adds Spanish accents
  (e.g. `"cancion"` vs `"Canción de Otoño"`, `"ACÚSTICA"` vs `"acustica"`) →
  matches reliably via Unicode NFD diacritic stripping.
- **EC-4:** Tampered or invalid URL search params (e.g.
  `/chord-sheets?key=H#&sort=invalid` or legacy `?sort=created-desc`) → fall
  back silently to defaults (`key='all'`, `sort='updated-desc'` per Spec
  `005-chord-sheets-list`) without throwing.
- **EC-5:** Optional fields omitted (`key === null`, `tempo === null`,
  `capo === 0`) → table renders muted `"—"` for null key/tempo (with
  screen-reader labels and always sorted last) and `"Sin capo"` for `capo === 0`
  *(amended by Spec `005-chord-sheets-list` `EC-1`)*; Detail displays
  `"Guitarra"` and `"Sin capo"` and **omits** `Tonalidad`/`Tempo` chips cleanly
  without empty gaps; list filter `"Sin tonalidad"` (`key=none`) isolates
  sheets with `key === null`.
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
- **EC-11:** Unbracketed chords (`"Am  G  C  F"`), lyric-only `content`
  (`"A veces miro al cielo\nE imagino el mar\nAm I dreaming?"`), section labels
  (`"[Verso]"`, `"[Coro 1]"`), bracketed phrases with spaces (`"[Am G]"`),
  Latin chords (`"[Do] [Sol]"`), or lowercase tokens (`"[am] [g]"`) →
  `detectMusicalKey` returns `null` and `extractUsedChords` returns `[]`; no
  inline suggestion and no submit dialog.
- **EC-12:** Bracketed relative major vs minor progressions (`"[Am] [G] [C] [F]"`
  → `Am`, `"[C] [G] [Am] [F]"` → `C`, `"[Am] [Dm] [E7] [Am]"` → `Am`), inline
  bracketed chords in lyrics (`"Hoy [Am]vuelvo a [G]cantar [C]contigo [F]"` →
  `Am`), 2-chord progressions (`"[Am] [G]"` → `Am`), Unicode chord symbols
  (`[B°]`, `[F♯m]`, `[B♭]`, `[Bm7(b5)]`), flat notation (`"[Bb] [F] [Gm] [Eb]"`
  → `A#`), and sheets with `capo > 0` (`"[G] [D] [Em] [C]"` + Capo 2 → `G`,
  written shapes) → detected deterministically and mapped cleanly to the
  canonical 24-key sharp catalog.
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
- **EC-19:** User modifies form fields and clicks `"Cancelar"`, back
  link, browser Back, or the sidebar Melodium brand / navigation links *(amended
  from header logo by Spec `004-portal-sidebar`)* → unsaved-changes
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
- **EC-31:** Bracketed flat, Unicode, or alias chord spellings in `Contenido` or
  library search (`"[Bb]"`, `"[Eb]"`, `"[Bbm7]"`, `"[F♯m]"`, `"[B°]"`,
  `"[Dsus]"`, `"[Cmaj]"`, `"[Amin]"`, `"[C+]"`) → normalize cleanly to the
  canonical sharp guitar catalog while preserving the user's written title
  without brackets (e.g. `"[Bb]"` displays `"Bb"` in `"Acordes en esta hoja"`
  using `A#`'s diagram; `[F#m]` and `[F♯m]` deduplicate to one card). Single
  bracketed chords—including `[A]` and `[E]`—display immediately while bare
  unbracketed tokens (`C`, `G`, `Am`) and section tags (`[Verso]`) are ignored.
- **EC-32:** Slash chords in `Contenido` (e.g., `G/B`, `D/F#`) → display as
  separate cards from their base chord (`G` and `G/B` both appear if written),
  render their base chord diagram with a subtle `"Digitación base"` caption,
  and transpose **both** root and bass note in `"Suena como ..."` when
  `capo > 0` (e.g., `D/F#` + Capo 2 → `"Suena como E/G#"`).
- **EC-33:** Exotic or unsupported chord extensions written in `Contenido`
  (e.g., `C13b9`, `F#7#9`) → appear in `"Acordes en esta hoja"` with a calm
  neutral `"Diagrama no disponible"` card without breaking or hiding valid
  chords.
- **EC-34:** Clicking `"Insertar"` on a chord:
  - When `Contenido` has not been interacted with yet (including Edit mode
    where DOM `selectionStart` defaults to `0`) → appends cleanly at the end
    with smart spacing.
  - When text is selected (`selectionStart !== selectionEnd`) → replaces the
    selection with the chord symbol (preserving surrounding spacing) and places
    caret immediately after it.
  - Inside the mobile `< lg` `Sheet` → keeps the `Sheet` open for rapid
    multi-chord insertion (with subtle confirmation) and restores focus/caret
    to `Contenido` when the `Sheet` closes.
  - When inserting would exceed `50,000` characters → skips insertion safely
    without truncating and shows Spanish toast
    `"No hay espacio disponible: el límite es de 50,000 caracteres."`.
- **EC-35:** Changing `Capotraste` (`0` → `2` → `5` → `12` → `0`) while
  composing → all uniform-`viewBox` SVG diagrams, `"Capo N"` bars, Spanish
  `"Tr. N"` physical fret labels (`capo + baseFret`), `"Traste alto (> 19)"`
  note (when `capo + maxFret > 19`), and `"Suena como ..."` badges update
  instantaneously in both panels without resetting selected voicings or
  invoking `useEffect`.
- **EC-36:** Cycling chord voicings (`1/2 → 2/2`) on any diagram card in either
  panel → synchronizes that canonical chord's voicing across both
  `"Acordes en esta hoja"` and `"Biblioteca de acordes"` using local sidebar
  state and never marks the form dirty (`isDirty` stays unchanged).
- **EC-37:** Editing a `50,000`-character chord sheet with both studio panels
  open on `1280×720` / `1440×900` → `extractUsedChords` runs on
  `useDeferredValue(watchedContent)`, the unfiltered Library renders in batches
  of `24` (`"Mostrar más"`), and left/center/right panes use independent
  `.studio-scroll` (`overscroll-behavior: contain`, `scrollbar-gutter: stable`)
  containers inside the `lg:h-dvh` shell so typing and capo switches stay
  `< 200ms` INP with zero double page scrollbars.
- **EC-38:** Opening the mobile/tablet `< lg` dual `Sheet` drawers at `320px`
  width → left trigger omits `(0)` when empty (`"Acordes"` vs `"Acordes (N)"`)
  and opens `Sheet side="left"` (tabbed `"En esta hoja"` / `"Biblioteca"`),
  right trigger (`"Información"`) opens `Sheet side="right"` (metadata fields),
  both trap keyboard focus, close on `Escape`, restore focus cleanly (returning
  caret to `Contenido` after chord insertion), and produce zero page-level
  horizontal overflow.
- **EC-39:** Viewing Detail (`/chord-sheets/:id`) *(amended by Spec
  `006-chord-sheet-detail` `EC-1..EC-4`)*:
  - Sheet contains `0` bracketed chords → omits the left `<aside>`, `Acordes`
    toggle button, and mobile chords `Sheet` completely, and disables
    transposition controls with `"Sin acordes para transponer"`.
  - Sheet contains bracketed chords with `capo > 0` → left `<aside>` / mobile
    `Sheet`, hovercard, and modal reflect live transposition first and then
    `sheet.capo` (`Capo N`, `"Tr. N"`, `"Suena como ..."`, `"Posiciones
    relativas al capo"`) with zero `"Insertar"` buttons and shared `< 1/N >`.
  - Navigating between two distinct chord sheet IDs resets transposition,
    local voicing, and overlays cleanly via keyed subcomponent mount (zero
    `useEffect`) while keeping persisted reading preferences.
- **EC-40:** Collapsing the right metadata panel (or closing the mobile right
  `Sheet`) after editing fields, or attempting to save with an invalid/blank
  `Nombre` or `Tempo` while closed → entered values persist via RHF
  `<Controller>`, `KeyDetectionBanner` relocates cleanly to the center canvas
  while closed, and submitting with a metadata error automatically opens the
  right panel/drawer and focuses the first invalid field; corrupt `localStorage`
  panel preferences fall back cleanly to defaults without throwing.
- **EC-41 (v1.5.0):** Clicking a quick section button (`+ Intro`, `+ Coro`)
  before focusing `Contenido` (including in Edit mode) appends cleanly at the
  end with stanza separation (matching `EC-34`); clicking when inserting would
  exceed `50,000` chars aborts safely with the Spanish limit toast.
- **EC-42 (v1.5.0):** Switching `Escritura ↔ Lectura` preserves the exact
  `Contenido` text via RHF `<Controller>` and `lastSelectionRef` without marking
  the form dirty; attempting to submit with blank `Contenido` while in `Lectura`
  auto-switches to `Escritura` and focuses the `<Textarea>`.
- **EC-43 (v1.5.0):** Opening `Lectura` on a lyric-only or section-only sheet
  (`0` valid bracketed chords) disables transposition controls cleanly with an
  informative cue so `Tonalidad` can never be mutated without chords.
- **EC-44 (v1.5.0):** Applying transposition on a sheet near `50,000` characters
  where natural-to-sharp expansion (`[A]` → `[A#]`) exceeds `50,000` chars
  aborts cleanly with the Spanish limit toast and preserves original content;
  re-transposing flats (`[Bb]` +1 → `[B]`, then -1 → `[A#]`) normalizes to
  canonical `#` notation.
- **EC-45 (v1.5.0):** Submitting a dirty sheet while an unapplied visual
  transposition (`semitones ≠ 0`) is active opens the confirmation dialog
  (`"Aplicar y guardar"` / `"Guardar tono original"` / `"Cancelar"`); selecting
  `"Aplicar y guardar"` rewrites chords + `Tonalidad` (or feeds the transposed
  content into `FR-9` `KeyDetectionDialog` if `Tonalidad` was empty).
- **EC-46 (v1.5.0):** Hovering a chord near any viewport edge clamps
  `ChordPreviewHoverCard` inside the viewport without stealing focus
  (WCAG 3.2.1), dismisses immediately on `Escape` (WCAG 1.4.13), scroll, or
  opening `ChordDiagramModal`; clicking a slash chord (`[D/F#]`) or exotic chord
  (`[C13b9]`) applies `transposition → resolution → capo` cleanly (showing
  `"Digitación base"` / `"Diagrama no disponible"` as appropriate) and restores
  focus to the clicked chord button on close.
