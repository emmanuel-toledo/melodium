# Spec 005 — Chord Sheets List Redesign

**Status:** Draft
**Version:** 1.0.0
**Amends / Supersedes:**
- `specs/003-chord-sheets-mvp/spec.md` (`FR-1` list container width, `FR-5`, `FR-6`, `FR-7`, `§5 UI/UX — List view`, `AC-2` list container width, `AC-3`, `AC-4`, `EC-1`, `EC-4`, `EC-5`) — replaces the 3-column card grid and `"Ordenar por"` desktop dropdown on `/chord-sheets` with a wide layout (`max-w-[90rem]`), a prominent Melodium brand violet create banner-card, an integrated full-width search + compact key filter toolbar, a sortable 6-column data table (`md+`) with musical chord previews, and adaptive stacked rows (`< md`). Detail, Create, Edit, Firestore schema, Security Rules, and chord diagrams remain completely unchanged.

## 1. Overview & Goal
Redesign the authenticated **Hojas de acordes** consultation screen (`/chord-sheets`) to feel more expressive, spacious, and unmistakably musician-first alongside the portal left sidebar (`004-portal-sidebar`):

1. Expand the content frame from `max-w-5xl` (`1024px`) to a wide fluid canvas (`w-full max-w-[90rem]`, `1440px`) with balanced horizontal breathing room (`px-4 sm:px-6 lg:px-8`) so wide viewports never feel empty on the sides or cramped.
2. Lead with the editorial page title + subtitle, immediately followed by a prominent full-width **Create Banner-Card** (`"Nueva hoja de acordes"`) in Melodium's signature violet gradient with contained height (~`112–128px`) so the search bar and top table rows remain visible above the fold.
3. Replace the card grid with a unified elevated table surface featuring an edge-to-edge search bar paired with a compact **Tonalidad** filter at the top, followed by an accessible sortable 6-column table on `md+` (`Nombre`, `Instrumento`, `Tonalidad`, `BPM`, `Capotraste`, `Modificación`, plus `Acciones`) and adaptive stacked rows with a compact sort bar on mobile (`< md`).

## 2. User Stories
- As a musician browsing `/chord-sheets`, I see an inviting, high-contrast create banner right beneath the heading so starting a new chord sheet is always unmistakable and one click away.
- As a musician with a growing song library, I scan all my chord sheets effortlessly in a wide table showing name (with detected chords preview), instrument, musical key, BPM, capo, and last modified date, and I can sort ascending or descending by clicking any column header.
- As a musician searching for a song, I type into a wide search input spanning the top of the table (optionally narrowing by musical key) and have my search, key filter, and column sort preserved in the URL across reloads and detail round-trips.
- As a musician on a phone (`< 768px`), I browse my chord sheets in clean stacked rows with a compact sort control and comfortable Edit/Delete buttons without awkward horizontal table scrolling.

## 3. Functional Requirements
- **FR-1 (Wide page layout & vertical hierarchy):**
  - `ChordSheetsListPage` renders inside `RootLayout` (portal shell with `PortalSidebar`, compact header, and global footer) using `mx-auto flex w-full max-w-[90rem] flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8`.
  - Top-to-bottom vertical hierarchy:
    1. Editorial heading block: `<h1>Hojas de acordes</h1>` and subtitle `"Crea, consulta y organiza tus hojas de acordes de guitarra."`. *(Amended by Spec `008-piano-instrument` `FR-9`: subtitle updated to `"Crea, consulta y organiza tus hojas de acordes para guitarra y piano."`.)*
    2. Prominent Create Banner-Card (`ChordSheetCreateBanner`) linking to `/chord-sheets/new`.
    3. Unified elevated table surface (`rounded-2xl border border-border bg-card shadow-xs`) containing loading skeleton, error alert, empty library state, or integrated search/filter toolbar + sortable table/mobile list.
- **FR-2 (Prominent Create Banner-Card — `ChordSheetCreateBanner`):**
  - Renders as a semantic `<Link to="/chord-sheets/new">` containing valid HTML5 phrasing `<span>` elements only (no headings inside `<a>`).
  - Uses Melodium's brand violet gradient surface with constant high-contrast white text in both light and dark themes *(amended by Spec `007-configuration` `FR-4`: gradient surface and CTA pill ink tokenized via `var(--brand-gradient)` and `var(--brand-gradient-ink)` so the banner harmonizes with all 5 curated accent palettes while keeping constant white text contrast `≥ 7.8:1`)*, contained height (`min-h-[7rem]`), subtle decorative musical chord motif (`aria-hidden="true"`), leading `+` icon medallion, title `"Nueva hoja de acordes"`, concise musician-focused subtitle, and trailing pill cue `"Crear hoja"` + `ArrowRight` icon with subtle hover/press motion honoring `prefers-reduced-motion`.
