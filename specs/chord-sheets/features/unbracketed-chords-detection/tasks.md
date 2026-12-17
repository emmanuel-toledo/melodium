# Tasks — Unbracketed Chords Detection & Adjustment

**Module:** [`chord-sheets`](../../module.md)
**Feature:** `unbracketed-chords-detection`
**Spec:** [`spec.md`](./spec.md)
**Plan:** [`plan.md`](./plan.md)

---

## Phase 1 — Pure Detection & Wrapping Engine
- [x] **T1.1** Create `app/src/features/chord-sheets/utils/detectUnbracketedChords.ts` (`detectUnbracketedChords`, `wrapUnbracketedChords`, `isUnbracketedDetectionDismissed`) with raw `\r\n`/`\n`/`\r` offset tracking, NBSP/zero-width handling, `[...]` + unclosed-`[` immunity + orphan `]` rejection, balanced paren & delimiter validation, two-pass single-letter disambiguation, and `50,000`-char limit protection.  
  Refs: FR-1, FR-2, EC-1..EC-7 (D1..D4). Done when: `detectUnbracketedChords.test.ts` passes all unit & 50k performance checks.
- [x] **T1.2** Add canonical Spanish UI copy constants to `utils/chordSheetConstants.ts` for banner labels/actions, dialog title/description/actions, polite `sr-only` ignore status, and adjust/undo toasts.  
  Refs: §5. Done when: copy matches `spec.md` verbatim.

## Phase 2 — Editor Banner, Dialog & Form Orchestration
- [x] **T2.1** Add optional `containerRef` + conditional `tabIndex={containerRef ? -1 : undefined}` to `components/chords/ChordSheetReader.tsx` and forward `readerRef` through `components/editor/ChordSheetContentEditor.tsx` for Read-mode focus handoff (zero Detail impact).  
  Refs: FR-3 (D6). Done when: Read-mode focus handoff works without altering Detail DOM.
- [x] **T2.2** Create `components/editor/UnbracketedChordsBanner.tsx` (`role="region"`, up to 4 deduplicated examples, `min-h-9 sm:min-h-7`, `disabled={isSubmitting}`) and `components/editor/UnbracketedChordsDialog.tsx` (`AlertDialog`, `disabled={isSubmitting}`).  
  Refs: FR-3, FR-5. Done when: `UnbracketedChordsBanner.test.tsx` and `UnbracketedChordsDialog.test.tsx` pass with zero `jest-axe` violations.
- [x] **T2.3** Wire `useMemo(..., [deferredContent])`, Write & Read banner placement (hidden when `> 50k`), persistent `sr-only` ignore status, 1-click adjust + 8s guarded content-only Sonner Undo (dismissed on submit/unmount) + `focus({ preventScroll: true })` handoff + `lastSelectionRef` reset, self-resetting `symbolCounts` `"Ignorar"`, and atomic 3-stage submit chain (`UnbracketedChords → Transposition → KeyDetection → commitAndExecuteSubmit`, gated by `!unsaved.isBlocked` and Create/dirty-content Edit rules) in `components/editor/ChordSheetForm.tsx`.  
  Refs: FR-3..FR-5, AC-1..AC-5 (D5..D7). Done when: `ChordSheetForm.test.tsx` and `ChordSheetEditPage.test.tsx` pass 100%.

## Phase 3 — Verification & Sign-Off
- [x] **T3.1** Run full verification gates: `pnpm typecheck`, `pnpm lint`, zero-`useEffect` & zero cross-feature import audits, `pnpm test:coverage` (≥ 90%), `pnpm build`, and Playwright E2E (`app/tests/e2e/chord-sheets.spec.ts`).  
  Refs: AC-1..AC-6, Constitution §3–§6. Done when: all automated tests and gates pass 100%.
- [ ] **T3.2** Perform manual visual QA across desktop & mobile (`320px`) and record explicit user sign-off to promote status from `Implemented` to `Done`.  
  Refs: Constitution §4. Done when: user signs off and status is updated in `spec.md` and `specs/README.md`.
