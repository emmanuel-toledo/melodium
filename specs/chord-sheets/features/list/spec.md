# Spec — Chord Sheets List, Filtering & Sorting

**Module:** [`chord-sheets`](../../module.md)
**Feature:** `list`
**Status:** Implemented
**Legacy Origin:** `005-chord-sheets-list` (consolidated with `003` FR-5/6/7/12, `004` FR-9, `007` FR-4, `008` FR-9, `010` FR-1)

---

## 1. Overview & Goal

Deliver Melodium's authenticated **Hojas de acordes** consultation workspace at `/chord-sheets` as a spacious, scannable musician-first table experience inside the portal shell:

1. Wide fluid canvas (`max-w-[90rem]`) leading with the editorial heading and a prominent tokenized brand-gradient **Create Banner-Card** (`"Nueva hoja de acordes"`).
2. Unified elevated table container combining an integrated full-width search bar, compact **Instrumento original** and **Tonalidad** filters (all synced to URL search params via `nuqs`), an accessible 6-column sortable table on `md+` (`Nombre` with subtle detected chord preview, `Instrumento original`, `Tonalidad`, `BPM`, `Capotraste`, `Modificación`, plus compact `Reproducir`, `Editar`, and `Eliminar` actions), and adaptive stacked rows with a compact sort bar on mobile (`< md`).

## 2. User Stories

- As an authenticated musician on `/chord-sheets`, I see only my own chord sheets and can start a new one in a single click from the prominent create banner.
- As a musician with guitar and piano songs, I can search by name (ignoring accents/casing), filter by **Instrumento original** (`Guitarra` / `Piano`) and **Tonalidad** (including `"Sin tonalidad"`), sort ascending or descending by clicking any column header, and keep my active filters in the URL across reloads and detail/playback round-trips.
- As a musician on a phone (`< 768px`), I browse my sheets in clean stacked rows with a compact sort bar and quick `Reproducir`, `Editar`, and `Eliminar` actions with zero horizontal overflow.

## 3. Functional Requirements

- **FR-1 (Wide layout & vertical hierarchy):**
  - Renders inside `RootLayout` (`PortalSidebar`, compact header, global footer; no redundant `"Volver al inicio"` link) using `mx-auto flex w-full max-w-[90rem] flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8`.
  - Vertical hierarchy: (1) `<h1>Hojas de acordes</h1>` + subtitle `"Crea, consulta y organiza tus hojas de acordes para guitarra y piano."`, (2) `ChordSheetCreateBanner`, (3) unified elevated surface (`rounded-2xl border border-border bg-card shadow-xs`) hosting loading/error/empty states or toolbar + table/mobile list.
- **FR-2 (Prominent Create Banner-Card — `ChordSheetCreateBanner`):**
  - Semantic `<Link to="/chord-sheets/new">` with valid HTML5 phrasing `<span>` children only.
  - Styled via `var(--brand-gradient)` and `var(--brand-gradient-ink)` (harmonizing with all 5 curated OKLCH accent palettes while maintaining `≥ 7.8:1` white contrast), contained height (`min-h-[7rem]`), decorative chord motif (`aria-hidden="true"`), leading `+` medallion, title `"Nueva hoja de acordes"`, concise subtitle, and trailing pill `"Crear hoja"` + `ArrowRight` honoring `prefers-reduced-motion`.
- **FR-3 (Integrated search, instrument & key toolbar — `ChordSheetToolbar`):**
  - Spans the top of the table container (`border-b border-border/80`), stacking vertically below `md` (`flex-col md:flex-row`).
  - Full-width name search (`type="search"`, `enterKeyHint="search"`, case- and diacritic/accent-insensitive substring match via Unicode NFD, clear `X` button, `16px` mobile font size).
  - Compact **Instrumento original** `<Select>` (`md:w-56`: `"Todos los instrumentos"`, `"Guitarra"`, `"Piano"`).
  - Compact **Tonalidad** `<Select>` (`md:w-48`: `"Todas las tonalidades"`, `"Sin tonalidad"` `'none'`, grouped `"Mayores"` `C–B` and `"Menores"` `Cm–Bm`).
  - Polite status strip (`aria-live="polite"`, e.g. `"12 hojas de acordes"` / `"Mostrando 3 de 12 hojas de acordes"`) and conditional `"Limpiar filtros"` button resetting `q`, `instrument`, and `key` while preserving active `sort`.