- **FR-3 (Integrated full-width search & compact key filter bar — `ChordSheetToolbar`):**
  - Lives directly at the top of the table container, spanning the full width of the table (`border-b border-border/80`).
  - Primary row: full-width search input (`flex-1 min-w-0`, `type="search"`, `enterKeyHint="search"`, case- and accent-insensitive name matching, clear `X` button when non-empty, `16px` minimum font size on coarse/mobile screens to prevent iOS zoom) paired on the right with the compact **Tonalidad** `<Select>` (`Todas las tonalidades`, `Sin tonalidad`, grouped `Mayores` and `Menores`). *(Amended by Spec `008-piano-instrument` `FR-9`: adds a compact **Instrumento original** `<Select>` filter (`Todos los instrumentos`, `Guitarra`, `Piano`) synced in URL `?instrument=` and reset by `"Limpiar filtros"`.)*
  - Removes the desktop `"Ordenar por"` dropdown (replaced by clickable table column headers).
  - Secondary status strip: polite live summary (`aria-live="polite"`, e.g. `"12 hojas de acordes"` / `"Mostrando 3 de 12 hojas de acordes"`) and conditional `"Limpiar filtros"` button (resets only `q` and `key`, preserving active `sort`).
- **FR-4 (Sortable 6-column data table on `md+` — `ChordSheetsTable`):**
  - Built on `shadcn/ui` `Table` primitives (`app/src/shared/components/shadcn/ui/table.tsx`).
  - Wrapped in a keyboard-scrollable container (`overflow-x-auto`, `role="region"`, `aria-labelledby={captionId}`, `tabIndex={0}`) with visually hidden `<caption id={captionId} className="sr-only">Lista de hojas de acordes</caption>`.
  - Renders 6 sortable columns plus non-sortable **Acciones**:
    1. **Nombre** (`name`): `<th scope="row">` containing semantic `<Link to="/chord-sheets/:id" state={{ fromSearch }}>` and, when bracketed chords exist in `content`, a subtle `aria-hidden="true"` monospace chord strip showing up to 5 unique written chord symbols (`Am · G · C · F` plus `+N` overflow) extracted via pure lightweight `extractUsedChordSymbols(content)` (zero fretboard diagram resolution).
    2. **Instrumento** (`instrument`): `Guitar` icon + localized instrument name (`"Guitarra"`). *(Amended by Spec `008-piano-instrument` `FR-9`: column renamed to **Instrumento original** with dynamic `Guitar` / `Piano` icon and `"Guitarra"` / `"Piano"` label.)*
    3. **Tonalidad** (`key`): high-contrast monospace `<Badge>` when non-null, or muted `—` (`<span className="sr-only">Sin tonalidad</span><span aria-hidden="true">—</span>`).
    4. **BPM** (`tempo`): monospace `tabular-nums` (`"120 BPM"`) when non-null, or muted `—` (`<span className="sr-only">Sin tempo</span><span aria-hidden="true">—</span>`).
    5. **Capotraste** (`capo`): outline `<Badge>` `"Traste N"` when `capo > 0`, or muted `"Sin capo"` when `capo === 0`. *(Amended by Spec `008-piano-instrument` `FR-9`: Piano rows render muted `—` with `sr-only` `"No aplica"` on desktop, omit capo on mobile stacked rows, and sort nulls-last under `capo-asc`/`capo-desc`.)*
    6. **Modificación** (`updated`): `<time dateTime={sheet.updatedAt.toISOString()}>` formatted in short Spanish date (`formatShortSpanishDate(sheet.updatedAt)`) in `tabular-nums`.
    7. **Acciones** *(non-sortable)*: right-aligned compact icon actions (`size-9 rounded-full`) with `Tooltip` (`"Editar"` / `"Eliminar"`) and exact accessible names `"Editar <name>"` (link to `/chord-sheets/:id/edit` forwarding `state={{ fromSearch }}`) and `"Eliminar <name>"` (button opening `DeleteChordSheetDialog`). *(Amended by Spec `010-chord-sheet-playback-viewer` `FR-1`: adds a quick `"Reproducir"` icon `<Link>` (`Play` icon, `aria-label="Reproducir <name>"`) linking to `/chord-sheets/:id/play` and forwarding `{ fromSearch, returnTo }` without triggering row-click detail navigation.)*
  - Clicking empty whitespace in a table row (excluding interactive controls `a`/`button` and active text selection) navigates to the sheet's detail page while preserving `<Link>` for keyboard, middle-click, and Cmd/Ctrl+Click.
