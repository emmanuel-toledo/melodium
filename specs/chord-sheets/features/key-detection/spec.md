# Spec — Automatic Opt-In Musical Key Detection

**Module:** [`chord-sheets`](../../module.md)
**Feature:** `key-detection`
**Status:** Implemented
**Legacy Origin:** `003-chord-sheets-mvp` (`FR-9`, `AC-6`, `EC-11`..`EC-15`), `008-piano-instrument` (`FR-7`, `EC-6`), `011-unbracketed-chords-detection` (`FR-5`)

---

## 1. Overview & Goal

When a musician creates or edits a chord sheet without selecting a musical key (`Tonalidad === 'none'` / `"Sin tonalidad"`), Melodium analyzes the bracketed chord shapes written in `content` purely on the client, suggests the detected key from the 24-key canonical American sharp catalog via a non-intrusive inline banner (`KeyDetectionBanner`), and offers an explicit opt-in confirmation dialog (`KeyDetectionDialog`) on submit—never silently overwriting user intent.

## 2. User Stories

- As a musician who leaves **Tonalidad** unset while drafting a song, I see a helpful inline suggestion (`"Tonalidad detectada: Am"`) that I can apply in one click or dismiss cleanly without dirtying my form.
- As a musician saving a new song (or modified content) without choosing a key, Melodium asks whether I want to assign the detected key before saving, save without a key, or cancel to keep editing.
- As a musician fixing a typo in the title of an existing keyless song, Melodium does not nag me with a key-detection modal on save.

## 3. Functional Requirements

- **FR-1 (Pure client-side musical key analyzer — `detectMusicalKey.ts`):**
  - Evaluates **written bracketed chord shapes** (`[Am]`, `[G]`, `[D/F#]`, `[Bb]`, `[F♯m]`, `[B°]`, `[Bm7(b5)]`, `[Bm7-5]`, `[G(add9)]`, `[G7sus4]`, `[Amadd9]`, `[C6/9]`, `[C7alt]`, `[G7(alt)]`, `[C7+5]`, `[C7+9]`, `[C7+]`, `[AmMaj7]`, `[Cm(M7)]`, `[Cno5]`, `[C(sus4)]`, `[C7(b9,#11)]`) strictly inside square brackets via exported `CHORD_TOKEN_REGEX` (`extractChordTokens` / `isValidChordToken`, case-sensitive root `[A-G]`, zero inner whitespace) anywhere in `content` (chord lines and inline lyrics), **ignoring `capo`** (`[G] [D] [Em] [C]` + Capo 2 detects `G`).
  - Ignores unbracketed text, section markers (`[Verso]`, `[Coro 1]`, `[Intro]`), lowercase tokens (`[am]`), Latin solfege (`[Do]`), non-chord alphanumeric/radio form codes (`[A1]`, `[B2]`, `[A4]`, `[C4]`, `[E0]`, `[G99]`, `[AM]`, `[FM]`), bare hyphenated/alt tokens (`[A-5]`, `[B-9]`, `[F-11]`, `[Aalt]`), nonsensical power-chord combinations (`[Cm5]`, `[Cmaj5]`, `[Cdim5]`, `[Caug5]`, `[Cø5]`, `[C+5]`, `[C5sus4]`, `[C5add9]`, `[Cdim6/9]`), and bracketed phrases with spaces (`[Am G]`, `[Capo 2]`).
  - Normalizes Unicode accidentals (`♯ → #`, `♭ → b`) and enharmonic flats (`Bb → A#`, `Db → C#`, `Eb → D#`, `Gb → F#`, `Ab → G#`, `Cb → B`, `Fb → E`, `E# → F`, `B# → C`) to the canonical 24-key sharp catalog.
  - Scores all 24 candidate keys (`12` major + `12` minor) using diatonic harmony weights (`I`/`i +3`, `V +2.5` + `0.5` dominant 7th, harmonic-minor `V`/`V7`, `IV`/`iv +2`, etc.), out-of-key penalty (`-1.0`), and tonic cadence bonuses (`+3.0` first chord, `+2.5` last chord) to disambiguate relative major vs minor (`Am · G · C · F` → `Am`; `C · G · Am · F` → `C`; `Am · Dm · E7 · Am` → `Am`).
  - Applies a confidence gate: requires `≥ 2` extracted chord occurrences, `≥ 50%` diatonic fit, and top score `> 0`; otherwise returns `null`.
  - Breaks ties deterministically (first-chord tonic match → last-chord tonic match → canonical `MUSICAL_KEYS` order).
