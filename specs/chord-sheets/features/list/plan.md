# Plan — Chord Sheets List, Filtering & Sorting

**Module:** [`chord-sheets`](../../module.md)
**Feature:** `list`
**Spec:** [`spec.md`](./spec.md)

---

## 1. Architecture & Boundaries

- Strictly inside `app/src/features/chord-sheets/`, consuming `@/shared/*` (`table.tsx`, `select.tsx`, `input.tsx`, `tooltip.tsx`, `skeleton.tsx`, `useMediaQuery`, `InstrumentIcon`, `formatInstrument`) with zero cross-feature imports and zero `useEffect`.
- Fetches all author chord sheets via single owner-scoped Firestore equality query (`useChordSheets(authorId)`) and executes accent-insensitive search, instrument/key filtering, and 12-mode typed column sorting purely on the client.

## 2. File Layout

### List UI & Hooks (`app/src/features/chord-sheets/`)
- `pages/ChordSheetsListPage.tsx` — `max-w-[90rem]` layout composing heading, `ChordSheetCreateBanner`, loading/error/empty states, `ChordSheetToolbar`, `ChordSheetsTable`, and `DeleteChordSheetDialog`.
- `components/list/ChordSheetCreateBanner.tsx` — Tokenized (`var(--brand-gradient)` / `var(--brand-gradient-ink)`) semantic `<Link to="/chord-sheets/new">` banner-card.
- `components/list/ChordSheetToolbar.tsx` — Full-width search input + `Instrumento original` `<Select>` + `Tonalidad` `<Select>` + polite live count + `"Limpiar filtros"`.
- `components/list/ChordSheetsTable.tsx` — Single-mounted `md+` sortable 6-column `shadcn/ui` `Table` vs `< md` stacked rows + compact mobile sort bar + external `role="status"` sort announcer + quick `Reproducir` / `Editar` / `Eliminar` actions.
- `components/list/ChordSheetEmptyState.tsx` — Differentiated integrated empty-library vs empty-filter states.
- `hooks/useChordSheetFilters.ts` — `nuqs` URL sync (`?q=&instrument=&key=&sort=`, `history: 'replace'`, `200ms` debounce on `q`, `clearOnDefault: true`, `clearFilters` preserving `sort`, `toggleColumnSort`, `currentSearch`).
- `utils/filterAndSortChordSheets.ts` — Pure NFD diacritic-insensitive search, instrument/key filters, 12-mode typed sorting with nulls-last (`key`, `tempo`, Piano `capo`), and deterministic tie-breakers.
- `utils/extractUsedChords.ts` — Lightweight `extractUsedChordSymbols(content)` for row chord previews without diagram lookup.
- `utils/formatChordSheet.ts` — Period-free Spanish short dates (`formatShortSpanishDate`), capo & BPM labels.

### Tests (`app/tests/`)
- `app/tests/features/chord-sheets/{chordSheet.service,chordSheet.queries,chordSheet.mutations}.test.ts`
- `app/tests/features/chord-sheets/ChordSheetsListPage.test.tsx`
- `app/tests/features/chord-sheets/components/list/ChordSheetsTable.test.tsx`
- `app/tests/features/chord-sheets/filterAndSortChordSheets.test.ts`
- `app/tests/features/chord-sheets/extractUsedChords.test.ts`
- `app/tests/features/chord-sheets/formatChordSheet.test.ts`
- `app/tests/e2e/chord-sheets.spec.ts`

## 3. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | Owner-scoped equality Firestore query + pure client-side search, filtering, and 12-mode sorting | Enables accent-insensitive substring search and true Spanish locale collation without Firestore composite index sprawl or extra reads. | FR-3, FR-5 |
| D2 | Wide `max-w-[90rem]` container + compact ~`112–128px` `var(--brand-gradient)` Create Banner-Card | Eliminates side whitespace beside `PortalSidebar` while keeping toolbar and top table rows visible above the fold across all 5 accents. | FR-1, FR-2 |
| D3 | Lightweight `extractUsedChordSymbols(content)` per row | Displays up to 5 chords under song titles without resolving 132 SVG diagrams per row, protecting `INP < 200ms`. | FR-4, EC-2 |
| D4 | Semantic `<th scope="col" aria-sort>` + inner `<button>` + external `role="status"` | Strictly satisfies WCAG 2.2 sortable table semantics without noisy `aria-live` chatter on `<table>`. | FR-4, FR-5 |
| D5 | Nulls-last sorting across `key`, `tempo`, and Piano `capo` | Keeps unpopulated / non-applicable (`—`) rows consistently at the bottom in both `asc` and `desc`. | FR-5, EC-1 |
| D6 | Single-mounted `md+` Table vs `< md` stacked rows via `useMediaQuery('(min-width: 768px)')` | Prevents duplicate DOM controls and provides native mobile readability with zero `useEffect`. | FR-7 |
| D7 | `nuqs` URL sync (`history: 'replace'`, `200ms` debounced `q`) + `fromSearch` router state | Prevents history pollution on typing, survives reloads and Detail/Edit/Playback round-trips, and recovers silently from invalid params. | FR-6, AC-4, EC-4 |

## 4. Verification Strategy

- `cd app && pnpm typecheck && pnpm lint`
- `cd app && pnpm exec vitest run --coverage tests/features/chord-sheets/ChordSheetsListPage.test.tsx tests/features/chord-sheets/components/list/ChordSheetsTable.test.tsx tests/features/chord-sheets/filterAndSortChordSheets.test.ts tests/features/chord-sheets/extractUsedChords.test.ts tests/features/chord-sheets/formatChordSheet.test.ts`
- `cd app && pnpm build`
- `cd app && pnpm e2e tests/e2e/chord-sheets.spec.ts`
