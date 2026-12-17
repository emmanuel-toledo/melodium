# Plan — Unbracketed Chords Detection & Adjustment

**Module:** [`chord-sheets`](../../module.md)
**Feature:** `unbracketed-chords-detection`
**Spec:** [`spec.md`](./spec.md)

---

## 1. Architecture & Boundaries

- Self-contained strictly inside `app/src/features/chord-sheets/` (zero shared promotions, zero cross-feature imports, zero new dependencies, zero Firestore changes, zero `useEffect`).
- Reuses `isValidChordToken` from `utils/detectMusicalKey.ts` and `normalizeChordAccidentals` from `@/shared/utils/chordTheory`.

## 2. File Layout

### Detection Engine & UI (`app/src/features/chord-sheets/`)
- `utils/detectUnbracketedChords.ts` — Pure $O(n)$ 2-pass scanner, `wrapUnbracketedChords`, and `isUnbracketedDetectionDismissed`.
- `utils/chordSheetConstants.ts` — Canonical Spanish copy for banner, dialog, `sr-only` status, and Sonner adjust/undo toasts.
- `components/editor/UnbracketedChordsBanner.tsx` — Semantic `role="region"` live inline banner (Write & Read).
- `components/editor/UnbracketedChordsDialog.tsx` — 3-action submit confirmation `AlertDialog`.
- `components/chords/ChordSheetReader.tsx` & `components/editor/ChordSheetContentEditor.tsx` — Optional `containerRef`/`readerRef` + conditional `tabIndex={containerRef ? -1 : undefined}` for Read-mode focus handoff without affecting Detail.
- `components/editor/ChordSheetForm.tsx` — `useMemo(..., [deferredContent])`, `<StrictMode>`-safe render-time `0`-count dismissal reset, 1-click adjust + 8s guarded Undo + focus handoff, and atomic 3-stage submit chain.

### Tests (`app/tests/features/chord-sheets/`)
- `app/tests/features/chord-sheets/detectUnbracketedChords.test.ts`
- `app/tests/features/chord-sheets/components/editor/{UnbracketedChordsBanner,UnbracketedChordsDialog}.test.tsx`
- `app/tests/features/chord-sheets/components/editor/ChordSheetForm.test.tsx` & `ChordSheetEditPage.test.tsx`
- `app/tests/e2e/chord-sheets.spec.ts`

## 3. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | Reuse `isValidChordToken` + `normalizeChordAccidentals` | Guarantees 100% parity with reader, diagrams, key detection, and transposition. | FR-1, AC-6 |
| D2 | Raw character-offset scanning across `\r\n`/`\n`/`\r` + NBSP/zero-width separators + `[...]`/unclosed-`[` skip + orphan `]` rejection | Preserves whitespace/line endings byte-for-byte, never double-wraps `[Am]`, and avoids mid-keystroke flicker. | FR-1, FR-2, EC-2, EC-6 |
| D3 | Pre-chunk empty `()` + balanced paren check + whole-chunk `isValidChordToken` before hard-delimiter split | Keeps `Bm7(b5)`/`D/F#` intact, supports `( Am  G )` and `|: Am \| G :\|`, and rejects `A:`, `C/Am`, `Am(x2)`, and unbalanced parens. | FR-1, EC-5, EC-6 |
| D4 | Deterministic 2-pass line classifier with positive `'lyric'` (`/\p{L}/u` outside `[]`) | Disambiguates bare `A`–`G` above lyrics or `A (x2)` while rejecting `A\n---`, `A\n1.`, `A\n[Am] [G] (x2)`, and vertical `A\nE\nLetra`. | FR-1, EC-4 |
| D5 | `useMemo(..., [deferredContent])` + render-time auto-reset of `dismissedChordCounts` at `count === 0` | Zero `useEffect`, `< 200ms` INP on 50k sheets, and automatic re-arming when all unbracketed chords are resolved. | FR-3, FR-4 |
| D6 | 8s guarded Sonner Undo (`getValues('content') === appliedContent`, dismissed on submit & unmount) + `focus({ preventScroll: true })` + `lastSelectionRef` reset | Satisfies WCAG 2.2.1 & 2.4.3, protects newer edits and saved sheets, and prevents stale `+ Insertar` mid-chord splicing. | FR-3, AC-2 |
| D7 | Atomic staged submit chain gating Stage 2 on synchronous pre-wrap `activeSubmitTransposeSemitones` | Eliminates `deferredContent` lag, phantom transpositions, and `null`-render deadlocks, with zero mutations on Stage 2/3 cancel. | FR-5, AC-5 |

## 4. Verification Strategy

- `cd app && pnpm typecheck && pnpm lint`
- `cd app && pnpm exec vitest run --coverage tests/features/chord-sheets/detectUnbracketedChords.test.ts tests/features/chord-sheets/components/editor/UnbracketedChordsBanner.test.tsx tests/features/chord-sheets/components/editor/UnbracketedChordsDialog.test.tsx tests/features/chord-sheets/components/editor/ChordSheetForm.test.tsx tests/features/chord-sheets/ChordSheetEditPage.test.tsx`
- `cd app && pnpm build`
- `cd app && pnpm e2e tests/e2e/chord-sheets.spec.ts`