- **FR-2 (Live inline suggestion banner — `KeyDetectionBanner`):**
  - Computes live detection on `useDeferredValue(watchedContent)` to protect `INP < 200ms` on 50,000-char sheets (zero `useEffect`).
  - Renders an accessible `aria-live="polite"` callout when `Tonalidad === 'none'`, `detectedKey !== null`, `dismissedKey !== detectedKey`, AND neither visual transposition (`effectiveTransposeSemitones !== 0`) nor Guitar-capo → Piano viewing adaptation (`isCapoAdaptedToPiano`) is active (preventing visual key contradiction).
  - **Adaptive studio placement:** Renders directly beneath `Tonalidad` inside the right metadata panel when open, and relocates cleanly above the center canvas whenever the right panel/drawer is closed (always mounted in a single location).
  - Actions:
    - `"Aplicar <Key>"` — calls `setValue('key', detectedKey, { shouldDirty: true, shouldValidate: true })`, hiding the banner immediately.
    - `"Ignorar"` — stores `dismissedKey = detectedKey` in local state without marking the form dirty; resets automatically (zero `useEffect`) if subsequent edits yield a different detected key.
- **FR-3 (Submit-time opt-in confirmation — `KeyDetectionDialog` Stage 3):**
  - Runs synchronously on exact staged `values.content` as Stage 3 of the editor's atomic submit chain (after [`UnbracketedChordsDialog`](../unbracketed-chords-detection/spec.md) and `ApplyTranspositionDialog`, gated by `!unsaved.isBlocked`).
  - Triggers when `staged.values.key === 'none'`, `detectedKey !== null`, `dismissedKey !== detectedKey`, AND either:
    - `mode === 'create'`, OR
    - `mode === 'edit'` AND (`dirtyFields.content === true` OR `staged.forceContentDirty === true` OR the sheet originally had a non-null `key` cleared to `'none'`).
    *(In Edit mode on a sheet originally saved with `key: null`, metadata-only edits never open `KeyDetectionDialog`.)*
  - Actions: `"Usar <Key> y guardar"`, `"Guardar sin tonalidad"`, and `"Cancelar"` (`Escape`, returning focus to the form with zero staged mutations committed).
- **FR-4 (Non-intrusive guarantee):**
  - Never overrides or prompts when the user explicitly selected a key; stays silent when `detectMusicalKey` returns `null` or when dismissed.

## 4. Non-Functional Requirements

- **Performance (`Constitution §6`):** Zero external music-theory dependencies (keeping initial entry bundle `< 200 kB` gzipped); `useDeferredValue` protects `INP < 200ms` on 50k-char sheets with `CLS < 0.1` (`LCP < 2.5s`); exact synchronous evaluation on submit.
- **Accessibility (WCAG 2.2 AA):** Polite `aria-live` callout, Radix `AlertDialog` focus trap + `Escape` + focus restore, AA contrast across light/dark and all 5 accents, zero `jest-axe` violations.
- **Engineering & Language:** Zero `useEffect`; 100% pure domain analyzer; Spanish UI copy; coverage `≥ 90%`.

## 5. UI/UX & Canonical Spanish Copy

- **Inline banner (`KeyDetectionBanner`):** `"Tonalidad detectada: <Key>"`, `"Aplicar <Key>"`, `"Ignorar"`
- **Submit dialog (`KeyDetectionDialog`):**
  - Title: `"Tonalidad detectada: <Key>"`
  - Description: `"Detectamos que tu hoja de acordes está en <Key>. ¿Deseas asignar esta tonalidad antes de guardar?"`
  - Actions: `"Usar <Key> y guardar"`, `"Guardar sin tonalidad"`, `"Cancelar"`

