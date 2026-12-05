# Tasks — 006 Chord Sheet Detail Live Reading Studio

## Phase 1 — Specs & SDD Traceability
- [x] **T1.1** Create `specs/006-chord-sheet-detail/{spec.md,plan.md,task.md}` and register `006-chord-sheet-detail` in `specs/README.md`.
- [x] **T1.2** Amend `specs/003-chord-sheets-mvp/spec.md` (`FR-1`, `FR-10`, `FR-23`, `§5 UI/UX`, `§7 Out of Scope`, `AC-2`, `AC-7`, `AC-18`, `EC-39`) and `specs/004-portal-sidebar/spec.md` (`FR-5`, `AC-6`) in lockstep.

## Phase 2 — Popover primitive, OS text scale, route & Detail UI store
- [x] **T2.1** Add `shadcn/ui` `popover.tsx` in `app/src/shared/components/shadcn/ui/popover.tsx`, add `<meta name="text-scale" content="scale" />` in `app/index.html`, and update `prefers-reduced-transparency` selector in `app/src/index.css`.
- [x] **T2.2** Add `handle: { layoutMode: 'studio' }` on `:chordSheetId`, add `ChordSheetReaderFontScale` type, update `chordSheetConstants.ts`, and create `chordSheetDetail.store.ts`.

## Phase 3 — Detail Live Reading Studio UI
- [x] **T3.1** Enhance `ChordSheetReader.tsx` with `rem`/`em` `fontScale` (`sm`/`md`/`lg`/`xl`) and optional `emptyMessage`.
- [x] **T3.2** Create `ChordSheetDetailHeader.tsx`, `ChordSheetDetailChordsPanel.tsx`, and `ChordSheetDetailToolbar.tsx`.
- [x] **T3.3** Refactor `ChordSheetDetailPage.tsx` into the 2-panel Live Reading Studio and delete obsolete `DetailChordsMobileBar.tsx`.

## Phase 4 — Tests (Unit, a11y, E2E)
- [x] **T4.1** Create `chordSheetDetail.store.test.ts` and update `ChordSheetDetailPage.test.tsx` and `ChordSheetContentEditor.test.tsx`.
- [x] **T4.2** Update `tests/e2e/chord-sheets.spec.ts` for Detail studio mode, interactive reader, live transposition, `A− / A+`, `Info` popover, left chords panel/drawer, and `320px` reflow.

## Phase 5 — Verification & Visual Walkthrough
- [x] **T5.1** Run `pnpm typecheck`, `pnpm lint`, zero-`useEffect` audit, `pnpm test:coverage` (≥ 90%), `pnpm build`, `pnpm test:rules`, and `pnpm e2e` (100% pass).
- [x] **T5.2** Capture real desktop (light, dark transposed/scaled, collapsed) & mobile (`375px`) screenshots and update `walkthrough.md`.
