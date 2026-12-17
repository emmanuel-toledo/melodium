# Plan — Automatic Opt-In Musical Key Detection

**Module:** [`chord-sheets`](../../module.md)
**Feature:** `key-detection`
**Spec:** [`spec.md`](./spec.md)

---

## 1. Architecture & Boundaries

- Lives strictly inside `app/src/features/chord-sheets/`, sharing `isValidChordToken` and `extractChordTokens` from `utils/detectMusicalKey.ts` with `extractUsedChords.ts`, `chordSheetContent.ts`, and `detectUnbracketedChords.ts` (zero circular imports, zero external packages, zero `useEffect`).

## 2. File Layout

### Domain Analyzer & UI (`app/src/features/chord-sheets/`)
- `utils/detectMusicalKey.ts` — Exports structured `CHORD_TOKEN_REGEX` (accepting extended/suspended/half-dim/minor-major/multi-tension chords like `G7sus4`, `Amadd9`, `C6/9`, `C7alt`, `G7(alt)`, `Bm7-5`, `C7+5`, `AmMaj7`, `Cno5`, `C7(b9,#11)` while rejecting non-chord codes and invalid combos like `A1`, `B2`, `A4`, `C4`, `E0`, `G99`, `AM`, `FM`, `A-5`, `B-9`, `F-11`, `Aalt`, `Cm5`, `C5sus4`, `Cdim6/9`), `isValidChordToken`, `extractChordTokens`, and pure `detectMusicalKey(content)` (24-key diatonic + harmonic-minor `V`/`V7` + cadence scoring, `≥ 2` chords & `≥ 50%` fit confidence gate, deterministic tie-breaking).
- `components/editor/KeyDetectionBanner.tsx` — Accessible `aria-live="polite"` callout (`"Aplicar <Key>"`, `"Ignorar"`).
- `components/editor/KeyDetectionDialog.tsx` — Accessible 3-action `shadcn/ui` `AlertDialog` (`"Usar <Key> y guardar"`, `"Guardar sin tonalidad"`, `"Cancelar"` / `Escape`).
- `components/editor/ChordSheetForm.tsx` — Integrates `useDeferredValue(watchedContent)` live detection, single-mounted adaptive placement (metadata panel vs center canvas), suppression during visual transposition / capo-to-piano adaptation, `dismissedKey` state, and Stage 3 of the atomic submit chain.

### Tests (`app/tests/features/chord-sheets/`)
- `app/tests/features/chord-sheets/detectMusicalKey.test.ts`
- `app/tests/features/chord-sheets/components/editor/ChordSheetForm.test.tsx` (key detection inline, submit dialog, Edit non-reprompt, capo-adaptation suppression)
- `app/tests/e2e/chord-sheets.spec.ts`

## 3. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | Pure zero-dependency `detectMusicalKey` scanning strict bracketed `[Chord]` tokens (capo-independent written shapes) | Eliminates Spanish/English lyric false positives, unlocks inline `[Am]Letra` sheets, stays 100% consistent with `extractUsedChords`, and adds zero bundle bloat. | FR-1, AC-4, EC-1, EC-2 |
| D2 | Live `useDeferredValue(watchedContent)` evaluation + synchronous exact evaluation on submit | Protects `INP < 200ms` on 50,000-char sheets while guaranteeing exact submit-time accuracy. | FR-2, FR-3 |
| D3 | Local `dismissedKey` comparison (`dismissedKey !== detectedKey`) without `useEffect` | Suppresses ignored key without dirtying RHF and automatically surfaces a newly detected key as chords evolve. | FR-2, EC-3 |
| D4 | Suppress banner during visual transposition & Guitar-capo → Piano viewing adaptation, and skip Edit submit prompt when `key` was `null` & `content` untouched | Prevents visual key contradiction during previews and eliminates nagging on metadata-only edits. | FR-2, FR-3, AC-3, AC-5 |

## 4. Verification Strategy

- `cd app && pnpm typecheck && pnpm lint`
- `cd app && pnpm exec vitest run --coverage tests/features/chord-sheets/detectMusicalKey.test.ts tests/features/chord-sheets/components/editor/ChordSheetForm.test.tsx`
- `cd app && pnpm e2e tests/e2e/chord-sheets.spec.ts`