## 6. Acceptance Criteria

- **AC-1:** Leaving `Tonalidad` unset while authoring bracketed chords surfaces `KeyDetectionBanner` (inside metadata panel when open, above center canvas when closed) with `"Aplicar <Key>"` and `"Ignorar"`.
- **AC-2:** Submitting Create—or Edit with modified `content` or cleared `key`—while unset and not dismissed opens `KeyDetectionDialog`; accepting applies `<Key>` and saves, declining saves `key: null`, and `"Cancelar"` / `Escape` returns to editing with zero mutations.
- **AC-3:** Editing only metadata (`Nombre`, `Tempo`, `Capotraste`) on an existing `key: null` sheet saves directly without opening `KeyDetectionDialog`.
- **AC-4:** Explicitly chosen keys are never overridden; lyric-only text, unbracketed chords, Latin chords, and `< 2` chords produce `null` with zero prompts.
- **AC-5:** Active visual transposition or Guitar-capo → Piano viewing adaptation temporarily hides `KeyDetectionBanner`.

## 7. Edge Cases

- **EC-1:** Relative major vs minor (`[Am] [G] [C] [F]` → `Am` vs `[C] [G] [Am] [F]` → `C`), harmonic-minor dominant (`[Am] [Dm] [E7] [Am]` → `Am`), 2-chord minimal (`[Am] [G]` → `Am`), flat notation (`[Bb] [F] [Gm] [Eb]` → `A#`), and Unicode/parenthesized tokens (`[F♯m]`, `[B°]`, `[Bm7(b5)]`).
- **EC-2:** Capo-independent written shapes: `[G] [D] [Em] [C]` with Capo 2 detects `G`.
- **EC-3:** Clicking `"Ignorar"` on `Am` suppresses both banner and submit dialog without dirtying form; editing chords so detected key becomes `G` automatically reveals the new `G` suggestion (zero `useEffect`).
- **EC-4:** Wrapping unbracketed chords via Stage 1 `"Ajustar y guardar"` feeds the wrapped content seamlessly into Stage 3 `KeyDetectionDialog`; cancelling Stage 3 rolls back Stage 1 cleanly.

## 8. Test Plan

- **Unit & integration (Vitest):** `tests/features/chord-sheets/detectMusicalKey.test.ts` (all 24 keys, relative major/minor disambiguation, harmonic-minor `V7`, confidence gate `< 2` chords / `< 50%` diatonic, enharmonic flats & Unicode, extended/suspended/half-dim/minor-major/multi-tension tokens `G7sus4`/`Amadd9`/`C6/9`/`C7alt`/`G7(alt)`/`Bm7-5`/`C7+5`/`AmMaj7`/`Cno5`/`C7(b9,#11)`, rejecting non-chord codes `A1`/`B2`/`A4`/`C4`/`E0`/`G99`/`AM`/`FM`/`A-5`/`B-9`/`F-11`/`Aalt`/`Cm5`/`C5sus4`/`Cdim6/9`, capo-independence, Latin/lowercase/section rejection) and `tests/features/chord-sheets/components/editor/ChordSheetForm.test.tsx` (adaptive panel placement, `"Aplicar"`/`"Ignorar"` non-dirty dismissal + auto-rearm, hiding under transposition/capo-to-piano, Stage 3 submit chaining & metadata-only Edit suppression; `≥ 90%` coverage).
- **Accessibility (`jest-axe`):** Zero violations on `KeyDetectionBanner` (`aria-live="polite"`) and `KeyDetectionDialog` (`AlertDialog` focus trap & `Escape`).
- **E2E (Playwright):** Covered in `tests/e2e/chord-sheets.spec.ts` (inline suggestion apply/dismiss and Stage 3 submit confirmation).

## 9. Out of Scope

- Sounding-key detection adjusted for Guitar capo.
- Latin/solfege chord recognition (`[Do]`, `[Sol]`).
- Silent automatic key assignment without explicit user opt-in.
