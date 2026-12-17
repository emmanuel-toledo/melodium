# Spec — Unbracketed Chords Detection & Adjustment

**Module:** [`chord-sheets`](../../module.md)
**Feature:** `unbracketed-chords-detection`
**Status:** Implemented
**Legacy Origin:** `011-unbracketed-chords-detection` (`v1.2.3`)

---

## 1. Overview & Goal

Provide an opt-in, lyric-safe assistant inside the chord-sheet editor (`ChordSheetForm`, Create & Edit, across both `Escritura` and `Lectura` modes) that detects American chord symbols written without square brackets on chord lines (e.g., `Am   G   C   F` pasted from external sites) and wraps them into Melodium's `[Chord]` syntax in one click—unlocking live chord diagrams, musical key detection, interactive Read pills, transposition, and Playback Viewer chord controls without corrupting lyrics or existing `[...]` spans.

## 2. User Stories

- As a musician pasting or typing chord lines without `[ ]` brackets in Create or Edit (in either `Escritura` or `Lectura`), I want Melodium to detect those unbracketed chords and let me convert them in one click without altering song lyrics or already-bracketed tokens.
- As a musician trying automatic formatting, I want an accessible 8-second `"Deshacer"` undo toast (cleared safely on save/unmount), a session-only `"Ignorar"` that stays quiet while I edit lyrics yet re-arms if I clear all unbracketed chords and paste new ones later, and an atomic save dialog that never interrupts metadata-only edits and never mutates my draft if I cancel a subsequent save dialog.

## 3. Functional Requirements

- **FR-1 (Pure linear-time $O(n)$ lyric-safe detection — `utils/detectUnbracketedChords.ts`):**
  - Reuses `isValidChordToken` (`detectMusicalKey.ts`, case-sensitive American notation `A–G`) and `normalizeChordAccidentals` (`@/shared/utils/chordTheory`), rejecting lowercase (`am`, `g`) and Latin/solfege (`Do`, `Re`, `Mi`) tokens.
  - Tracks exact zero-based raw character offsets across `\n`, `\r\n`, and standalone `\r` line endings, treating standard whitespace, NBSP (`\u00A0`), and zero-width characters (`\u200B`–`\u200D`, `\uFEFF`) as outside-bracket token separators.
  - **Strict bracket immunity:** Skips all closed `[...]` spans (including empty `[]`, recording `hasBracketedChord = true` when inner token passes `isValidChordToken`), ignores trailing text after an unclosed `[` (preventing mid-keystroke flicker while typing `[Am`), and rejects lines with orphan `]` outside brackets.
  - **Line-level parenthesis & delimiter rules:**
    - Pre-validates no empty parentheses (`/\([\s\u200B-\u200D\uFEFF]*\)/`) and globally balanced `(` / `)` across outside-bracket segments.
    - Tolerates atomic barlines/repeats (`|`, `||`, `|:`, `:|`, `|::`, `::|`), structural separators (`-`, `–`, `—`, spaced `/`, `,`, `;`, `*`), pure open/close paren runs, balanced repeat markers (`x2`, `X4`, `×2`, `(x2)`, `2x`, `(2x)` setting `hasExplicitRepeatMarker = true`), and `N.C.`/`NC`.
    - Tests whole chunk with `isValidChordToken` before splitting so `Bm7(b5)`, `Bm7-5`, `C(add9)`, `D/F#`, `C+`, `B°`, `Bø` stay intact; splits on `-` only when not part of a chord alteration (`-(?!(?:5|9|11|13)(?![0-9xX×]))`) so wrapped/delimited hyphenated chords (`(Bm7-5)`, `|Bm7-5|`, `Bm7-5,`, `Bm7-5*`, `(Bm7(-5))`, `(C7-9)`, `Am-Bm7-5`) parse cleanly; iteratively strips unbalanced outer parens (`(G)`, `((G))`, `( Am  G )`, `([Am]  G)`, `(N.C.)`).
    - Rejects entire line if any token fails validation: prose words, bare `:` (`A:`), unspaced non-bass `/` (`C/Am`, `A/B/C`), prose punctuation (`.`, `?`, `!`), unspaced repeats (`Am(x2)`), empty `()`, or unbalanced parens (`(Am`, `G)`, `(x2`, `Bm7(b5`).
  - **Two-pass single-letter (`A`–`G`) disambiguation:**
    - Pass 1 classifies lines into `'blank'`, `'section'`, `'bracketed-chords-only'`, `'pure-separators'`, `'unbracketed-chord-certain'` (`>= 2` chords, `hasBracketedChord`, compound chord `!/^[A-G]$/`, or `hasExplicitRepeatMarker` like `A (x2)`), `'single-letter-ambiguous'` (bare `A`–`G` alone), or positively-defined `'lyric'` (contains `/\p{L}/u` outside `[...]`).
    - Pass 2 accepts `'single-letter-ambiguous'` **if and only if** `lines[lineIndex + 1]?.kind === 'lyric'`.
  - Returns `{ matches, count, lineCount, uniqueSymbols, symbolCounts }` (deduplicating `uniqueSymbols`/`symbolCounts` via `normalizeChordAccidentals`).
