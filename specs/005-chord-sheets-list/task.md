# Tasks — 005 Chord Sheets List Redesign

## Phase 1 — Specs & SDD traceability
- [x] **T1.1** Create `specs/005-chord-sheets-list/{spec.md,plan.md,task.md}` and register `005-chord-sheets-list` in `specs/README.md`.
- [x] **T1.2** Amend `specs/003-chord-sheets-mvp/spec.md` (`FR-1`, `FR-5`, `FR-6`, `FR-7`, `§5 UI/UX`, `AC-2`, `AC-3`, `AC-4`, `EC-1`, `EC-4`, `EC-5`) in lockstep per Constitution §4.

## Phase 2 — Shared Table primitive & sorting/filter foundation
- [x] **T2.1** Add `shadcn/ui` `table.tsx` in `app/src/shared/components/shadcn/ui/table.tsx` and review imports.
- [x] **T2.2** Update `chordSheet.type.ts`, `chordSheetConstants.ts`, `extractUsedChords.ts` (`extractUsedChordSymbols`), `filterAndSortChordSheets.ts` (12 sort modes, null-last, parse/toggle helpers), and `useChordSheetFilters.ts` (`nuqs` sync, `updated-desc` default).

## Phase 3 — Redesigned UI components & `ChordSheetsListPage`
- [x] **T3.1** Create `ChordSheetCreateBanner.tsx` (prominent Melodium violet gradient banner-card CTA).
- [x] **T3.2** Update `ChordSheetToolbar.tsx` (full-width search + compact `Tonalidad` filter, removing desktop `"Ordenar por"` dropdown) and `ChordSheetEmptyState.tsx` (integrated empty states).
- [x] **T3.3** Create `ChordSheetsTable.tsx` (accessible 6-column sortable `md+` table with chord preview, row-click navigation, compact Edit/Delete actions with tooltips, `role="status"` announcer, and `< md` adaptive stacked rows with mobile sort bar).
- [x] **T3.4** Update `ChordSheetsListPage.tsx` (`max-w-[90rem]`, banner-card, unified table surface + table skeletons) and remove obsolete `ChordSheetCard.tsx`.

## Phase 4 — Tests (Unit, a11y, E2E)
- [x] **T4.1** Update `filterAndSortChordSheets.test.ts` and `extractUsedChords.test.ts`.
- [x] **T4.2** Create `ChordSheetsTable.test.tsx` (desktop + mobile + `jest-axe`) and update `ChordSheetsListPage.test.tsx`.
- [x] **T4.3** Update `tests/e2e/chord-sheets.spec.ts` for the redesigned banner-card, table column sorting, and mobile list.

## Phase 5 — Verification & visual walkthrough
- [x] **T5.1** Run `pnpm typecheck`, `pnpm lint`, Vitest with coverage (≥ 90% on all new/modified files), `pnpm build`, and Playwright E2E.
- [x] **T5.2** Capture real desktop (light/dark, sorted table) & mobile screenshots and deliver the walkthrough artifact.
