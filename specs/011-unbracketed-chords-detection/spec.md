# Spec 011 — Unbracketed Chords Detection & Adjustment (`Detección y ajuste de acordes sin corchetes`)

**Status:** Draft
**Version:** 1.2.3
**Amends:**
- `specs/003-chord-sheets-mvp/spec.md` (`FR-8`, `FR-9`, `FR-11`, `FR-24`) — extends the shared chord-sheet editor (`ChordSheetForm`, used on both `/chord-sheets/new` and `/chord-sheets/:chordSheetId/edit`) with memoized live detection of unbracketed American chord symbols written on chord lines (across both `Escritura` and `Lectura` modes), a non-blocking inline banner (`UnbracketedChordsBanner`) with 1-click `[Chord]` wrapping + guarded 8-second Sonner `"Deshacer"` undo (dismissed automatically on save/unmount), deterministic focus handoff (WCAG 2.4.3), smart session-only `"Ignorar"` that resets automatically when unbracketed chords drop to `0`, and an atomic submit-time confirmation dialog (`UnbracketedChordsDialog`) evaluated **before** `ApplyTranspositionDialog` and `KeyDetectionDialog` (triggered on Create and on Edit strictly when `content` is dirty, with zero premature form mutation if the user cancels a later dialog).

## 1. Overview & Goal

Musicians frequently create or edit chord sheets by pasting songs from external sites (e.g., Ultimate Guitar, LaCuerda, CifraClub) or typing chord lines directly above lyrics without wrapping each chord in Melodium's `[Chord]` bracket syntax (e.g., `Am   G   C   F` instead of `[Am]   [G]   [C]   [F]`). Because Melodium's parser strictly recognizes bracketed chord tokens, unbracketed chord lines are treated as plain lyrics—preventing **"Acordes en esta hoja"** diagrams, automatic musical key detection (`FR-9`), interactive Read-mode chord pills (`FR-24`), transposition, and Playback Viewer chord controls from activating.

This specification introduces an opt-in, lyric-safe detection and 1-click adjustment assistant in the chord-sheet editor:

1. **Lyric-safe, bracket-immune chord-line detection (`AC-6`):**
   - Evaluates raw `content` purely on the client in linear $O(n)$ time reusing Melodium's single source of truth (`isValidChordToken` in `detectMusicalKey.ts`, case-sensitive American notation `A–G`), handling `\n`, `\r\n`, and legacy `\r` line endings identically to `normalizeChordSheetContent`.
   - Completely ignores all text inside closed `[...]` spans (including empty `[]`, never double-wrapping `[Am]` as `[[Am]]` and never touching section tags like `[Intro]` or `[Verso 1]`), safely ignores trailing text after an unclosed `[` on the same line so typing `[Am` mid-keystroke never flickers a false prompt, and rejects lines containing orphan closing `]` outside brackets.
   - Strictly skips any line containing normal lyric words (e.g., `"A veces me pierdo"`, `"Am I dreaming"`, `"E res mi luz"`, `"Am G C F sin corchetes"`), evaluating **only chord lines** whose tokens outside `[...]` consist solely of valid chords and supported musical separators/annotations (`|`, `|:`, `:|`, `-`, `–`, `—`, spaced `/`, `,`, `;`, `*`, outer `(...)` with or without internal spaces like `(G)` or `( Am  G )`, repeat markers `x2`/`(x2)`/`×2`, and `N.C.`/`NC`), while rejecting empty parentheses `()` / `(   )`, bare `:` (`"A:"`), unspaced non-bass `/` (`"C/Am"`), prose punctuation (`.`, `?`, `!`), and unspaced repeats (`"Am(x2)"`).
   - Disambiguates bare single-letter lines (`A`–`G` alone on a line with no other chords or qualities): accepted **only** when immediately followed by a genuine **lyric line** (never a blank line, section header, separator-only line `---`, or chord line) **or** when accompanied on the same line by an explicit repeat marker (e.g., `A (x2)`). Compound chords (`Am`, `G7`, `F#`, `D/F#`) or multi-chord lines (`A   E`, `[Am]   G`) are detected regardless of the following line (supporting instrumental `[Intro]`/`[Solo]` blocks).
2. **Exact in-place wrapping (`AC-2`, `AC-6`):**
   - Wraps each detected chord token in `[...]` at its exact raw character offset, preserving all original spaces, tabs, separators, line endings (`\n` / `\r\n` / `\r`), bracketed tokens, and lyrics verbatim (aligning cleanly in `Lectura` and Playback Viewer where brackets are hidden behind chord pills).
   - Enforces the `50,000`-character content limit (`CHORD_SHEET_LIMITS.contentMax`) without silent truncation.
3. **Memoized live banner in both Write & Read modes with 1-click Undo, deterministic focus handoff & self-resetting `"Ignorar"` (`AC-1`, `AC-2`, `AC-3`):**
   - Displays `UnbracketedChordsBanner` above `ChordSheetContentEditor` in **both `Escritura` and `Lectura` modes** whenever unbracketed chords are detected, not dismissed, and `content` is within the `50,000`-character limit.
   - Clicking **"Ajustar acordes"** wraps all detected chords in 1 click, immediately refreshing `"En esta hoja"` diagrams, musical key detection, Read-mode chord pills, and transposition, transferring keyboard focus cleanly to the `<Textarea>` (Write) or reader container (Read), and presenting an 8-second Sonner toast with a guarded **"Deshacer"** action (automatically dismissed on save or unmount).
   - Clicking **"Ignorar"** transfers focus cleanly and suppresses the banner for the current session without persisting to Firestore; unrelated lyric/metadata edits keep it dismissed, adding any new unbracketed chord re-enables it immediately, and manually clearing/fixing all unbracketed chords down to `0` automatically resets the dismissal so future pasted chord blocks trigger detection again.
4. **Atomic submit-time confirmation chained cleanly before Transposition & Key Detection (`AC-4`, `AC-5`):**
   - When submitting a Zod-valid form in **Create** mode (`mode === 'create'`), or in **Edit** mode **strictly when `content` has been modified** (`Boolean(dirtyFields.content)`), if unbracketed chords remain and have not been dismissed, `UnbracketedChordsDialog` offers **"Ajustar y guardar"**, **"Guardar sin ajustar"**, or **"Cancelar"** (`Escape`).
   - All staged adjustments across the 3-dialog chain (`UnbracketedChordsDialog` → `ApplyTranspositionDialog` → `KeyDetectionDialog`) are held in memory until the final submit commit, so cancelling at **any** later dialog leaves the editor's `content`, `key`, and `transposeSemitones` completely unmutated.

## 2. User Stories

- **US-1 (Core User Story):** As a musician creating or editing a chord sheet in Melodium (typing manually or pasting songs from external sources), I want the editor to automatically detect chords written without square brackets (`[]`) on chord lines—across both **Escritura** and **Lectura** modes—and ask me if I want to adjust them, so that I can convert them to the standard `[Chord]` format in one click without altering song lyrics or any text already inside brackets, immediately unlocking chord diagrams, key detection, interactive reading/playback, and transposition.
- **US-2 (Safe Recovery & Non-Intrusive Control):** As a musician experimenting with automatic formatting, I want an accessible 8-second **"Deshacer"** action if I change my mind after adjusting (safely cleared once I save), a session-scoped **"Ignorar"** option that stays quiet while I continue editing lyrics yet re-arms if I fix all chords and paste new ones later, and an atomic save confirmation that never interrupts me in Edit mode when I only edited metadata (such as song title or tempo) and never mutates my draft if I cancel a subsequent save dialog.