- **FR-2 (Exact in-place wrapping & 50,000-character limit guard):**
  - `wrapUnbracketedChords(content, maxLength = CHORD_SHEET_LIMITS.contentMax)` wraps each match at its exact `[start, end)` offset in a single pass preserving all spacing, separators, and line endings byte-for-byte.
  - Validates `normalizeChordSheetContent(nextContent).length <= maxLength`; if exceeded (`50,001+`), returns `{ nextContent: content, wrappedCount: 0, lineCount: 0, exceedsLimit: true }` without truncating.
  - Idempotent: `detectUnbracketedChords(wrapUnbracketedChords(content).nextContent).count === 0` whenever `!exceedsLimit`.
- **FR-3 (Memoized live banner in Write & Read, 1-click adjust, 8s guarded Undo & deterministic focus handoff):**
  - Computes `useMemo(() => detectUnbracketedChords(deferredContent), [deferredContent])` (zero `useEffect`).
  - Renders `<UnbracketedChordsBanner>` (`role="region"`, `aria-label="Sugerencia de acordes sin corchetes"`, buttons `disabled={isSubmitting}`) above `<ChordSheetContentEditor>` in both `Escritura` and `Lectura` whenever `count > 0`, not dismissed, and `!isContentOverLimit`.
  - Clicking `"Ajustar acorde"` / `"Ajustar acordes"`:
    - Guards `wrappedCount === 0` no-op and 50k overflow (`toastContentLimitReached`).
    - Writes wrapped content via `setValue(..., { shouldDirty: true, shouldValidate: true })`, resets `dismissedChordCounts = null`, clears stale `lastSelectionRef`/`hasTouchedContentCursorRef` (protecting subsequent `+ Insertar`), clears chord overlays, and transfers keyboard focus via `requestAnimationFrame` with `focus({ preventScroll: true })` to `contentTextareaRef` (with `setSelectionRange(length, length)` in Write) or `readerContainerRef` (`tabIndex={containerRef ? -1 : undefined}` in Read, leaving Detail untouched).
    - Shows 8-second Sonner toast (sequenced ID `chord-sheet-unbracketed-adjusted-${seq}` after dismissing any prior Undo toast so consecutive adjustments start a fresh timer; `duration: 8000`, WCAG 2.2.1) with `"Deshacer"` reverting strictly `content` if unchanged since adjust (refusing safely with `toast.error` `id: 'chord-sheet-unbracketed-undo'` if edited afterward), automatically dismissed on submit or form unmount.
- **FR-4 (Self-resetting smart session-only `"Ignorar"`):**
  - Clicking `"Ignorar"` stores `dismissedChordCounts = liveUnbracketedDetection.symbolCounts` in local state (never dirtying form or persisting), updates a persistent `sr-only` `role="status"` region (`"Sugerencia de acordes sin corchetes ignorada."`, cleared on subsequent edits/adjustments), and transfers focus cleanly via `focus({ preventScroll: true })`.
  - `isUnbracketedDetectionDismissed` returns `true` while every normalized chord count is `<= dismissedCounts[key]`.
  - Clears `dismissedChordCounts` back to `null` automatically via `<StrictMode>`-safe render-time adjustment whenever `liveUnbracketedDetection.count === 0` (and immediately on empty content), re-arming detection for future pasted chord blocks.