- **FR-4 (Sortable 6-column table on `md+` — `ChordSheetsTable`):**
  - Built on `shadcn/ui` `Table`, wrapped in keyboard-scrollable `overflow-x-auto` region (`role="region"`, `aria-labelledby`, `tabIndex={0}`) with visually hidden `<caption className="sr-only">Lista de hojas de acordes</caption>`.
  - 6 sortable columns + non-sortable `Acciones`:
    1. **Nombre** (`name`): `<th scope="row">` containing semantic `<Link to="/chord-sheets/:id" state={{ fromSearch }}>` and, when bracketed chords exist, an `aria-hidden="true"` monospace strip of up to 5 unique written chord symbols (`Am · G · C · F`, `+N` overflow) via lightweight `extractUsedChordSymbols(content)`.
    2. **Instrumento original** (`instrument`): dynamic `<InstrumentIcon />` (`Guitar` / `Piano`) + `"Guitarra"` / `"Piano"`.
    3. **Tonalidad** (`key`): monospace `<Badge>` when non-null, or muted `—` (`sr-only: "Sin tonalidad"`).
    4. **BPM** (`tempo`): monospace `tabular-nums` `"<N> BPM"`, or muted `—` (`sr-only: "Sin tempo"`).
    5. **Capotraste** (`capo`): for Guitarra, outline `<Badge>` `"Traste N"` (`capo > 0`) or muted `"Sin capo"` (`capo === 0`); for Piano, muted `—` (`sr-only: "No aplica"`).
    6. **Modificación** (`updated`): `<time dateTime={...}>` in period-free short Spanish date (`formatShortSpanishDate`, `tabular-nums`).
    7. **Acciones** *(non-sortable)*: right-aligned compact icon actions (`size-9 rounded-full`) with desktop `Tooltip`:
       - **Reproducir** (`Play`, `aria-label="Reproducir <name>"`) → `/chord-sheets/:id/play` forwarding `{ fromSearch, returnTo, returnOrigin: 'list' }`.
       - **Editar** (`aria-label="Editar <name>"`) → `/chord-sheets/:id/edit` forwarding `{ fromSearch }`.
       - **Eliminar** (`aria-label="Eliminar <name>"`) → opens `DeleteChordSheetDialog`.
  - Clicking empty row whitespace (outside interactive links/buttons and with empty text selection) navigates to Detail preserving `fromSearch`.
- **FR-5 (Accessible column sorting & 12 typed sort modes):**
  - Each sortable `<th scope="col">` wraps a `<button type="button" aria-description="Ordenable">` (static column title); `aria-sort="ascending" | "descending"` lives exclusively on the active `<th>`. External `<p role="status" className="sr-only">` announces sort changes in Spanish.
  - 12 supported modes (`updated-desc` default, `updated-asc`, `name-asc/desc`, `instrument-asc/desc`, `key-asc/desc`, `tempo-asc/desc`, `capo-asc/desc`):
    - Clicking active column toggles `asc` ↔ `desc`; clicking inactive column activates its default (`desc` for `updated`, `asc` for others).
    - Typed comparisons: Spanish `Intl.Collator('es', { sensitivity: 'base', numeric: true })` (`name`, `instrument`), canonical `MUSICAL_KEYS` index (`key`), numeric (`tempo`, `capo`), raw `updatedAt.getTime()` (`updated`).
    - Nulls (`key === null`, `tempo === null`, and Piano rows under `capo`) **always sort last** in both `asc` and `desc`.
    - Deterministic tie-breaking: `updatedAt` desc → `createdAt` desc → `id` asc.