- **FR-5 (Accessible column sorting & status announcements):**
  - Every sortable column `<th scope="col">` contains a `<button type="button" aria-description="Ordenable">` keeping only the column name (never mutating label text to `"Ordenar ascendente"`).
  - `aria-sort="ascending"` or `aria-sort="descending"` is set **exclusively** on the currently sorted `<th>` and omitted on all other headers (never `aria-sort="none"`, never on `<button>`).
  - Visual sort arrows (`ArrowUp` / `ArrowDown` / `ArrowUpDown`) are strictly decorative (`aria-hidden="true"`).
  - A single visually hidden `<p role="status" className="sr-only">` mounted outside `<table>` announces sort updates in Spanish (e.g. `"Ordenado por BPM, ascendente, 8 filas"`); `<table>` never carries `aria-live`.
- **FR-6 (12 sort modes, null-last ordering & deterministic tie-breaking):**
  - Supported `ChordSheetSort` values: `'updated-desc'` *(default)*, `'updated-asc'`, `'name-asc'`, `'name-desc'`, `'instrument-asc'`, `'instrument-desc'`, `'key-asc'`, `'key-desc'`, `'tempo-asc'`, `'tempo-desc'`, `'capo-asc'`, `'capo-desc'`.
  - Clicking the active column toggles `asc` ↔ `desc`. Clicking an inactive column activates its default direction (`'desc'` for `'updated'`; `'asc'` for `'name'`, `'instrument'`, `'key'`, `'tempo'`, `'capo'`).
  - Underlying typed comparison (never sorting formatted display strings):
    - `name` & `instrument`: Spanish `Intl.Collator('es', { sensitivity: 'base', numeric: true })`.
    - `key`: canonical musical index in `MUSICAL_KEYS` (`C..B`, then `Cm..Bm`); `key === null` always sorts **last** in both `asc` and `desc`.
    - `tempo`: raw numeric BPM; `tempo === null` always sorts **last** in both `asc` and `desc`.
    - `capo`: raw numeric fret (`0..12`).
    - `updated`: raw `updatedAt.getTime()`.
  - Deterministic tie-breaking: `updatedAt` desc → `createdAt` desc → `id` asc.
- **FR-7 (URL synchronization via `nuqs`):**
  - Synchronizes `q`, `key`, and `sort` (`?q=&key=&sort=`) with `history: 'replace'`, `clearOnDefault: true`, and `200ms` debounce on `q`.
  - Omits default values (`q=""`, `key="all"`, `sort="updated-desc"`) for clean URLs.
  - Invalid or legacy query params (e.g. `?sort=created-desc` or `?sort=invalid`) fall back silently to defaults (`updated-desc`, `key='all'`).
- **FR-8 (Adaptive stacked rows on mobile `< md`):**
  - Below `768px` (`useMediaQuery('(min-width: 768px)')`, single-mounted without `useEffect`), renders a compact mobile sort bar (column `<Select>` for all 6 columns + `Ascendente`/`Descendente` toggle button) above stacked semantic list items (`<ul><li>`) displaying title `<Link>`, compact Edit/Delete buttons, subtle chord strip, and metadata chips with zero horizontal overflow. *(Amended by Spec `010-chord-sheet-playback-viewer` `FR-1`: includes the compact `"Reproducir"` icon link alongside Edit/Delete on mobile rows.)*