- **FR-5 (Atomic submit-time `UnbracketedChordsDialog` — Stage 1 of editor submit chain):**
  - Runs on Zod-valid submit (after validation, gated by `!unsaved.isBlocked`) when `exactDetection.count > 0`, not dismissed, and `mode === 'create' || Boolean(dirtyFields.content)` (never interrupting Edit metadata-only saves).
  - `"Ajustar y guardar"` stages wrapped content in memory (`forceContentDirty: true`, `appliedWrap: true`) and advances to Stage 2 (`ApplyTranspositionDialog` gated strictly on synchronous pre-wrap `activeSubmitTransposeSemitones`) → Stage 3 (`KeyDetectionDialog`) → atomic terminal commit (`commitAndExecuteSubmit`, clearing `dismissedChordCounts` only when `appliedWrap === true`).
  - `"Guardar sin ajustar"` advances with original values; `"Cancelar"` / `Escape` aborts with zero mutations (cancelling Stage 2 or Stage 3 also leaves the editor completely unmutated).

## 4. Non-Functional Requirements

- **Accessibility (WCAG 2.2 AA):** Semantic `role="region"` banner, persistent `sr-only` `role="status"` on ignore (4.1.3), deterministic `focus({ preventScroll: true })` handoff (2.4.3), 8s Undo toast (2.2.1), `min-h-9 sm:min-h-7` touch targets, `AlertDialog` focus trap/`Escape`, `prefers-reduced-motion`, zero `jest-axe` violations.
- **Performance (`Constitution §6`):** Linear $O(n)$ scan (no ReDoS regexes) behind `useMemo(..., [deferredContent])`, keeping `INP < 200ms`, `CLS < 0.1`, and `LCP < 2.5s` on 50k-char sheets; zero new dependencies (initial entry bundle `< 200 kB` gzipped).
- **Engineering & Language:** Zero `useEffect`; zero cross-feature imports; zero Firestore changes; Spanish UI copy; coverage `≥ 90%`.

## 5. UI/UX & Canonical Spanish Copy

- **Banner:** `"Detectamos 1 acorde sin corchetes (<preview>)"` / `"Detectamos <count> acordes sin corchetes (<preview>)"` (up to 4 deduplicated chords + `"…"`), `"Ajustar acorde"` / `"Ajustar acordes"`, `"Ignorar"`, status `"Sugerencia de acordes sin corchetes ignorada."`
- **Dialog:** `"¿Ajustar acordes sin corchetes antes de guardar?"`, `"Detectamos <count> acorde(s) sin corchetes [en 1 línea | en <lineCount> líneas] (<preview>). Envolverlo(s) en [ ] permite ver su(s) diagrama(s), transponer y detectar la tonalidad automáticamente."`, `"Cancelar"`, `"Guardar sin ajustar"`, `"Ajustar y guardar"`
- **Toasts:** `"1 acorde ajustado con corchetes."` / `"<count> acordes ajustados con corchetes."` + `"Deshacer"`, `"Ajuste de acordes deshecho."`, `"No se pudo deshacer porque el contenido cambió después del ajuste."`, `"No hay espacio disponible: el límite es de 50,000 caracteres."`

## 6. Acceptance Criteria

- **AC-1:** Valid unbracketed chord lines surface `UnbracketedChordsBanner` in both Create and Edit across both `Escritura` and `Lectura` (hidden when `> 50,000` chars).
- **AC-2:** One-click adjust wraps detected chords preserving exact formatting, updates Used Chords / Key Detection / Read pills immediately, moves focus deterministically, clears stale cursor refs, and offers an 8s guarded `"Deshacer"` toast dismissed automatically on save/unmount.
- **AC-3:** `"Ignorar"` suppresses the banner/dialog without dirtying, stays hidden across lyric/metadata edits or Edit saves (`appliedWrap === false`), and resets automatically when unbracketed chords drop to `0`.
- **AC-4:** Submit triggers `UnbracketedChordsDialog` on Create and on Edit strictly when `dirtyFields.content === true` (skipping metadata-only Edit saves).
- **AC-5:** Atomic submit chaining commits mutations only at terminal save; cancelling at Stage 2 or Stage 3 leaves `content`, `key`, and `transposeSemitones` unmutated.
- **AC-6:** Zero lyric or bracket corruption across all `EC-1`..`EC-7` syntax cases; exact `50,000`-char boundary succeeds and `50,001` aborts cleanly.

