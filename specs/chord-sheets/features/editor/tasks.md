# Tasks — Chord Sheet Studio Editor (Create & Edit)

**Module:** [`chord-sheets`](../../module.md)
**Feature:** `editor`
**Spec:** [`spec.md`](./spec.md)
**Plan:** [`plan.md`](./plan.md)

---

## Phase 1 — Firestore Security Rules, Schema & Data Mutations
- [x] **T1.1** Implement strict owner-only `match /compositions/{compositionId}` rules in `firestore.rules` with shared `isValidChordSheet(data)` (`10` fields, trimmed `name`, `isValidInstrument` `'guitar' | 'piano'`, `isValidCapoForInstrument` enforcing `capo == 0` for piano, `50,000`-char content, immutable `authorId`/`type`/`createdAt`, `request.time` timestamps) and audit `5/5` via `firebase-security-rules-auditor`.  
  Refs: Module §4.2, FR-2. Done when: `pnpm test:rules` passes 100% against Firestore Emulator.
- [x] **T1.2** Implement `utils/chordSheet.schema.ts` (Zod validation + `superRefine` enforcing `piano => capo === '0'`, `normalizeChordSheetContent` preserving leading spaces, `toChordSheetInput`, `toChordSheetFormValues`), `types/{chordSheet.type,chordSheet.form.type}.ts`, `utils/chordSheetConstants.ts`, and `apis/{services/chordSheet.service,mutations/chordSheet.mutations}.ts` (`createChordSheet`, `updateChordSheet`).  
  Refs: FR-2, EC-1 (D4). Done when: `chordSheet.schema.test.ts`, `chordSheet.service.test.ts`, and `chordSheet.mutations.test.ts` pass ≥ 90%.
- [x] **T1.3** Implement `hooks/useUnsavedChanges.ts` (`useBlocker` with synchronous `allowNavigationRef` bypass & `!isAuthenticated` release + `useBeforeUnload`, zero raw `useEffect`) and `components/editor/UnsavedChangesDialog.tsx`.  
  Refs: FR-6, AC-7 (D7). Done when: `useUnsavedChanges.test.tsx` passes 100%.

## Phase 2 — 3-Panel Studio Workspace, Chord Sidebar & Piano Conversion
- [x] **T2.1** Build `components/editor/ChordSheetEditorHeader.tsx` (back link, live `<h1>`, collapsed metadata HUD with dynamic `InstrumentIcon` omitting Piano capo, paired `Acordes` + `Información` toggles, `Cancelar`, submit) and `components/editor/ChordSheetMetadataPanel.tsx` (single-mounted RHF `<Controller>` inspector with enabled `"Instrumento original"` selector and conditional `Capotraste`).  
  Refs: FR-1, FR-2, AC-1, AC-3 (D2). Done when: both panels compile and pass `jest-axe`.
- [x] **T2.2** Build `components/editor/ChordLibraryPanel.tsx` (`24`-card batching, local filters, `grid-cols-2` guitar / `grid-cols-1` piano, click-to-insert `[<Chord>]`, `useChordAudio` click-to-listen), `components/chords/UsedChordsPanel.tsx`, and `components/editor/ChordSheetsSidebar.tsx` (left WAI-ARIA `tablist` + `< lg` `Sheet side="left"` staying open on insert).  
  Refs: FR-1, FR-3, AC-4 (D2). Done when: `ChordSheetsSidebar.test.tsx` passes desktop, mobile, and `jest-axe` tests.
- [x] **T2.3** Build `components/editor/GuitarToPianoCapoDialog.tsx` (`AlertDialog` with dynamic chord example `[Am] → [Em]` and optional `Tonalidad` shift preview) and wire event-driven `handleInstrumentChange` (bypassing dialog for `capo === 0`, `capo === 12`, or `0` chords).  
  Refs: FR-4, AC-5 (D5). Done when: `GuitarToPianoCapoDialog.test.tsx` passes 100%.