## 3. Functional Requirements

### FR-1 — Pure Unbracketed Chord Detection & Single-Letter Disambiguation (`AC-6`, `AC-7`)
Create a pure, side-effect-free, linear-time ($O(n)$) domain utility `app/src/features/chord-sheets/utils/detectUnbracketedChords.ts` reusing `isValidChordToken` from `./detectMusicalKey` and `normalizeChordAccidentals` from `@/shared/utils/chordTheory` (zero circular imports, zero external dependencies):

- **Data contract:**
  - `UnbracketedChordMatch`: `{ lineIndex: number; start: number; end: number; symbol: string }` where `start`/`end` are exact zero-based character offsets in the raw `content` string across `\n`, `\r\n`, and standalone `\r` line endings.
  - `UnbracketedChordsDetection`: `{ matches: readonly UnbracketedChordMatch[]; count: number; lineCount: number; uniqueSymbols: readonly string[]; symbolCounts: Readonly<Record<string, number>> }`:
    - `count` equals `matches.length` (total detected unbracketed chord occurrences).
    - `uniqueSymbols` preserves order of first appearance and deduplicates by `normalizeChordAccidentals(symbol)` (keeping the first-seen written spelling, e.g., `F♯m` and `F#m` deduplicate to a single preview entry).
    - `symbolCounts` maps each normalized chord key (`normalizeChordAccidentals(symbol)`) to its total occurrence count.
  - `WrapUnbracketedChordsResult`: `{ nextContent: string; wrappedCount: number; lineCount: number; exceedsLimit: boolean }`.
- **Notation policy:**
  - Strictly case-sensitive American chord notation validated via `isValidChordToken` (`A–G`, optional accidentals `#`/`b`/`♯`/`♭`, standard qualities `m`, `maj`, `M`, `min`, `dim`, `°`, `ø`, `aug`, `+`, `sus2`, `sus4`, `add9`, `5`, numeric extensions, parenthesized tensions like `Bm7(b5)` / `C(add9)`, and slash bass like `D/F#`).
  - Lowercase tokens (`am`, `g`, `c`) and Latin/solfege names (`Do`, `Re`, `Mi`, `Fa`, `Sol`, `La`, `Si`) are **not** matched.