- **FR-9 (Integrated loading, empty & error states):**
  - **Loading:** full-width table skeleton (`aria-busy="true"`) matching desktop columns / mobile stacked rows.
  - **Empty library (`sheets.length === 0`):** warm empty state inside the table surface (`"Aún no tienes hojas de acordes"` + concise hint pointing to the create banner above) without duplicating a second big create CTA button.
  - **Empty filtered results (`sheets.length > 0 && filteredSheets.length === 0`):** renders toolbar + `"No encontramos hojas de acordes con esos filtros"` + `"Limpiar filtros"` button inside the table surface.
  - **Error:** accessible destructive `Alert` with `"Reintentar"`.

## 4. Non-Functional Requirements
- **Accessibility (WCAG 2.2 AA):** proper table semantics (`caption`, `thead`, `tbody`, `th[scope]`, `aria-sort`), keyboard scrollability (`tabIndex={0}` on region), visible `:focus-visible`, AA contrast in light & dark themes, reduced-motion compliance, and zero `jest-axe` violations across desktop and mobile modes.
- **Performance:** pure lightweight `extractUsedChordSymbols` avoids diagram resolution per row; `INP < 200ms`; zero `useEffect`.
- **Engineering (Constitution §3):** strict `app → features → shared`, zero cross-feature imports, dead `ChordSheetCard.tsx` removed, coverage ≥ 90%.

## 5. Acceptance Criteria
- **AC-1:** `/chord-sheets` renders inside `max-w-[90rem]` with heading + subtitle at top, prominent violet gradient `"Nueva hoja de acordes"` banner-card directly below, and the unified table surface underneath.
- **AC-2:** Clicking the Create Banner-Card navigates to `/chord-sheets/new`.
- **AC-3:** Desktop (`md+`) renders all 6 sortable columns (`Nombre`, `Instrumento`, `Tonalidad`, `BPM`, `Capotraste`, `Modificación`) + `Acciones`; default order is `updated-desc` (`aria-sort="descending"` on `Modificación` only); clicking any column toggles `asc` ↔ `desc` with `aria-sort` exclusive to the active `<th>`, nulls (`—`) always last, and a Spanish `role="status"` announcement.
- **AC-4:** Column `Nombre` displays the detail `<Link>` plus up to 5 detected chords (`Am · G · C · F`, `+N` overflow) underneath; clicking free row space or the title opens Detail forwarding `fromSearch`; `Editar` and `Eliminar` work cleanly without triggering row navigation.
- **AC-5:** Search input spans the main width above the table alongside the compact `Tonalidad` filter (no desktop `"Ordenar por"` dropdown); search, key filter, and column sort sync with URL params (`?q=&key=&sort=`), survive reloads and Detail back navigation, and `"Limpiar filtros"` resets only `q` and `key` while keeping `sort`.
- **AC-6:** Mobile (`< md`) renders stacked rows with zero horizontal overflow plus a compact column + direction sort bar supporting all 6 columns.
- **AC-7:** Empty library (`0` sheets) renders inside the table container without duplicating a second giant create button; filtered empty state renders `"Limpiar filtros"`; loading renders table skeletons; error renders retryable alert.
- **AC-8:** Zero new `useEffect` hooks, zero `jest-axe` violations, `pnpm typecheck`, `pnpm lint`, `pnpm build`, unit coverage ≥ 90% on all modified/new modules, and Playwright E2E pass 100%.

## 6. Edge Cases
- **EC-1:** Sheet with `tempo: null` and `key: null` → renders `—` with screen-reader text (`Sin tempo`, `Sin tonalidad`) and always sorts after populated rows in both `asc` and `desc`.
- **EC-2:** Sheet with `0` bracketed chords → omits the monospace chord strip cleanly with no empty vertical gap; sheet with `> 5` unique chords displays the first 5 + `+{rest}`.
- **EC-3:** Long unbreakable 120-character title at `320px` and `1024px` → wraps/truncates safely without blowing out table or mobile row width.
- **EC-4:** Legacy or tampered URL param `?sort=created-desc` or `?sort=bogus` → falls back silently to `updated-desc` without crashing.
- **EC-5:** User selects text inside a table row (`window.getSelection().toString().length > 0`) → row click does not accidentally navigate away.
- **EC-6:** Clicking `Editar` or `Eliminar` inside a table row → does not trigger row-click detail navigation.
- **EC-7:** Deleting the user's final chord sheet while filters are active → transitions cleanly to the integrated empty-library state.
- **EC-8:** Keyboard-only user tabbing through sortable column headers, activating `Enter`/`Space`, and scrolling table region → focus remains on the activated sort button and sort state announces politely via `role="status"`.