## 7. Edge Cases

- **EC-1:** Lyric lines (`"A veces me voy"`, `"Am I dreaming"`, `"Am G C F sin corchetes"`) rejected completely.
- **EC-2:** Existing `[Am]`, `[Verso]`, `[]`, unclosed `[Am` mid-typing ignored; orphan `]` (`Am] G`, `[[Am]]`) rejects line.
- **EC-3:** Mixed lines (`[Am] G [C] F`, `[Intro] Am G C F`) wrap only unbracketed chords.
- **EC-4:** Bare single-letter disambiguation: `A\nCuando te vuelvo a ver` and `A (x2)` detected; `A\n\nLetra`, `A\n[Coro]`, `A\n---`, `A\n1.`, `A\n[Am] [G] (x2)`, `A` at EOF ignored; `A\nE\nLetra` detects only `E`.
- **EC-5:** Rejected syntax: `A:`, `C/Am`, `A/B/C`, `A.`, `E!`, `G?`, `Am(x2)`, `Am () G`, `(Am`, `G)`, `(x2`, `Bm7(b5`.
- **EC-6:** Supported syntax: `|: Am | G :|`, `Am - G - D/F# - Bm7(b5)`, `(Bm7-5)`, `|Bm7-5|`, `Bm7-5,`, `Bm7-5*`, `(Bm7(-5))`, `(C7-9)`, `Am-Bm7-5`, `Am / G`, `( Am  G )`, `((G))`, `([Am]  G)`, `(N.C.)`, `\r\n`, standalone `\r`, NBSP `\u00A0`, zero-width `\u200B`, Unicode `F♯m`/`F#m` deduplication.
- **EC-7:** Exact `50,000` allowed vs `50,001` aborted; Edit save dismisses lingering Undo toast; dual `KeyDetectionBanner` + `UnbracketedChordsBanner` reflows cleanly at `320px`; `unsaved.isBlocked` suppresses active submit dialogs cleanly.

## 8. Test Plan

- **Unit & integration (Vitest):** `tests/features/chord-sheets/detectUnbracketedChords.test.ts` (all lyric/bracket/parenthesis/repeat/delimiter/single-letter two-pass/CRLF/NBSP/zero-width/50k boundary & idempotency invariants), `tests/features/chord-sheets/components/editor/{UnbracketedChordsBanner,UnbracketedChordsDialog,ChordSheetForm}.test.tsx`, and `tests/features/chord-sheets/ChordSheetEditPage.test.tsx` (live banner in Write & Read, 1-click adjust + focus handoff + 8s guarded Undo + sequenced toast ID + `toast.error` on stale Undo, smart `"Ignorar"` & self-reset, Stage 1→2→3 atomic submit rollback, Edit metadata-only skip, `unsaved.isBlocked` suppression; `≥ 90%` coverage).
- **Accessibility (`jest-axe`):** Zero violations on `UnbracketedChordsBanner` (`role="region"`), persistent `sr-only` ignore status, and `UnbracketedChordsDialog` (`320px` reflow alongside `KeyDetectionBanner`).
- **E2E (Playwright):** Covered in `tests/e2e/chord-sheets.spec.ts` (paste unbracketed chords → adjust/undo and atomic submit flow).

## 9. Out of Scope

- Silent auto-wrapping while typing/pasting or per-chord cherry-pick modals.
- Converting space-aligned lines to inline ChordPro, Latin/lowercase chords, or ASCII tablatures.
- Persisting `"Ignorar"` dismissal across sessions.