- **Line splitting & Unicode whitespace handling:**
  - Split raw `content` while tracking exact `lineStart`/`lineEnd` offsets for `\r\n`, `\n`, and standalone `\r` (matching `normalizeChordSheetContent`'s `/\r\n?/g` semantics).
  - Treat standard whitespace (including NBSP `\u00A0`) and zero-width invisible characters (`\u200B`, `\u200C`, `\u200D`, `\uFEFF`) as token separators outside brackets without including them inside wrapped `[...]` offsets.
- **Strict bracket immunity (`[...]`):**
  - Every closed `[...]` span on a line (including empty `[]`) is skipped verbatim—its contents are never matched, never modified, and never double-wrapped. If the inner non-whitespace token passes `isValidChordToken`, the line records `hasBracketedChord = true` (used for multi-chord qualification on mixed lines like `[Am]   G`).
  - If a line contains an unclosed `[` (no matching `]` on the same line, e.g., while typing `[Am`), everything from `[` to the end of that line is ignored as an in-progress bracketed token.
  - If a line contains an orphan closing `]` outside any `[...]` span (e.g., `Am]   G` or nested `[[Am]]` leaving a trailing `]`), that outside chunk fails validation and rejects the entire line safely.
- **Chord-line qualification & lyric protection:**
  - Before chunk tokenization, verify across all outside-bracket segments of the line that:
    1. No empty parentheses matching `/\([\s\u200B-\u200D\uFEFF]*\)/` appear (e.g., `"Am () G"`, `"Am (   ) G"`, `"Am (\u200B) G"`).
    2. Parentheses `(` and `)` are **globally balanced** across the line's outside-bracket segments (depth never drops below `0` and ends at `0` — permitting `(G)`, `((G))`, `(Am  G)`, `( Am  G )`, and `([Am]  G)` while rejecting unclosed `(Am`, orphan `G)`, `(x2`, and `x2)`).
  - A line is evaluated by inspecting every text segment outside `[...]`, split on whitespace/zero-width separators into chunks:
    1. Pure musical separator/annotation chunks are tolerated without producing chord matches: atomic barlines & repeat barlines (`|`, `||`, `|:`, `:|`, `|::`, `::|`), structural separators (`-`, `–`, `—`, `/`, `,`, `;`, `*`), pure open-only or close-only paren runs (`/^\(+$/` or `/^\)+$/` — enabling spaced parenthesized chords like `( Am  G )` and `(( Am ))`, subject to the line-level balance and no-`()` checks above), explicit repeat markers with strictly balanced parens (`/^(?:[xX×]\d+|\([xX×]\d+\)|\d+[xX×]|\(\d+[xX×]\))$/`, e.g. `x2`, `X4`, `×2`, `(x2)`, `2x`, `(2x)` — flagging `hasExplicitRepeatMarker = true` on the line), and uppercase No-Chord markers (`N.C.`, `NC`, `N.C`). Bare `:` is **not** a valid standalone separator.
    2. Each chunk is tested directly with `isValidChordToken(chunk)` **before** delimiter splitting so internal chord syntax (`Bm7(b5)`, `C(add9)`, `D/F#`, `C+`, `B°`, `Bø`) is never broken apart.
    3. Otherwise, the chunk is split on atomic repeat barlines (`|::`, `::|`, `|:`, `:|`) and hard non-chord delimiters (`|`, `-`, `–`, `—`, `,`, `;`, `*`) — explicitly **excluding** bare `:`, `/`, `.`, `?`, and `!` — then each sub-token is checked against balanced repeat markers (flagging `hasExplicitRepeatMarker = true`), `N.C.`/`NC`, `isValidChordToken`, or iterative unbalanced outer parentheses stripping (`(G)`, `((G))`, `(Bm7(b5))`, `(Am`, `G)`, `(N.C.)`, `N.C.)`) followed by checking `isValidChordToken`, `N.C.`/`NC`, or balanced repeat markers (flagging `hasExplicitRepeatMarker = true`, while preserving internal balanced chord parens and rejecting unbalanced internal parens like `Bm7(b5`).
    4. Unspaced `/` tokens that do NOT satisfy `isValidChordToken` (e.g., `C/Am`, `G/Em`, `A/B/C`), bare `:` tokens (`A:`, `G:`), unspaced repeat attachments (`Am(x2)`), empty parentheses `()` / `(   )`, line-unbalanced parens (`(Am`, `Am G)`, `(x2`, `x2)`), and prose punctuation (`.`, `?`, `!` such as `"A."`, `"E!"`, `"G?"`) fail validation and reject the entire line.
    5. If **any** chunk or sub-token outside `[...]` fails validation (e.g., any normal lyric word such as `"veces"`, `"dreaming"`, `"sin"`, `"Verso"`), the **entire line is rejected** (`0` matches).
  - Lines with `0` valid unbracketed chords (blank lines, standalone `[Verso]`, already-bracketed `[Am]   [G]`, pure separator/repeat lines `---` / `(x2)` / `N.C.`) yield `0` matches.
  - Mixed lines (`[Am]   G   [C]   F`) and section-prefixed chord lines (`[Intro] Am G C F`) are accepted, matching only the unbracketed chords (`G`, `F` or `Am`, `G`, `C`, `F`).
- **Two-pass single-letter chord disambiguation (`A`–`G`):**
  - **Pass 1** classifies every line independently of lookahead into:
    - `'blank'` (whitespace only)
    - `'section'` (standalone `[NonChord]` matching `parseChordSheetDocument`)
    - `'bracketed-chords-only'` (`hasBracketedChord === true`, `0` unbracketed chords, and all outside-bracket tokens are whitespace or valid musical separators/repeats/`N.C.`, e.g. `"[Am]   [G]"`, `"[Am]   [G]   (x2)"`, `"| [Am] | [G] |"`)
    - `'pure-separators'` (`0` bracketed or unbracketed chords and **zero** alphabetic lyric words outside `[...]`—covering `"---"`, `"| |"`, `"(x2)"`, `"N.C."`, `"[Intro] (x2)"`, and non-alphabetic lines like `"1."` or `"???"`)
    - `'unbracketed-chord-certain'` (valid chord line that is NOT bare single-letter ambiguous: has `>= 2` unbracketed chords, OR `hasBracketedChord === true`, OR its single chord is compound `!/^[A-G]$/`, OR `hasExplicitRepeatMarker === true` e.g. `A (x2)`)
    - `'single-letter-ambiguous'` (valid chord line with `unbracketedChords.length === 1`, `hasBracketedChord === false`, `/^[A-G]$/.test(symbol)`, and `hasExplicitRepeatMarker === false` — e.g., `A` or `| A |`)
    - `'lyric'` (**positively defined:** did not classify above AND contains at least one Unicode letter `/\p{L}/u` outside `[...]`, covering both plain lyrics `"Cuando te vuelvo a ver"` and hybrid ChordPro lines `"[G]Cuando te vuelvo a ver"`, while rejecting numeric/symbol-only lines like `"1."` or `"---"`)
  - **Pass 2** resolves every `'single-letter-ambiguous'` line deterministically:
    - Accept **if and only if** `lines[lineIndex + 1]?.kind === 'lyric'`.
    - Reject when followed by `'blank'`, `'section'`, `'bracketed-chords-only'`, `'pure-separators'`, `'unbracketed-chord-certain'`, another `'single-letter-ambiguous'` (e.g., `A\nE\nLetra` accepts `E` and rejects `A`), or EOF.

### FR-2 — Exact In-Place Wrapping & 50,000-Character Limit Guard (`AC-2`, `AC-6`)
- `wrapUnbracketedChords(content, maxLength = CHORD_SHEET_LIMITS.contentMax)`:
  - Calls `detectUnbracketedChords(content)`. If `count === 0`, returns `{ nextContent: content, wrappedCount: 0, lineCount: 0, exceedsLimit: false }`.
  - Reconstructs `nextContent` in a single forward pass inserting `[` at each `match.start` and `]` at each `match.end`, preserving all leading/internal/trailing spaces, tabs, separators, line endings (`\n`, `\r\n`, `\r`), bracketed tokens, and lyrics **byte-for-byte**.
  - Validates `normalizeChordSheetContent(nextContent).length <= maxLength`. When exceeded, returns `{ nextContent: content, wrappedCount: 0, lineCount: 0, exceedsLimit: true }` without mutating or truncating `content`.
  - **Idempotency invariant:** `detectUnbracketedChords(wrapUnbracketedChords(content).nextContent).count === 0` whenever `!exceedsLimit`.

### FR-3 — Memoized Live Banner (Write & Read Modes), 1-Click Undo & Deterministic Focus Handoff (`AC-1`, `AC-2`, `AC-7`)
- **Scope:** Active in `ChordSheetForm` for both `mode="create"` (`/chord-sheets/new`) and `mode="edit"` (`/chord-sheets/:chordSheetId/edit`), across **both `Escritura` and `Lectura` modes**.
- **Memoized deferred derivation (zero `useEffect`):**
  - `ChordSheetForm` computes `const liveUnbracketedDetection = useMemo(() => detectUnbracketedChords(deferredContent), [deferredContent])` from existing `useDeferredValue(watchedContent)` so edits to metadata (`Nombre`, `Tempo`, etc.) and chord hovers in `Lectura` never re-scan `content`.
  - Displays `<UnbracketedChordsBanner>` directly inside `<section data-slot="editor-content-canvas">` above `<ChordSheetContentEditor>` whenever:
    1. `liveUnbracketedDetection.count > 0`, AND
    2. `!isUnbracketedDetectionDismissed(liveUnbracketedDetection, dismissedChordCounts)`, AND
    3. `!isContentOverLimit` *(hidden while `content` already exceeds `50,000` characters and shows the Zod length error)*.
  - Remains visible and actionable regardless of `viewMode` (`'write'` | `'read'`), visual transposition offset, or capo-to-piano adaptation.
  - Both banner buttons strictly receive `disabled={isSubmitting}`.
- **1-click adjustment, 8-second guarded Undo (`Deshacer`), & deterministic focus handoff:**
  - Clicking **"Ajustar acordes"** (or **"Ajustar acorde"** when `count === 1`):
    1. Runs `wrapUnbracketedChords(getValues('content') ?? '', CHORD_SHEET_LIMITS.contentMax)`. If `result.wrappedCount === 0` (e.g., user edited right before `deferredContent` caught up), return cleanly as a no-op without firing a toast or mutating state.
    2. If `exceedsLimit`, triggers `toast.error(CHORD_SHEET_COPY.toastContentLimitReached, { id: 'chord-sheet-content-limit' })` without modifying `content`.
    3. Otherwise overwrites `lastUndoSnapshotRef.current = { previousContent, appliedContent: result.nextContent }` (sequential adjustments always track the most recent adjustment), updates RHF `content` via `setValue('content', result.nextContent, { shouldDirty: true, shouldValidate: true })`, resets `dismissedChordCounts = null`, clears stale textarea cursor tracking (`hasTouchedContentCursorRef.current = false`, `lastSelectionRef.current = null`) so subsequent `+ Insertar` chord/section actions never splice mid-chord on shifted offsets, clears hover/modal chord overlays, and immediately updates **"Acordes en esta hoja"**, `KeyDetectionBanner`, Read-mode chord pills, and transposition eligibility.
    4. Moves keyboard focus deterministically via `requestAnimationFrame` using `{ preventScroll: true }` (zero `useEffect`, WCAG 2.4.3, avoiding abrupt scroll-jumps on long sheets) so unmounting the banner never drops focus to `<body>`:
       - In `Escritura`: calls `contentTextareaRef.current?.focus({ preventScroll: true })` and sets `setSelectionRange(target.value.length, target.value.length)` (updating `lastSelectionRef` safely at the end of the document so `onFocus` never re-captures a stale mid-chord offset across browsers or `jsdom`).
       - In `Lectura`: calls `readerContainerRef.current?.focus({ preventScroll: true })` (where `ChordSheetReader` applies `tabIndex={containerRef ? -1 : undefined}` so read-only Detail `Spec 006` experiences zero DOM or focus change).
    5. Fires a Sonner confirmation toast (`id: 'chord-sheet-unbracketed-adjusted'`, `duration: 8000` for WCAG 2.2 SC 2.2.1 compliance — serving as primary recovery since programmatic `setValue` clears native `<textarea>` `Ctrl+Z` history) with an inline **"Deshacer"** action button:
       - Clicking **"Deshacer"** reverts strictly `content` (leaving `Tonalidad` and all other metadata fields untouched, while `detectMusicalKey` continues operating normally against the restored `content`) via `setValue('content', snapshot.previousContent, { shouldDirty: true, shouldValidate: true })` and resets stale `lastSelectionRef.current = null` / `hasTouchedContentCursorRef.current = false` **only if** the form is still mounted and `getValues('content') === snapshot.appliedContent`.
       - If the user has already manually edited `content` after adjusting, clicking **"Deshacer"** does **not** overwrite their newer edits and displays an informative error toast (`"No se pudo deshacer porque el contenido cambió después del ajuste."`).
       - Starting/executing a form submit (in both Create and Edit) OR unmounting the form (via existing React 19 ref-callback teardown, zero `useEffect`) immediately clears `lastUndoSnapshotRef.current = null` and calls `toast.dismiss?.('chord-sheet-unbracketed-adjusted')` so an already-saved Edit sheet can never be reverted by a lingering toast.

### FR-4 — Self-Resetting Smart Session-Only Dismissal (`Ignorar`) (`AC-3`, `AC-7`)
- Pure helper `isUnbracketedDetectionDismissed(detection, dismissedCounts)`:
  - Clicking **"Ignorar"** in `UnbracketedChordsBanner` records `dismissedChordCounts = liveUnbracketedDetection.symbolCounts` in local component state (never persisted to `localStorage` or Firestore, and never marking the form dirty), updates a persistent visually hidden status region (`<p role="status" aria-atomic="true" className="sr-only">`) with `"Sugerencia de acordes sin corchetes ignorada."` (WCAG 2.2 SC 4.1.3 — cleared back to `""` on subsequent content edits or adjustments so a later second `"Ignorar"` in the same session always produces a fresh DOM announcement), and transfers keyboard focus deterministically via `requestAnimationFrame` (`focus({ preventScroll: true })`) to `contentTextareaRef.current` (Write) or `readerContainerRef.current` (Read).
  - Returns `true` while every currently detected normalized chord key satisfies `detection.symbolCounts[key] <= (dismissedCounts[key] ?? 0)`.
  - **Automatic reset at `0` (zero `useEffect`, `<StrictMode>`-safe):** Whenever `dismissedChordCounts !== null` and `liveUnbracketedDetection.count === 0` (e.g., user manually wrapped or deleted all unbracketed chords), `ChordSheetForm` clears `dismissedChordCounts` back to `null` via React's documented render-time state adjustment (and clears immediately in `onContentChange` when content becomes empty). Consequently, once the deferred zero state settles, pasting a new verse containing the same chord symbols later in the session immediately re-triggers both the live banner and submit-time confirmation.
  - Editing lyrics, inserting blank lines or `[Sección]` headers, changing metadata, or manually bracketing a non-zero subset of dismissed chords keeps the banner (and submit dialog) suppressed; adding any new unbracketed chord occurrence that exceeds `dismissedCounts` re-displays the banner automatically.

### FR-5 — Atomic Submit-Time Confirmation Dialog & Deterministic Save Chaining (`AC-4`, `AC-5`)
- **Trigger condition on Zod-valid submit (`handleValidSubmit`):**
  - Runs strictly **after** Zod validation passes (invalid `name`/`tempo`/`capo`/`content` focuses the first invalid field as in `FR-8` without opening `UnbracketedChordsDialog`).
  - Evaluates exact `exactDetection = detectUnbracketedChords(values.content)` synchronously at submit time.
  - Opens `<UnbracketedChordsDialog>` (`shadcn/ui` `AlertDialog`, suppressed if `unsaved.isBlocked === true` so two `AlertDialog`s never stack simultaneously) when ALL of the following hold:
    1. `exactDetection.count > 0`
    2. `!isUnbracketedDetectionDismissed(exactDetection, dismissedChordCounts)`
    3. `mode === 'create' || Boolean(dirtyFields.content)` *(in Edit mode, editing only metadata such as `Nombre`, `Tempo`, or `Capotraste` without modifying `content` MUST NOT interrupt save with this dialog)*.
- **Atomic staged submit orchestration (zero premature form mutation on cancel):**
  - Dialog stages pass an immutable in-memory staged payload `{ values: ChordSheetFormValues; forceContentDirty: boolean; appliedWrap: boolean; appliedTransposition: boolean }` through up to 3 sequential confirmation dialogs (all gated by `!unsaved.isBlocked` so `UnsavedChangesDialog` never stacks with any stage of the submit chain) **without calling `setValue(...)` or mutating `transposeSemitones` until the terminal commit**:
    1. **`UnbracketedChordsDialog` (if triggered; action buttons disabled while `isSubmitting === true` to prevent double dispatch):**
       - **"Ajustar y guardar"** (primary `AlertDialogAction` with `event.preventDefault()`): runs `wrapUnbracketedChords(values.content, CHORD_SHEET_LIMITS.contentMax)`. If `exceedsLimit`, closes dialog, displays `toastContentLimitReached`, and aborts submit cleanly. Otherwise stages `{ values: { ...values, content: wrap.nextContent }, forceContentDirty: true, appliedWrap: true }` and advances to Stage 2.
       - **"Guardar sin ajustar"** (secondary `Button`): closes dialog and advances to Stage 2 with original `values`.
       - **"Cancelar"** (`AlertDialogCancel` / `Escape` / overlay close): clears staged state and returns to the editor with zero mutations.
    2. **`ApplyTranspositionDialog` (`mode="submit"`, gated strictly on synchronous `activeSubmitTransposeSemitones = extractUsedChordSymbols(values.content).length > 0 ? transposeSemitones : 0` computed from exact pre-wrap `values.content` — avoiding `deferredContent` lag, phantom stale transpositions, and a `semitones === 0` `null`-render deadlock — and passing `activeSubmitTransposeSemitones` explicitly to `<ApplyTranspositionDialog semitones={...} />`):**
       - **"Aplicar y guardar"**: computes `transposeChordSheetContent(staged.values.content, activeSubmitTransposeSemitones, contentMax)` (aborting cleanly with `toastContentLimitReached` if exceeded) and stages transposed `content` + `key`, advancing to Stage 3 with `forceContentDirty: true`.
       - **"Guardar tono original"**: advances to Stage 3 preserving `staged` (including `forceContentDirty` from Stage 1).
       - **"Cancelar"** (`Escape`): clears staged state and returns to the editor with **zero mutations** (even if Stage 1 was `"Ajustar y guardar"`!).
    3. **`KeyDetectionDialog` (if `staged.values.key === 'none'` and `detectMusicalKey(staged.values.content)` finds a key, per `FR-9` rules):**
       - **"Usar `<Key>` y guardar"**: stages `key: detectedKey` and advances to Stage 4.
       - **"Guardar sin tonalidad"**: advances to Stage 4 without `key`.
       - **"Cancelar"** (`Escape`): clears staged state and returns to the editor with **zero mutations** (even if Stage 1 or Stage 2 were accepted!).
    4. **Terminal commit (`commitAndExecuteSubmit`):**
       - Atomically applies any staged `content` / `key` changes via `setValue(..., { shouldDirty: true, shouldValidate: true })` (clearing `lastSelectionRef` / `hasTouchedContentCursorRef` when `content` changed), resets `transposeSemitones` to `0` if transposition was staged, clears `dismissedChordCounts = null` **strictly when `staged.appliedWrap === true`** (preserving an active `"Ignorar"` dismissal across Edit saves where chords were not wrapped!), clears `lastUndoSnapshotRef.current = null` and calls `toast.dismiss?.('chord-sheet-unbracketed-adjusted')`, and invokes `executeSubmit(finalValues)`.
       - **Save failure behavior (`503` / network error):** If the Firestore create/update mutation fails after terminal commit, the committed editor updates (`content`/`key`) remain intact in the form alongside the standard Spanish save-error toast so the user can retry saving directly without re-answering confirmation dialogs.

## 4. Non-Functional Requirements

- **Accessibility (WCAG 2.2 AA — `Constitution §2` & `react-a11y`):**
  - `UnbracketedChordsBanner` uses a semantic region (`role="region"`, `aria-label="Sugerencia de acordes sin corchetes"`) rather than a conditionally-mounted `aria-live` container (avoiding dropped first-mount announcements and per-keystroke screen-reader chatter), while action outcomes announce politely via Sonner's live region (adjust / undo / limit error) and a persistent visually hidden `<p role="status" aria-atomic="true" className="sr-only">` inside `ChordSheetForm` (for `"Ignorar"`, WCAG 2.2 SC 4.1.3).
  - Decorative icon uses `aria-hidden="true"`; action buttons use native `<button type="button">` with visible `:focus-visible` outlines, `≥ 4.5:1` contrast in light & dark modes across all 5 OKLCH accent palettes, and mobile-ergonomic touch sizing (`min-h-9 sm:min-h-7`, `touch-manipulation`).
  - Deterministic keyboard focus handoff on banner dismiss/adjust (WCAG 2.4.3) into `contentTextareaRef` (Write) or `readerContainerRef` (Read, with `tabIndex={containerRef ? -1 : undefined}` so `Spec 006` Detail remains completely unaffected).
  - 8-second Undo toast duration (`duration: 8000`, WCAG 2.2 SC 2.2.1).
  - `UnbracketedChordsDialog` uses `shadcn/ui` `AlertDialog` (Radix focus trap, `role="alertdialog"`, `aria-modal="true"`, `Escape` to cancel, focus restoration on close).
  - Respects `prefers-reduced-motion: reduce` (`motion-reduce:transition-none`).
  - Zero `jest-axe` violations across `UnbracketedChordsBanner`, `UnbracketedChordsDialog`, `ChordSheetForm`, `ChordSheetCreatePage`, and `ChordSheetEditPage`.
- **Performance (`Constitution §6` + `react-performance`):**
  - Live detection runs on `useDeferredValue(watchedContent)` wrapped in `useMemo(..., [deferredContent])` in linear $O(n)$ time (zero backtracking / zero ReDoS regexes), keeping `INP < 200ms` on `50,000`-character chord sheets and zero wasted scans during metadata typing or chord hovers.
  - Zero bundle regressions (no new npm dependencies; minimal feature-local utility + two lightweight components inside the lazy-loaded `chord-sheets` feature).
- **Engineering & Governance (`Constitution §3–§5`, `§8`):**
  - **Zero `useEffect` / `useLayoutEffect` / `useInsertionEffect` / `useEffectEvent`** (`react-effects`).
  - **Zero cross-feature imports**; strictly inside `app/src/features/chord-sheets/` (`react-architecture`).
  - **Zero new dependencies** (`react-stack`) and **zero Firestore schema or security rule changes**.
  - All user-facing UI copy, dialog messages, button labels, and toasts in Spanish; all code, types, comments, commits, tests, and specs in English.
  - Quality gates: `pnpm typecheck`, `pnpm lint`, `pnpm test:coverage` (`≥ 90%` across lines, functions, branches, statements), `pnpm build`, and `pnpm e2e` must pass 100%.

## 5. UI/UX & Canonical Spanish Copy Specification

### Visual Placement (Editor Center Canvas — Both `Escritura` & `Lectura`)
```text
┌─────────────────────────────────────────────────────────────────────────┐
│ [Sparkles] Tonalidad detectada: Am       [Aplicar Am] [Ignorar]         │  ← (only when right panel collapsed)
│ [Wand2]    Detectamos 6 acordes sin corchetes (Am, G, C, F…)            │  ← UnbracketedChordsBanner
│                                          [Ajustar acordes] [Ignorar]    │     (visible in Write & Read)
├─────────────────────────────────────────────────────────────────────────┤
│ Contenido de la hoja de acordes *                                       │
│ [ ✎ Escritura | 📖 Lectura ]                                            │
│ [+ Intro] [+ Verso] [+ Pre-Coro] [+ Coro] ...                           │
│ ┌─────────────────────────────────────────────────────────────────────┐ │
│ │ Am       G                                                          │ │
│ │ Me quieren agitar                                                   │ │
│ └─────────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────┘
```

### Canonical Spanish Copy Catalog (`CHORD_SHEET_COPY` in `chordSheetConstants.ts`)
- **Preview formatting helper:** `<count>` represents total detected chord occurrences (`matches.length`), while `<preview>` displays up to 4 deduplicated chord symbols (`uniqueSymbols.slice(0, 4)`) joined by `", "` (appending `"…"` when `uniqueSymbols.length > 4`), e.g., `"Am, G, C, F"` or `"Am, G, C, F…"`.
- **Inline Banner (`UnbracketedChordsBanner`):**
  - Accessible region label (`aria-label`): `"Sugerencia de acordes sin corchetes"`
  - Label (`count === 1`): `"Detectamos 1 acorde sin corchetes (<preview>)"`
  - Label (`count > 1`): `"Detectamos <count> acordes sin corchetes (<preview>)"`
  - Primary button (`count === 1`): `"Ajustar acorde"`
  - Primary button (`count > 1`): `"Ajustar acordes"`
  - Dismiss button: `"Ignorar"`
  - Polite status announcement (`sr-only` on ignore): `"Sugerencia de acordes sin corchetes ignorada."`
- **Submit Confirmation Dialog (`UnbracketedChordsDialog`):**
  - *(Single consistent copy regardless of whether `Tonalidad` is already selected.)*
  - Title: `"¿Ajustar acordes sin corchetes antes de guardar?"`
  - Description:
    - Singular (`count === 1`): `"Detectamos 1 acorde sin corchetes (<preview>). Envolverlo en [ ] permite ver su diagrama, transponer y detectar la tonalidad automáticamente."`
    - Plural (`count > 1`, `lineCount === 1`): `"Detectamos <count> acordes sin corchetes en 1 línea (<preview>). Envolverlos en [ ] permite ver sus diagramas, transponer y detectar la tonalidad automáticamente."`
    - Plural (`count > 1`, `lineCount > 1`): `"Detectamos <count> acordes sin corchetes en <lineCount> líneas (<preview>). Envolverlos en [ ] permite ver sus diagramas, transponer y detectar la tonalidad automáticamente."`
  - Cancel button: `"Cancelar"` (`CHORD_SHEET_COPY.cancel`)
  - Secondary button: `"Guardar sin ajustar"`
  - Primary button: `"Ajustar y guardar"`
- **Sonner Toasts:**
  - Adjusted (`count === 1`, `duration: 8000`): `"1 acorde ajustado con corchetes."` + action `"Deshacer"`
  - Adjusted (`count > 1`, `duration: 8000`): `"<count> acordes ajustados con corchetes."` + action `"Deshacer"`
  - Undo action label: `"Deshacer"`
  - Undo success: `"Ajuste de acordes deshecho."`
  - Undo unavailable (content modified manually after adjustment): `"No se pudo deshacer porque el contenido cambió después del ajuste."`
  - Limit exceeded: reuses existing `CHORD_SHEET_COPY.toastContentLimitReached` (`"No hay espacio disponible: el límite es de 50,000 caracteres."`).

## 6. Architecture & Boundaries (`react-architecture`)

- Feature graph remains unchanged (`app/routes → features → shared`; **zero cross-feature imports**).
- No files added to `app/src/shared/` (promotion gate not needed: this logic and UI belong strictly to `features/chord-sheets`).
- Public API of `features/chord-sheets/index.ts` remains unchanged.
- All new files live inside `app/src/features/chord-sheets/`:
  - `utils/detectUnbracketedChords.ts`
  - `components/editor/UnbracketedChordsBanner.tsx`
  - `components/editor/UnbracketedChordsDialog.tsx`
- Existing modified files inside `app/src/features/chord-sheets/`:
  - `utils/chordSheetConstants.ts`
  - `components/chords/ChordSheetReader.tsx` (optional `containerRef` prop + conditional `tabIndex={containerRef ? -1 : undefined}` on reader container for deterministic Read-mode focus handoff without altering `Spec 006` Detail)
  - `components/editor/ChordSheetContentEditor.tsx` (forward optional `readerRef` to `ChordSheetReader`)
  - `components/editor/ChordSheetForm.tsx`

## 7. Acceptance Criteria

- **AC-1 (Live Non-Blocking Detection in Write & Read Modes):** Typing, pasting, or opening a sheet with valid unbracketed chord lines (within the `50,000`-char limit) in either **Create** or **Edit** displays `UnbracketedChordsBanner` above the content editor in **both `Escritura` and `Lectura` modes**, showing exact detected occurrence count, compact deduplicated chord preview, **"Ajustar acorde(s)"**, and **"Ignorar"** (disabled while `isSubmitting`).
- **AC-2 (One-Click Adjustment, 8s Guarded Undo & Focus Handoff):** Clicking **"Ajustar acordes"** wraps every detected chord in `[...]` preserving exact original spacing/separators/line endings, marks the form dirty, immediately populates `"Acordes en esta hoja"`, triggers `KeyDetectionBanner` (when key is unset), activates interactive chord pills and transposition in `Lectura`, moves keyboard focus deterministically to the `<Textarea>` (Write) or reader container (Read), and shows an 8-second Sonner toast with **"Deshacer"**. Clicking **"Deshacer"** restores exact prior `content` (leaving independent metadata untouched) if no manual edit occurred afterward, refuses safely without clobbering newer edits if `content` changed after adjusting, and is automatically dismissed when saving or unmounting.
- **AC-3 (Self-Resetting Smart Session-Only Dismissal):** Clicking **"Ignorar"** moves focus deterministically to the `<Textarea>` (Write) or reader container (Read) and hides the banner without dirtying the form or persisting to Firestore. Editing lyrics, inserting blank lines/section tags, changing metadata, or manually bracketing a non-zero subset of dismissed chords keeps it hidden; adding any new unbracketed chord—OR manually clearing/fixing all unbracketed chords to `0` and later pasting new unbracketed chords—automatically displays it again.
- **AC-4 (Submit-Time Confirmation & Edit Metadata Non-Interruption):** Clicking Save on a Zod-valid form in **Create** mode—or in **Edit** mode **strictly when `content` was modified** (`dirtyFields.content === true`)—while non-dismissed unbracketed chords exist opens `UnbracketedChordsDialog` with **"Ajustar y guardar"**, **"Guardar sin ajustar"**, and **"Cancelar"** (`Escape`). Editing only metadata (e.g., `Nombre`, `Tempo`, `Capotraste`) on an existing Edit sheet with pre-existing unbracketed chords saves directly without opening `UnbracketedChordsDialog`.
- **AC-5 (Atomic Save Dialog Chaining):** Choosing **"Ajustar y guardar"** stages wrapped chords in memory and seamlessly evaluates pending visual transposition (`ApplyTranspositionDialog`) and musical key detection (`KeyDetectionDialog`), committing all staged mutations atomically only at final save—so cancelling at Stage 2 or Stage 3 returns to the editor with zero form mutations.
- **AC-6 (Zero Lyric or Bracket Corruption & 50k Limit Safety):** No line containing normal lyric words, no text inside `[...]`, no unclosed `[...` token being typed, no orphan `]`, no bare `:` (`A:`), no unspaced non-bass `/` (`C/Am`), no unspaced repeat (`Am(x2)`), no empty `()`, no lowercase/Latin words, and no bare single-letter (`A`–`G`) without an immediate genuine lyric line below or explicit repeat marker (`A (x2)`) is ever modified. Wrapping that would exceed `50,000` characters aborts cleanly with `toastContentLimitReached` and zero truncation. Transposition (`transposeChordSheetContent` and `GuitarToPianoCapoDialog`) continues operating exclusively on `[Chord]` tokens, treating all unbracketed text as plain song text.
- **AC-7 (Accessibility, Performance & Quality Gates):** Zero `useEffect` / `useLayoutEffect` / `useInsertionEffect` / `useEffectEvent`, zero cross-feature imports, zero new npm dependencies, `useMemo` over `useDeferredValue(watchedContent)` protecting `INP < 200ms`, WCAG 2.2 AA compliance (semantic region banner, deterministic focus handoff, 8s Undo toast, accessible `AlertDialog`, mobile-ergonomic targets, zero `jest-axe` violations), `320px` mobile reflow, and `pnpm typecheck`, `pnpm lint`, `pnpm test:coverage` (`≥ 90%`), `pnpm build`, and `pnpm e2e` passing 100%.

## 8. Edge Cases

- **EC-1 (Lyrics matching chord letters):** `"A veces me voy"`, `"Am I dreaming"`, `"E res mi luz"`, `"Am G C F sin corchetes"` → entire line rejected (`0` matches).
- **EC-2 (Already bracketed chords, section headers & malformed brackets):** `"[Verso]"`, `"[Am]   [G]"`, `"[Em]Me quieren [Bm]agitar"` → completely ignored (never double-wrapped); `"[]   Am   G"` → empty `[]` skipped, `Am` and `G` detected; `"Am]   G"` and `"[[Am]]"` → orphan `]` rejects the entire line safely.
- **EC-3 (Mixed bracketed & unbracketed line / section-prefixed line):** `"[Am]   G   [C]   F"` → `"[Am]   [G]   [C]   [F]"`; `"[Intro] Am G C F"` → `"[Intro] [Am] [G] [C] [F]"`.
- **EC-4 (Instrumental chord-only lines without lyrics below):** `"[Intro]\nAm   G   C   F\n\n[Verso]"` → all 4 chords detected (compound chord `Am` and ≥ 2 chords).
- **EC-5 (Single-letter chord `A`–`G` disambiguation):**
  - `"A\nCuando te vuelvo a ver"` and `"A\n[G]Cuando te vuelvo a ver"` → detected (`[A]`, followed by `'lyric'`).
  - `"A (x2)"` (even without lyrics below) → detected (`[A] (x2)`, explicit repeat marker).
  - `"A\n\nOtro verso"`, `"A"` at EOF, `"A\n[Coro]"`, `"A\n[E]   [D]"`, `"A\n[Am]   [G]   (x2)"`, `"A\n---"`, `"A\n(x2)"`, `"A\n1."`, `"A\n???"`, `"| A |"` without lyrics below → ignored.
  - Vertical chain `"A\nE\nCuando te vuelvo a ver"` → Pass 2 accepts `E` (directly above `'lyric'`) and rejects `A` (directly above `'single-letter-ambiguous'`).
  - `"A   E"` or `"[A]   E"` (without lyrics below) → detected (≥ 2 chords on line).
  - `"Am"` or `"F#"` or `"G7"` or `"D/F#"` alone without lyrics below → detected (compound chord).
- **EC-6 (Supported musical separators, outer parentheses & repeat markers):**
  - `"|: Am | G :|"`, `"| Am | G | C | F | (x2)"` → `"|: [Am] | [G] :|"`, `"| [Am] | [G] | [C] | [F] | (x2)"`.
  - `"Am - G - D/F# - Bm7(b5)"` → `"[Am] - [G] - [D/F#] - [Bm7(b5)]"`; `"Am / G / C / F"` → `"[Am] / [G] / [C] / [F]"`; `"(G)   ((Am))   (( C  F ))   (Am  N.C.)   Em7*   (N.C.)"` → `"([G])   (([Am]))   (( [C]  [F] ))   ([Am]  N.C.)   [Em7]*   (N.C.)"`.
- **EC-7 (Rejected non-chord syntax: bare `:`, unspaced non-bass `/`, prose punctuation, unspaced repeats, empty `()` / `(   )` / `(\u200B)`, unbalanced parens):**
  - `"A:"`, `"G: D"`, `"C/Am   F"`, `"A/B/C"`, `"A."`, `"E!"`, `"G?"`, `"Am(x2)"`, `"Am () G"`, `"Am (   ) G"`, `"Am (\u200B) G"`, `"(Am"`, `"Am   G)"`, `"Am (x2"`, `"Am x2)"`, `"Bm7(b5"` → entire line rejected (`0` matches).
- **EC-8 (Unclosed `[` while actively typing):** `"[Am"` or `"[Am]   [G"` → text from unclosed `[` to end of line ignored; no banner flicker mid-keystroke.
- **EC-9 (Case sensitivity & Latin notation):** `"am   g   c   f"` and `"Do   Re   Mi   Fa"` → ignored (`0` matches).
- **EC-10 (Unicode accidentals, NBSP/zero-width spaces & `\r\n` / `\r` line endings):**
  - `"G   Bb   F♯m   F#m   E♭maj7\r\nLetra"` → wraps all 5 preserving exact `\r\n` and original glyphs while deduplicating `F♯m`/`F#m` cleanly in `uniqueSymbols`/`symbolCounts`.
  - Legacy Mac `\r` line breaks split identically to `\n`.
  - Pasted `\u00A0` (NBSP) and `\u200B` (zero-width space) act cleanly as separators without ever being placed inside `[...]`.
- **EC-11 (`50,000`-character exact boundary & already-over-limit content):**
  - When `isContentOverLimit === true` (`> 50,000` chars already entered), `UnbracketedChordsBanner` stays hidden while the Zod length error is displayed.
  - Exact boundary: when wrapping brings `normalizeChordSheetContent(nextContent).length` to **exactly `50,000`**, wrapping **succeeds** (`exceedsLimit: false`); when it reaches **`50,001`** or more, wrapping aborts cleanly (both from the live banner and from `UnbracketedChordsDialog`), leaves `content` untouched, and shows `toastContentLimitReached`.
- **EC-12 (Undo edge cases: Edit save, manual edit, `KeyDetectionBanner`, sequential adjust, unmount):**
  - Clicking **"Guardar cambios"** in Edit mode (where the form remains mounted) immediately clears `lastUndoSnapshotRef` and dismisses the Undo toast so a saved sheet can never be reverted.
  - Manual edits to `content` after adjusting block stale Undo with an explanatory toast; separate metadata changes (e.g., applying `KeyDetectionBanner`) are left untouched by Undo; sequential adjustments track the latest snapshot; unmount dismisses the Undo toast safely.
- **EC-13 (Self-resetting `"Ignorar"` at `0`, preserving `"Ignorar"` across Edit save & Edit metadata-only save):**
  - Dismissing `Am   G`, manually fixing both to `[Am]   [G]` (`count === 0`), and later pasting `Am   G` again re-shows the banner and re-arms submit confirmation.
  - Dismissing `Am   G`, editing unrelated lyrics in Edit mode, and saving (`appliedWrap === false`) **preserves** `dismissedChordCounts` so the banner does not unexpectedly pop back up right after saving.
  - Opening an existing Edit sheet containing `'G  D  Em  C'` shows the live banner immediately, while editing only `Nombre` and clicking `"Guardar cambios"` saves directly without opening `UnbracketedChordsDialog`.
- **EC-14 (Read-mode adjustment during active transposition, atomic cancel on Stage 2/3, save network failure & post-adjust `+ Insertar` cursor safety):**
  - Adjusting from `Lectura` while `transposeSemitones !== 0` wraps raw chord tokens in `[...]`, immediately integrating them into the active visual transposition preview and `"Acordes en esta hoja"`.
  - Clicking **"Ajustar y guardar"** in `UnbracketedChordsDialog` when an older `transposeSemitones !== 0` state had already become inactive (`effectiveTransposeSemitones === 0` because all bracketed chords were previously removed) skips Stage 2 cleanly (never reviving a phantom transposition or deadlocking on `ApplyTranspositionDialog` returning `null`).
  - Clicking **"Ajustar y guardar"** in `UnbracketedChordsDialog` and then clicking **"Cancelar"** (or `Escape`) in `ApplyTranspositionDialog` or `KeyDetectionDialog` leaves the form's `content`, `key`, and `transposeSemitones` completely unchanged.
  - If Firestore save fails (`503`) after terminal commit, the committed form changes remain in the editor alongside the standard error toast ready for retry.
  - Clicking `+ Insertar` from the Chord Library (or a section pill) right after **"Ajustar acordes"** or **"Deshacer"** never splices into the middle of a newly wrapped `[Chord]` because stale `lastSelectionRef` offsets are cleared.
- **EC-15 (Both `KeyDetectionBanner` and `UnbracketedChordsBanner` visible simultaneously, including `320×640` mobile reflow):**
  - When the right metadata panel is collapsed and a sheet has both bracketed chords (`[Am] [G] [C] [F]`) and unbracketed chords (`D   E`), both banners stack cleanly above `ChordSheetContentEditor` without overlap or horizontal overflow down to `320px`.
- **EC-16 (Song change in Edit `key={sheet.id}` & `useUnsavedChanges` coexistence across all submit stages):**
  - Navigating to another `:chordSheetId/edit` remounts `ChordSheetForm` cleanly, resetting dismissal and staged prompts (zero `useEffect`). If browser Back triggers `UnsavedChangesDialog` while any stage of the submit chain (`UnbracketedChordsDialog`, `ApplyTranspositionDialog`, or `KeyDetectionDialog`) is open, the active submit dialog yields (`!unsaved.isBlocked`) so two `AlertDialog`s never stack simultaneously.

## 9. Test Plan

- **Unit Tests (`app/tests/features/chord-sheets/detectUnbracketedChords.test.ts`):**
  - Full coverage of `detectUnbracketedChords`, `wrapUnbracketedChords`, and `isUnbracketedDetectionDismissed` across `EC-1`..`EC-11` (including bare `:` rejection, `C/Am` rejection, `Am(x2)` & `()` / `(   )` & `(Am` / `G)` / `(x2` / `x2)` / `Bm7(b5` rejection, `( Am  G )`, `(( Am ))`, `((G))`, `([Am]  G)`, `(N.C.)`, & `(Am  N.C.)` acceptance, `A (x2)` acceptance, `A\n---` / `A\n1.` / `A\n[Am] [G] (x2)` rejection, `A\nE\nLetra` two-pass resolution, standalone `\r`, `\u200B`/`\u00A0`, Unicode `F♯m`/`F#m` deduplication, orphan `]`, exact `50,000` allowed vs `50,001` rejected boundary, idempotency, and `50,000`-char performance).
- **Component Tests (`app/tests/features/chord-sheets/components/editor/`):**
  - `UnbracketedChordsBanner.test.tsx`: singular/plural copy, >4-symbol preview truncation (`…`), semantic region role (no noisy `aria-live`), callbacks, `disabled={isSubmitting}`, `jest-axe`.
  - `UnbracketedChordsDialog.test.tsx`: open/closed states, singular/plural line counts (`1 línea` vs `N líneas`), `"Ajustar y guardar"`, `"Guardar sin ajustar"`, `"Cancelar"`, `Escape`, `disabled={isSubmitting}`, `jest-axe`.
- **Form & Page Integration Tests:**
  - `app/tests/features/chord-sheets/components/editor/ChordSheetForm.test.tsx`: live banner in Write & Read modes (hidden when over 50k limit), 1-click adjust updating Used Chords / Key Detection / Read pills + deterministic focus handoff to `<Textarea>` / reader container + safe `+ Insertar` cursor reset after adjust/undo + `wrappedCount === 0` no-op guard, 8s Undo toast reverting strictly `content` (leaving `Tonalidad` & `detectMusicalKey` normal, cleared immediately on save/unmount, guarded against stale edits), smart `"Ignorar"` with focus handoff + `sr-only` status announcement + `<StrictMode>`-safe automatic reset at `0` + preservation across Edit save when `appliedWrap === false`, submit-time dialog in Create vs Edit (content dirty vs metadata-only), atomic submit chaining (`UnbracketedChordsDialog` → `ApplyTranspositionDialog` → `KeyDetectionDialog` → `onSubmit`) verifying **zero form mutation** when cancelling at Stage 2 or Stage 3 and retained updates on `503` retry, `unsaved.isBlocked` coexistence, `320px` dual-banner layout, `jest-axe`.
  - `app/tests/features/chord-sheets/ChordSheetEditPage.test.tsx`: verify legacy `'G  D  Em  C'` sheet shows live banner while metadata-only edit saves without dialog interruption, verify Undo toast is dismissed on save in Edit mode, and verify content edit triggers `UnbracketedChordsDialog`.
- **End-to-End Tests (`app/tests/e2e/chord-sheets.spec.ts`):**
  - Update legacy `AC-1..AC-3` (which creates a sheet with `'      Em        Bm\nMe quieren agitar\n      Am        Em'`) to click **"Guardar sin ajustar"** on `UnbracketedChordsDialog`, preserving exact leading-space verification on Detail.
  - Add dedicated Spec `011` E2E test covering Create/Edit live detection in Write & Read modes, 1-click adjust + Undo, `"Ajustar y guardar"` chaining into `KeyDetectionDialog`, cancelling in `KeyDetectionDialog` leaving content intact, and confirming `"Solo Letra"` (`'Am G C F sin corchetes...'`) triggers zero false positives.

## 10. Out of Scope (v1)

- Automatic silent rewriting of user input while typing/pasting (always opt-in via banner or submit dialog).
- Converting space-aligned chord lines into inline ChordPro lyrics (`[Am]Me quiere[G]n agitar`).
- Detecting or converting Latin/solfege chord names (`Do`, `Re`, `Mi`, `Fa`, `Sol`, `La`, `Si`) or lowercase chords (`am`, `g`).
- Splitting unspaced non-bass slash pairs (`C/Am`, `G/Em`) or unspaced repeats (`Am(x2)`).
- ASCII guitar tablature recognition or special-case parsing (chord sheets are dedicated chord sheets; tablatures belong to a separate future Melodium composition type).
- Transposing unbracketed chords directly: transposition (`transposeChordSheetContent` and `GuitarToPianoCapoDialog` in Spec `008`) strictly transforms `[Chord]` tokens and treats any unbracketed text as plain song text.
- Auto-intercepting `GuitarToPianoCapoDialog` (Spec `008`) or Read-toolbar `"Aplicar transposición"` when unbracketed chords exist (banner is already directly visible in both Write and Read modes).
- Per-chord or per-line cherry-pick checkboxes inside a preview modal (1-click adjust + 8s `"Deshacer"` keeps the flow fast and lightweight).
- Persisting `"Ignorar"` dismissal state across sessions in `localStorage` or Firestore.
- Modifying `parseChordSheetDocument` rendering rules for `|`, `-`, or `(x2)` in `ChordSheetReader` / `PlaybackCanvas` (existing Specs `003`, `006`, `010` remain unchanged).
- **Known trade-off of reusing `isValidChordToken`:** Short uppercase abbreviations that legally satisfy `CHORD_TOKEN_REGEX` (such as `AM`, `FM`, `F1`) are treated as valid compound chords **only** if they appear alone on a chord-only line without lyric words; lines containing prose words (e.g., `"En la radio FM"`) are always rejected.
