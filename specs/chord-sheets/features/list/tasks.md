# Tasks — Chord Sheets List, Filtering & Sorting

**Module:** [`chord-sheets`](../../module.md)
**Feature:** `list`
**Spec:** [`spec.md`](./spec.md)
**Plan:** [`plan.md`](./plan.md)

---

## Phase 1 — Data Layer, Filtering & Sorting Engine
- [x] **T1.1** Implement `apis/services/chordSheet.service.ts` (`listChordSheetsByAuthor`, `deleteChordSheet`, defensive instrument/capo hydration, `serverTimestamps: 'estimate'`), `apis/queries/chordSheet.queries.ts` (`useChordSheets`), and `apis/mutations/chordSheet.mutations.ts` (`useDeleteChordSheet`).  
  Refs: Module §4.3, FR-8. Done when: `chordSheet.service.test.ts`, `chordSheet.queries.test.ts`, and `chordSheet.mutations.test.ts` pass ≥ 90%.
- [x] **T1.2** Implement `utils/filterAndSortChordSheets.ts` (Unicode NFD accent/case-insensitive search, `instrument` & `key` filters including `'none'`, 12 typed column sort modes with nulls-last for `key`, `tempo`, and Piano `capo`, and deterministic tie-breakers), `utils/extractUsedChords.ts` (`extractUsedChordSymbols`), and `utils/formatChordSheet.ts` (Spanish short dates).  
  Refs: FR-3..FR-5, EC-1, EC-2 (D1, D3, D5). Done when: `filterAndSortChordSheets.test.ts`, `extractUsedChords.test.ts`, and `formatChordSheet.test.ts` pass 100%.
- [x] **T1.3** Implement `hooks/useChordSheetFilters.ts` synchronizing `?q=&instrument=&key=&sort=` via `nuqs` (`history: 'replace'`, `200ms` debounce on `q`, `updated-desc` default, invalid param fallback, `clearFilters` preserving `sort`, `toggleColumnSort`).  
  Refs: FR-6, AC-4, EC-4 (D7). Done when: URL filter & sort synchronization passes unit and E2E tests.

## Phase 2 — List UI Components & `ChordSheetsListPage`
- [x] **T2.1** Create `components/list/ChordSheetCreateBanner.tsx` (semantic `<Link to="/chord-sheets/new">` with phrasing `<span>` children, tokenized `var(--brand-gradient)` & `var(--brand-gradient-ink)`, contained height).  
  Refs: FR-2 (D2). Done when: banner renders with AA contrast across all 5 accents and light/dark themes.
- [x] **T2.2** Create `components/list/ChordSheetToolbar.tsx` (full-width `16px`-mobile search input + clear button, compact `Instrumento original` `<Select>`, compact `Tonalidad` `<Select>`, polite live summary, `"Limpiar filtros"`) and `components/list/ChordSheetEmptyState.tsx` (integrated empty-library vs empty-filter states).  
  Refs: FR-3, FR-8. Done when: toolbar reflows cleanly from `320px` to `1440px` without clipping.
- [x] **T2.3** Create `components/list/ChordSheetsTable.tsx` (single-mounted `md+` 6-column sortable `shadcn/ui` `Table` with chord preview, `"Instrumento original"` + dynamic `<InstrumentIcon />`, Piano `—` capo cell, row-click navigation guarding text selection, quick `Reproducir` / `Editar` / `Eliminar` icon actions, external `role="status"` announcer, and `< md` adaptive stacked rows + mobile sort bar) and delete legacy `ChordSheetCard.tsx`.  
  Refs: FR-4, FR-5, FR-7, AC-2, AC-3, AC-5 (D4, D6). Done when: `ChordSheetsTable.test.tsx` passes desktop, mobile, and `jest-axe` checks.
- [x] **T2.4** Implement `pages/ChordSheetsListPage.tsx` (`max-w-[90rem]`, removing redundant `"Volver al inicio"` link, wiring table skeletons, retryable error `Alert`, and `DeleteChordSheetDialog` handling final-sheet deletion while filtered).  
  Refs: FR-1, FR-8, AC-1, AC-6, EC-6. Done when: `ChordSheetsListPage.test.tsx` passes with zero `jest-axe` violations.

## Phase 3 — Automated Tests, Quality Gates & Sign-Off
- [x] **T3.1** Verify full unit, accessibility (`jest-axe`), and Playwright E2E coverage in `tests/features/chord-sheets/{ChordSheetsListPage,components/list/ChordSheetsTable,filterAndSortChordSheets,extractUsedChords,formatChordSheet,chordSheet.service,chordSheet.queries,chordSheet.mutations}.test.ts(x)` and `tests/e2e/chord-sheets.spec.ts`.  
  Refs: AC-1..AC-6, EC-1..EC-7. Done when: `pnpm test:coverage` (≥ 90%) and `pnpm e2e tests/e2e/chord-sheets.spec.ts` pass 100%.
- [x] **T3.2** Run `pnpm typecheck`, `pnpm lint`, zero-`useEffect` audit, and `pnpm build`.  
  Refs: Constitution §3, §5. Done when: all automated gates exit 0.
- [ ] **T3.3** Record explicit user sign-off on `chord-sheets/list` to promote status from `Implemented` to `Done`.  
  Refs: Constitution §4. Done when: user signs off and status is updated in `spec.md` and `specs/README.md`.