## Phase 3 — Decoupled Write/Read Canvas, Transposition & Chord Overlays
- [x] **T3.1** Implement pure `utils/chordSheetContent.ts` (`CHORD_SHEET_SECTIONS`, `insertSectionIntoText`, `transposeChordSheetContent`, `transposeMusicalKey`, `parseChordSheetDocument`, `computeReadingInstrumentState`).  
  Refs: Module §5, FR-5. Done when: `chordSheetContent.test.ts` passes with near-100% branch coverage.
- [x] **T3.2** Build decoupled `components/chords/ChordSheetReader.tsx`, `components/chords/ReadingInstrumentSwitcher.tsx`, `components/chords/ReaderFontScaleControls.tsx`, and `components/editor/ChordSheetContentEditor.tsx` (`Escritura` with 7 quick section buttons; `Lectura` with viewing-instrument switcher, capo-to-piano adaptation notice, `-11..+11` visual/applied transposition, and shared `A−/A+` font scale).  
  Refs: FR-5, AC-6, EC-6, EC-7 (D6). Done when: `ChordSheetContentEditor.test.tsx` passes with zero chord-catalog imports and zero `useEffect`.
- [x] **T3.3** Build parent-owned `components/chords/ChordPreviewHoverCard.tsx` (`248px` Piano / `192px` Guitar, hover-only, `Escape`/scroll dismiss), `components/chords/ChordDiagramModal.tsx` (`max-w-[300px]` Piano / `max-w-[240px]` Guitar, synced voicings + `useChordAudio`), and `components/editor/ApplyTranspositionDialog.tsx`.  
  Refs: FR-3, FR-5, AC-6 (D6). Done when: overlays sync with sidebar voicings and stop audio cleanly on close/instrument/capo/transpose change.

## Phase 4 — Form Orchestration, Pages, Routing & Tests
- [x] **T4.1** Wire `components/editor/ChordSheetForm.tsx` (tri-state `usePreferencesStore` panels, `< lg` dual `Sheet` drawers, auto-open metadata validation focus & mobile metadata-sheet close on invalid `content`, synchronous `submitInFlightRef` guard, ref-merged cursor insertion, `useChordAudio` unmount ref-callback cleanup, atomic 3-stage submit chain), `pages/ChordSheetCreatePage.tsx`, `pages/ChordSheetEditPage.tsx` (keyed hydration, `ChordSheetNotFound` with `fromSearch`, retryable transient error, concurrent-delete `403`/`404`), `layouts/ChordSheetsLayout.tsx`, `routes/chordSheets.routes.tsx` (`handle: { layoutMode: 'studio' }`, `RouteErrorBoundary`), and `index.ts`.  
  Refs: FR-1..FR-7, EC-8..EC-10 (D1..D8). Done when: `ChordSheetForm.test.tsx`, `ChordSheetCreatePage.test.tsx`, `ChordSheetEditPage.test.tsx`, and `chordSheetsAudio.test.tsx` pass with zero `jest-axe` violations.
- [x] **T4.2** Verify end-to-end Create/Edit studio journeys, Piano creation, Guitar-with-capo → Piano dialog, chord insertion, Write/Read transposition, unsaved guard, cross-user isolation, and `320px` reflow in `app/tests/e2e/chord-sheets.spec.ts` (with Web Audio, mobile Metadata `Sheet` focus handoff, single-line `name` validation, and transposition-safe `"En esta hoja"` insert guard verified in unit/integration tests).  
  Refs: AC-1..AC-7, EC-1..EC-10. Done when: `pnpm test:coverage` (≥ 90%), `pnpm test:rules`, `pnpm e2e tests/e2e/chord-sheets.spec.ts`, `pnpm typecheck`, `pnpm lint`, and `pnpm build` pass 100%.
- [ ] **T4.3** Perform final visual review and record explicit user sign-off on `chord-sheets/editor` to promote status from `Implemented` to `Done`.  
  Refs: Constitution §4. Done when: user signs off and status is updated in `spec.md` and `specs/README.md`.