- **FR-6 (URL synchronization via `nuqs`):**
  - Syncs `?q=&instrument=&key=&sort=` with `history: 'replace'`, `clearOnDefault: true`, and `200ms` debounce on `q`.
  - Omits defaults (`q=""`, `instrument="all"`, `key="all"`, `sort="updated-desc"`); invalid/legacy params (`?sort=created-desc`, `?instrument=ukulele`, `?key=H#`) fall back silently to defaults.
- **FR-7 (Adaptive mobile `< md` stacked rows):**
  - Below `768px` (`useMediaQuery('(min-width: 768px)')`, single-mounted), renders a compact mobile sort bar (column `<Select>` for all 6 columns + `Ascendente`/`Descendente` toggle) above semantic `<ul><li>` rows showing linked title, chord strip, metadata chips (omitting capo on Piano rows), and compact `Reproducir` / `Editar` / `Eliminar` actions.
- **FR-8 (Async, empty & delete states):**
  - **Loading:** full-width table skeleton (`aria-busy="true"`).
  - **Empty library (`sheets.length === 0`, regardless of URL filters):** warm empty state inside the table surface (`"Aún no tienes hojas de acordes"`) pointing to the banner above (no duplicate giant create CTA).
  - **Empty filtered results (`sheets.length > 0 && filtered === 0`):** toolbar + `"No encontramos hojas de acordes con esos filtros"` + `"Limpiar filtros"`.
  - **Error:** retryable destructive `Alert` (`"No pudimos cargar tus hojas de acordes."` + `"Reintentar"`).
  - **Delete:** `DeleteChordSheetDialog` invalidating list queries and transitioning directly to empty-library state if the final sheet was deleted while filtered.

## 4. Non-Functional Requirements

- **Accessibility (WCAG 2.2 AA):** Proper table semantics (`caption`, `thead`, `tbody`, `th[scope]`, `aria-sort`), keyboard-scrollable table region (`tabIndex={0}`), WCAG 2.2 SC 2.5.8 target sizes (`≥ 24×24px`; `size-9` `36×36px` mobile action buttons & `h-9` mobile sort controls), `16px` mobile search input, AA contrast across light/dark and all 5 OKLCH accents, zero `jest-axe` violations.
- **Performance (`Constitution §6`):** Lazy route chunk keeping initial entry bundle `< 200 kB` gzipped; `LCP < 2.5s`, `INP < 200ms` (lightweight `extractUsedChordSymbols` avoids diagram lookup per row), `CLS < 0.1`; zero `useEffect`.
- **Engineering & Language:** Strictly `app → features/chord-sheets → shared`; Spanish UI copy; coverage `≥ 90%`.

## 5. UI/UX & Canonical Spanish Copy

- **Heading & subtitle:** `"Hojas de acordes"` · `"Crea, consulta y organiza tus hojas de acordes para guitarra y piano."`
- **Banner:** `"Nueva hoja de acordes"`, pill `"Crear hoja"`
- **Toolbar:** `"Buscar por nombre…"`, `"Todos los instrumentos"`, `"Todas las tonalidades"`, `"Sin tonalidad"`, `"Limpiar filtros"`
- **Columns:** `"Nombre"`, `"Instrumento original"`, `"Tonalidad"`, `"BPM"`, `"Capotraste"`, `"Modificación"`, `"Acciones"`
- **Actions:** `"Reproducir"`, `"Editar"`, `"Eliminar"`
- **Empty & error:** `"Aún no tienes hojas de acordes"`, `"No encontramos hojas de acordes con esos filtros"`, `"No pudimos cargar tus hojas de acordes."`, `"Reintentar"`

## 6. Acceptance Criteria

