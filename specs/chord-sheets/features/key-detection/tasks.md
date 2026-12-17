# Tasks — Automatic Opt-In Musical Key Detection

**Module:** [`chord-sheets`](../../module.md)
**Feature:** `key-detection`
**Spec:** [`spec.md`](./spec.md)
**Plan:** [`plan.md`](./plan.md)

---

## Phase 1 — Pure Key Detection Engine
- [x] **T1.1** Create `app/src/features/chord-sheets/utils/detectMusicalKey.ts` implementing strict bracketed token extraction (`CHORD_TOKEN_REGEX`, `isValidChordToken`, `extractChordTokens`), enharmonic flat & Unicode accidental normalization, 24-key diatonic + harmonic-minor `V`/`V7` + tonic cadence scoring, confidence gate (`≥ 2` chords, `≥ 50%` fit), and deterministic tie-breaking.  
  Refs: FR-1, EC-1, EC-2 (D1). Done when: `tests/features/chord-sheets/detectMusicalKey.test.ts` passes with near-100% branch coverage.

## Phase 2 — Opt-In Banner, Dialog & Editor Integration
- [x] **T2.1** Create `components/editor/KeyDetectionBanner.tsx` (`aria-live="polite"`, `"Tonalidad detectada: <Key>"`, `"Aplicar <Key>"`, `"Ignorar"`) and `components/editor/KeyDetectionDialog.tsx` (`AlertDialog` with `"Usar <Key> y guardar"`, `"Guardar sin tonalidad"`, `"Cancelar"` / `Escape`).  
  Refs: FR-2, FR-3, AC-1, AC-2. Done when: both components pass unit and `jest-axe` checks.
- [x] **T2.2** Wire `KeyDetectionBanner` (with `useDeferredValue`, single-mounted adaptive relocation when right panel is closed, `dismissedKey` state without dirtying, and suppression during visual transposition or Guitar-capo → Piano viewing adaptation) and `KeyDetectionDialog` (Stage 3 of atomic submit chain, Edit non-reprompt on untouched `key: null` content) inside `components/editor/ChordSheetForm.tsx`.  
  Refs: FR-2..FR-4, AC-1..AC-5, EC-3, EC-4 (D2..D4). Done when: `ChordSheetForm.test.tsx` covers every inline, dialog, suppression, and chained-cancel path.

## Phase 3 — Verification & Sign-Off
- [x] **T3.1** Verify end-to-end key detection flows (inline apply, submit accept/decline/cancel, Edit untouched non-reprompt, lyric-only no prompt) in `app/tests/e2e/chord-sheets.spec.ts` and pass `pnpm typecheck`, `pnpm lint`, `pnpm test:coverage` (≥ 90%), and `pnpm build`.  
  Refs: AC-1..AC-5. Done when: all automated gates pass 100%.
- [ ] **T3.2** Record explicit user sign-off on `chord-sheets/key-detection` to promote status from `Implemented` to `Done`.  
  Refs: Constitution §4. Done when: user signs off and status is updated in `spec.md` and `specs/README.md`.