- **AC-1:** `/chord-sheets` displays only the signed-in user's chord sheets inside `max-w-[90rem]` with heading, tokenized create banner-card linking to `/chord-sheets/new`, and unified table surface.
- **AC-2:** Desktop (`md+`) renders all 6 sortable columns + `Acciones`; defaults to `updated-desc` (`aria-sort="descending"` on `Modificación` only); nulls (including Piano capo) always sort last; sort updates announce via Spanish `role="status"`.
- **AC-3:** `Nombre` links to Detail forwarding `fromSearch` with up to 5 detected chords (`+N` overflow); row whitespace click navigates without hijacking text selection or action buttons; `Reproducir`, `Editar`, and `Eliminar` operate cleanly.
- **AC-4:** Accent/case-insensitive search, `Instrumento original`, `Tonalidad` (including `"Sin tonalidad"`), and column `sort` sync to URL (`?q=&instrument=&key=&sort=`), survive reloads and Detail/Playback returns, recover safely from invalid params, and `"Limpiar filtros"` resets `q`, `instrument`, and `key` while keeping `sort`.
- **AC-5:** Mobile (`< md`) renders stacked rows with zero horizontal overflow, omits Piano capo chips, includes `Reproducir`/`Editar`/`Eliminar`, and offers a 6-column + direction mobile sort bar.
- **AC-6:** Loading, empty-library (including after deleting the final sheet while filtered), empty-filter, and retryable error states render cleanly with zero `jest-axe` violations and ≥ 90% coverage.

## 7. Edge Cases

- **EC-1:** Sheet with `tempo: null`, `key: null`, or `instrument: 'piano'` → renders `—` with `sr-only` label and sorts last in both `asc` and `desc`.
- **EC-2:** Sheet with `0` bracketed chords omits chord strip cleanly; `> 5` unique chords displays first 5 + `+{rest}`.
- **EC-3:** Unbreakable 120-char title at `320px` and `1024px` wraps/truncates safely with zero horizontal page overflow.
- **EC-4:** Invalid/legacy URL params (`?sort=created-desc`, `?instrument=ukulele`, `?key=bogus`) fall back silently to defaults.
- **EC-5:** Selecting text inside a table row or clicking `Reproducir`/`Editar`/`Eliminar` never triggers row-click navigation.
- **EC-6:** Deleting the user's final chord sheet while filters are active transitions immediately to the empty-library state.
- **EC-7:** `formatResultSummary` shows `"1 hoja de acordes"` / `"<N> hojas de acordes"` whenever `visibleCount === totalCount` and `"Mostrando <visible> de <total> hojas de acordes"` when filtered down to a subset (`visibleCount < totalCount`); pending Firestore `serverTimestamp` writes hydrate cleanly via `snap.data({ serverTimestamps: 'estimate' })`.

## 8. Test Plan

- **Unit & integration (Vitest):** `tests/features/chord-sheets/{filterAndSortChordSheets,formatChordSheet,extractUsedChords,chordSheet.service,chordSheet.queries,chordSheet.mutations,ChordSheetsListPage}.test.ts(x)` and `tests/features/chord-sheets/components/list/ChordSheetsTable.test.tsx` covering all 12 sort modes, null/Piano-capo sort-last invariants, deterministic tie-breakers, diacritic-insensitive search, URL `nuqs` param sync & invalid param fallback, desktop 6-column table vs mobile stacked rows, row-click text-selection guard, loading/empty/error/delete states (`≥ 90%` coverage).
- **Accessibility (`jest-axe`):** Zero violations across desktop table (`aria-sort`, `th[scope]`, keyboard-scrollable region) and mobile stacked list (`320px` reflow).
- **E2E (Playwright):** `tests/e2e/chord-sheets.spec.ts` verifying create-banner flow, filtering/sorting persistence across reloads and Detail/Playback round-trips, and permanent deletion.

## 9. Out of Scope

- Server-side cursor pagination or list virtualization (evaluated when personal libraries reach hundreds of songs).
- Bulk multi-row selection or export actions.
