# Spec — Chord Sheet Studio Editor (Create & Edit)

**Module:** [`chord-sheets`](../../module.md)
**Feature:** `editor`
**Status:** Implemented
**Legacy Origin:** `003-chord-sheets-mvp` (`FR-8`, `FR-11`, `FR-13`, `FR-18`..`FR-22`, `FR-24`), `007-configuration` (`FR-5`, `FR-6`, `FR-8`), `008-piano-instrument` (`FR-1`, `FR-4`..`FR-7`), `009-chord-library` (`FR-8`), `011-unbracketed-chords-detection` (staged submit chain)

---

## 1. Overview & Goal

Deliver Melodium's full-width, full-height **3-panel collapsible studio workspace** for creating (`/chord-sheets/new`) and editing (`/chord-sheets/:chordSheetId/edit`) Guitarra and Piano chord sheets:

1. **Edge-to-edge 3-panel collapsible studio (`handle: { layoutMode: 'studio' }`):** Fixed top studio bar (`ChordSheetEditorHeader`), collapsible animated **left** tabbed chord panel (`En esta hoja` | `Biblioteca`, supporting click-to-insert `[<Chord>]` and click-to-listen Web Audio), expanding **center** decoupled `ChordSheetContentEditor` (`Escritura` | `Lectura`), and collapsible animated **right** metadata inspector (`Nombre`, `Instrumento original`, `Tonalidad`, `Tempo (BPM)`, `Capotraste`), backed by tri-state panel defaults in `usePreferencesStore` and mirrored on mobile/tablet (`< lg`) via left and right animated `Sheet` drawers.
2. **Multi-instrument authoring & Guitar-with-capo → Piano conversion:** Supports Guitarra and Piano under `"Instrumento original"`, hides `Capotraste` and enforces `capo === 0` for Piano, and guides musicians switching from Guitarra (with `1 <= capo <= 11` and ≥ 1 chord) to Piano via `GuitarToPianoCapoDialog` with a live dynamic chord example.
3. **Write & Read views (`Escritura` | `Lectura`), quick section tools & transposition:** Quick-action section buttons (`Intro`, `Verso`, `Pre-Coro`, `Coro`, `Puente`, `Solo`, `Outro`) in Write mode; hybrid monospace ChordPro `ChordSheetReader`, shared `A− / % / A+` font scaling, viewing-instrument switcher (`Guitarra` | `Piano`) with automatic capo-to-piano adaptation, visual & applied semitone transposition (`-11..+11`, `ApplyTranspositionDialog`), and hover/modal chord previews with Web Audio in Read mode.
4. **Safe form validation, unsaved-changes guard & atomic submit dialog chain:** Strict React Hook Form + Zod validation preserving leading spaces in `content`, Edit `!isDirty` disabled submit, `useUnsavedChanges` navigation blocker (`UnsavedChangesDialog` + `beforeunload`), and atomic 3-stage submit orchestration integrating [`unbracketed-chords-detection`](../unbracketed-chords-detection/spec.md) (Stage 1), `ApplyTranspositionDialog` (Stage 2), and [`key-detection`](../key-detection/spec.md) (Stage 3).

## 2. User Stories

- As a guitarist or pianist, I can create or edit a chord sheet in a distraction-free 3-panel studio where I can collapse either side panel to widen my sheet, pick my original instrument, and inspect live chord diagrams or search the 132-chord library to insert `[Chord]` tokens at my cursor.
- As a guitarist switching an existing song with a capo to Piano, Melodium asks whether to transpose chords (and musical key) to real sounding pitch or keep original written chords before clearing the capo.
- As a musician composing a song, I can insert standard section tags in one click, flip between `Escritura` and `Lectura` without dirtying my form, preview chords in Guitarra or Piano, test visual transpositions (`-11..+11`), and explicitly apply transposition when satisfied.
- As a musician editing a song, I am protected from accidentally losing unsaved changes when navigating away, and can save cleanly without false blocker warnings.

## 3. Functional Requirements

- **FR-1 (Edge-to-edge 3-panel collapsible studio & mobile `< lg` dual `Sheet` drawers):**
  - Both `/chord-sheets/new` and `/chord-sheets/:chordSheetId/edit` declare `handle: { layoutMode: 'studio' }` (`w-full`, `lg:h-dvh`, no global footer, auto-collapsed `PortalSidebar` mini-rail).
  - **Fixed studio bar (`ChordSheetEditorHeader`):** Left cluster shows `"Volver a hojas de acordes"` (preserving `fromSearch` on Edit) and live `<h1>` title (`<Nombre>` when non-blank, falling back to `"Nueva hoja de acordes"` in Create or `"Editar"` in Edit when cleared); right cluster groups `Acordes` (showing numeric count badge when `usedChordsCount > 0`) immediately beside `Información` (`aria-expanded`, `aria-controls`, error indicator when invalid while closed) next to `"Cancelar"` and primary submit (`"Guardar hoja de acordes"` / `"Guardar cambios"`), plus compact metadata HUD pills (dynamic `InstrumentIcon`, bounded `20–300` BPM badge, omitting `Capotraste` for Piano) whenever the right panel is closed.
  - **Left collapsible panel (`<aside id="editor-chords-panel">`):** Fixed width `w-80 xl:w-[21rem]`, smooth `300ms cubic-bezier(0.32, 0.72, 0, 1)` animation (`motion-reduce:transition-none`), `inert` + `aria-hidden="true"` when collapsed, independent `.studio-scroll`, single-row WAI-ARIA `tablist` (`"En esta hoja"` with count badge | `"Biblioteca"`). Defaults to `"Biblioteca"` on Create (or 0-chord sheets) and `"En esta hoja"` on Edit when `usedChords.length > 0`.
  - **Center canvas (`flex-1 min-w-0`):** Expands across 100% of freed width when side panels collapse; hosts [`UnbracketedChordsBanner`](../unbracketed-chords-detection/spec.md), relocated [`KeyDetectionBanner`](../key-detection/spec.md) when right panel is closed, and `<ChordSheetContentEditor />`.
  - **Right collapsible panel (`<aside id="editor-metadata-panel">`):** Fixed width `w-[18.5rem] xl:w-80`, symmetric collapse animation, `.studio-scroll`, single-mounted RHF `<Controller>` metadata fields (`Nombre`, `Instrumento original`, `Tonalidad` + inline `KeyDetectionBanner` when open, `Tempo (BPM)`, conditional `Capotraste`).
  - **Tri-state persistence (`usePreferencesStore`):** Independently reads/writes `editorLeftPanelMode` and `editorRightPanelMode` (`'auto' | 'open' | 'closed'`). Under `'auto'`, `xl+` opens both while `lg` adapts per mode (`create`: right open/left closed; `edit`: left open/right closed).
  - **Mobile/tablet (`< lg`):** Center canvas leads immediately; studio bar triggers animated `Sheet side="left"` (chords, stays open on insert and restores caret on close) and `Sheet side="right"` (metadata). Submitting with a metadata validation error while the right panel/drawer is closed auto-opens it and focuses the first invalid field (zero `useEffect`).
- **FR-2 (Form fields, Zod validation, Create & Edit flows):**
  - Shared `<ChordSheetForm mode="create" | "edit" />` (`react-hook-form` + `zodResolver`; keyed on `chordSheet.id` on Edit for zero-`useEffect` hydration):
    1. **Nombre** *(required)*: trimmed `1–120` chars, single-line without `\n`, `\r`, or `\t` (`"El nombre es obligatorio."` / `"El nombre no puede superar los 120 caracteres."` / `"El nombre debe ser de una sola línea sin tabulaciones."`), duplicates allowed.
    2. **Instrumento original**: interactive `<Select>` with `"Guitarra"` (`'guitar'`) and `"Piano"` (`'piano'`) + dynamic `InstrumentIcon`.
    3. **Tonalidad** *(optional)*: `<Select>` using sentinel `'none'` (`"Sin tonalidad"`) + grouped 24 canonical sharp keys (`Mayores` / `Menores`).
    4. **Tempo (BPM)** *(optional)*: `<Input type="text" inputMode="numeric" />`, integer `20–300` or blank → `null` (`"Ingresa un tempo entero entre 20 y 300 BPM."`).
    5. **Capotraste** *(Guitarra only — hidden & coerced to `'0'` when `instrument === 'piano'`)*: `<Select>` `"Sin capo"` (`'0'`) and `"Traste 1"`..`"Traste 12"`.
    6. **Contenido** *(required)*: monospace `<Textarea />` (`spellCheck={false}`, normalizes `\r\n?` → `\n` for both `\r\n` and standalone `\r` before `1–50,000` check without stripping leading spaces, standard `Tab` focus movement per WCAG 2.1.2, live char counter at `>= 40,000`, `"El contenido es obligatorio."` / `"El contenido no puede superar los 50,000 caracteres."`).
  - **Create:** Disables submit with `<Spinner />` + `"Guardando…"` while pending; on success bypasses unsaved guard synchronously via ref, invalidates list cache, navigates to `/chord-sheets/:newId`, and fires toast `"Hoja de acordes creada."`.
  - **Edit:** Handles loading skeleton, neutral `ChordSheetNotFound` (`403`/`404`, passing `backTo` with preserved `fromSearch`), and retryable transient error `Alert`; disables `"Guardar cambios"` while `!isDirty || isPending`; on success resets dirty state with normalized trimmed values, invalidates list & detail caches, stays in Edit studio, and fires `"Cambios guardados."`; on concurrent-delete `403`/`404` shows `"Esta hoja de acordes ya no existe."` and preserves user input.
- **FR-3 (Left chord panel: `"En esta hoja"`, `"Biblioteca"`, click-to-insert & Web Audio):**
  - Powered by shared `@/shared/utils/chordCatalog`, `useChordAudio`, and `ChordDiagramCard` (`grid-cols-2` for Guitarra, `grid-cols-1` for Piano).
  - `"En esta hoja"` extracts unique bracketed chords from `useDeferredValue(watchedContent)` in order of first appearance, preserving written spelling (`Bb`), syncing voicings `< 1/N >` without dirtying the form, reflecting Guitarra `capo` (`Capo N`, `"Tr. N"`, `"Suena como ..."`) or Piano inversions/slash chords, and falling back to `"Diagrama no disponible"` for exotic chords.
  - `"Biblioteca"` supports local search, chromatic root pills, quality select, and `24`-card batching (`"Mostrar más"`, resetting to `24` while keeping filters on instrument switch).
  - Clicking **`Insertar`** inserts `[<Symbol>]` at active cursor/selection (or appends at end if untouched via `hasTouchedContentCursorRef`), marks `shouldDirty: true`, enforces `50,000`-char limit with toast `"No hay espacio disponible: el límite es de 50,000 caracteres."`, restores desktop caret via `requestAnimationFrame`, and keeps mobile `Sheet` open with subtle confirmation `"Acorde <X> insertado."`. Disabled in `Lectura` mode and while submitting; inside `"En esta hoja"`, also disabled in `Escritura` mode while unapplied visual transposition (`effectiveTransposeSemitones !== 0`) is active with hint `"Restablece o aplica la transposición para insertar desde esta lista."` (preventing double-transposed chord insertion, while `"Biblioteca"` remains enabled in `Escritura`).
  - **Click-to-listen Web Audio:** Enabled on available chord cards (`definition !== null`) in `UsedChordsPanel`, `ChordLibraryPanel`, and `ChordDiagramModal` (respecting Guitarra `capo` sounding pitch, never blocked by `Insertar`'s `disabled` in `Lectura` mode), stopping cleanly on instrument/capo/transpose change, modal close, or unmount (React 19 ref-callback cleanup, zero `useEffect`).
- **FR-4 (Guitar-with-capo → Piano conversion flow — `GuitarToPianoCapoDialog`):**
  - Intercepted event-driven in `handleInstrumentChange` (zero `useEffect`):
    - `piano → guitar`, or `guitar → piano` when `capo === 0`, `capo === 12`, or `0` bracketed chords: switches immediately (`capo = '0'` for piano), marks dirty, resets `transposeSemitones = 0` and `readViewInstrumentOverride = null`.
    - `guitar → piano` when `1 <= capo <= 11` and `≥ 1` bracketed chord: opens accessible `AlertDialog` (`"¿Transponer los acordes al cambiar a piano?"`) showing a live example from the first chord (`[Am] → [Em]`) and optional `Tonalidad` shift note:
      - `"Transponer acordes"` → transposes chords by `+capo` (guarding 50k limit), updates `Tonalidad` if set, sets `instrument = 'piano'` & `capo = '0'`, resets visual offset, fires Spanish confirmation toast.
      - `"Mantener acordes originales"` → sets `instrument = 'piano'` & `capo = '0'` keeping chords/key untouched, fires Spanish confirmation toast.
      - `"Cancelar"` / `Escape` → leaves form completely untouched.
- **FR-5 (Decoupled Write/Read editor, quick sections, visual/applied transposition & chord overlays):**
  - `ChordSheetContentEditor` (decoupled from chord catalogs) defaults to `Escritura`, exposing 7 quick-action section buttons (`Intro`, `Verso`, `Pre-Coro`, `Coro`, `Puente`, `Solo`, `Outro`) in a horizontally scrollable row inserting `[<Section>]` with clean stanza breaks and 50k limit protection.
  - Switching `Escritura ↔ Lectura` preserves `content` via RHF `<Controller>` without dirtying the form; submitting with blank `content` while in `Lectura` (or while a mobile `Sheet` drawer is open) stops chord audio, resets `readViewInstrumentOverride`, switches to `Escritura`, closes the mobile drawer, and focuses `<Textarea>` cleanly via `onCloseAutoFocus`.
  - `Lectura` toolbar provides:
    - `ReadingInstrumentSwitcher` (`Guitarra` | `Piano`, disabled on 0 chords, tracked via `readViewInstrumentOverride` reset on returning to `Escritura`, adapting Guitar+capo sheets to real sounding pitch in Piano via `computeReadingInstrumentState`).
    - Visual semitone transposition (`-11..+11`, `"Restablecer"`, `"Aplicar transposición"`, disabled on 0 chords). Preview never dirties form, syncs left `"En esta hoja"` panel (using unbounded in-memory transposition so near-50k sheets keep diagrams synchronized, badge `"Vista transpuesta (+N st)"`), hides `KeyDetectionBanner`, and persists across `Lectura ↔ Escritura`. Confirming `"Aplicar transposición"` (`ApplyTranspositionDialog`, gated by `!unsaved.isBlocked`) rewrites `[Chord]` tokens (bounded strictly to `transposeSemitones`, 50k guarded), updates `Tonalidad`, resets offset to `0`, resets selection cursor / dismisses any active unbracketed Undo toast, and marks dirty.
    - Shared persisted `ReaderFontScaleControls` (`A− / % / A+`, `sm`–`xl` via `usePreferencesStore`, never dirtying form).
  - Parent-owned hover preview (`ChordPreviewHoverCard`, mouse-only, viewport-clamped, `248px` Piano / `192px` Guitar, `Escape`/scroll dismiss, hover-only with no audio) and click/keyboard modal (`ChordDiagramModal`, `max-w-[300px]` Piano / `max-w-[240px]` Guitar, synced `< 1/N >` voicing & Web Audio).
- **FR-6 (Unsaved-changes guard — `useUnsavedChanges` & `UnsavedChangesDialog`):**
  - Active strictly when `isAuthenticated && isDirty && !isSubmitting` (disables cleanly on external session expiry so `RequireAuth` redirects without blocking).
  - Combines React Router v7 `useBlocker` (with synchronous `allowNavigationRef` bypass on successful Create) and `useBeforeUnload` (zero raw `useEffect`).
  - Blocks back/cancel/sidebar clicks with `"Tienes cambios sin guardar"` (`"Seguir editando"` / `"Salir sin guardar"`).
- **FR-7 (Atomic 3-stage submit confirmation chain):**
  - On Zod-valid submit, stages changes in memory across up to 3 dialogs (all gated by `!unsaved.isBlocked` so `UnsavedChangesDialog` never stacks):
    1. [`UnbracketedChordsDialog`](../unbracketed-chords-detection/spec.md) (Create or Edit with dirty `content`).
    2. `ApplyTranspositionDialog` (`mode="submit"`, gated on synchronous pre-wrap `activeSubmitTransposeSemitones !== 0`): `"Aplicar y guardar"` / `"Guardar tono original"` / `"Cancelar"`.
    3. [`KeyDetectionDialog`](../key-detection/spec.md).
  - Commits atomically only at terminal save; cancelling at any stage leaves `content`, `key`, and `transposeSemitones` unmutated.

## 4. Non-Functional Requirements

- **Performance (`Constitution §6`):** `LCP < 2.5s`, `INP < 200ms` on 50k-char sheets via `useDeferredValue`, 24-card library batching, single-mounted overlays, and `.studio-scroll` panes, `CLS < 0.1`; lazy route chunks; initial JS `< 200 kB` gzipped.
- **Accessibility (WCAG 2.2 AA):** Visible labels, `aria-invalid`/`aria-describedby`, event-driven `setFocus` on first error, `Tab` no keyboard trap (`2.1.2`), `16px` mobile inputs (`mobile-native`), WAI-ARIA `tablist` arrow keys, `AlertDialog`/`Dialog`/`Sheet` focus traps & `Escape`, `prefers-reduced-motion`, zero `jest-axe` violations.
- **Engineering & Security:** Zero `useEffect`, zero cross-feature imports, `5/5` audited `firestore.rules`, Spanish UI copy, coverage `≥ 90%`.

## 5. UI/UX & Canonical Spanish Copy

- **Headings & nav:** `"Nueva hoja de acordes"`, `"Editar"`, `"Volver a hojas de acordes"`, `"Cancelar"`, `"Guardar hoja de acordes"`, `"Guardar cambios"`, `"Guardando…"`
- **Toggles & tabs:** `"Acordes"`, `"Información"`, `"En esta hoja"`, `"Biblioteca"`, `"Escritura"`, `"Lectura"`
- **Metadata labels:** `"Nombre"`, `"Instrumento original"`, `"Tonalidad"`, `"Sin tonalidad"`, `"Tempo (BPM)"`, `"Capotraste"`, `"Sin capo"`, `"Traste 1"`..`"Traste 12"`
- **Validation messages:** `"El nombre es obligatorio."`, `"El nombre no puede superar los 120 caracteres."`, `"El nombre debe ser de una sola línea sin tabulaciones."`, `"Ingresa un tempo entero entre 20 y 300 BPM."`, `"Selecciona un traste válido (0 a 12)."`, `"El contenido es obligatorio."`, `"El contenido no puede superar los 50,000 caracteres."`
- **Toasts:** `"Hoja de acordes creada."`, `"Cambios guardados."`, `"No se pudo guardar la hoja de acordes. Intenta de nuevo."`, `"Esta hoja de acordes ya no existe."`, `"No hay espacio disponible: el límite es de 50,000 caracteres."`, `"Acorde <X> insertado."`, `"Transposición aplicada (<offset> st). Guarda los cambios para conservarla."`, `"Instrumento cambiado a Piano y acordes transpuestos (+<capo> st)."`, `"Instrumento cambiado a Piano manteniendo los acordes originales."`
- **Insert hints:** `"Cambia a Escritura para insertar acordes en el contenido."`, `"Restablece o aplica la transposición para insertar desde esta lista."`
- **Dialogs:** `"Tienes cambios sin guardar"` (`"Seguir editando"` / `"Salir sin guardar"`), `"¿Transponer los acordes al cambiar a piano?"` (`"Transponer acordes"` / `"Mantener acordes originales"` / `"Cancelar"`), `"Aplicar y guardar"` / `"Guardar tono original"` / `"Cancelar"`

## 6. Acceptance Criteria

- **AC-1:** Desktop (`xl+`) renders the edge-to-edge 3-panel collapsible studio with animated side panels (`inert` + `aria-hidden`), paired `Acordes`/`Información` toggles, tri-state `usePreferencesStore` persistence, and `< lg` left/right animated `Sheet` drawers.
- **AC-2:** Creating and editing chord sheets validate all Zod rules, preserve leading spaces in `content`, support both Guitarra (with `capo 0–12`) and Piano (hiding `Capotraste` and saving `capo: 0`), disable Edit submit when `!isDirty`, and write valid documents matching `5/5` `firestore.rules`.
- **AC-3:** Submitting with invalid metadata while the right panel/drawer is closed auto-opens it and focuses the first invalid field; collapsing/expanding preserves all RHF `<Controller>` values.
- **AC-4:** Left chord panel updates `"En esta hoja"` live, supports 132-chord Guitar/Piano `"Biblioteca"` filtering & 24-card batching, inserts `[Chord]` at cursor/selection (keeping mobile `Sheet` open), reflects Guitarra capo dynamically, and plays Web Audio cleanly (including in `Lectura` mode).
- **AC-5:** Switching Guitarra (`1 <= capo <= 11`, ≥ 1 chord) → Piano opens `GuitarToPianoCapoDialog` with dynamic chord example and executes transpose, keep, or cancel accurately; `capo = 0`/`12` or `0`-chord switches complete directly.
- **AC-6:** Quick section insertion, `Escritura ↔ Lectura` switching without dirtying, `ReadingInstrumentSwitcher` with Piano capo adaptation, `-11..+11` visual/applied transposition + submit confirmation, shared `A−/A+` font scaling, and decoupled hovercard/modal previews work seamlessly.
- **AC-7:** Unsaved-changes guard blocks dirty internal/browser/sidebar navigation, bypasses cleanly on Create save, and releases on external sign-out.

## 7. Edge Cases

- **EC-1:** Leading spaces on line 1 (`"      Am   G\nLetra"`) and `\r\n` line endings preserve indentation verbatim.
- **EC-2:** Inserting a chord or section, or transposing chords near `50,000` characters, aborts cleanly with `toastContentLimitReached` and zero silent truncation.
- **EC-3:** Edit mode before cursor interaction (`selectionStart === 0` trap) appends inserted chords/sections at the end of `content`.
- **EC-4:** Concurrent deletion of a sheet in another tab before Edit save (`403` or `404`) shows `"Esta hoja de acordes ya no existe."` and preserves user input.
- **EC-5:** Submitting blank `content` while in `Lectura` auto-switches to `Escritura` and focuses `<Textarea>`.
- **EC-6:** Switching `Lectura` viewing instrument to Piano on a Guitar Capo-7 sheet hides `KeyDetectionBanner` and resets `readViewInstrumentOverride` to `null` upon returning to `Escritura`; `"Aplicar transposición"` strictly applies `transposeSemitones`, never baking Guitar capo.
- **EC-7:** `0`-chord sheets disable transposition and `ReadingInstrumentSwitcher` cleanly in `Lectura`.
- **EC-8:** Switching Guitarra (`1 <= capo <= 11`) → Piano when `content` contains only unbracketed chords (`0` bracketed `[...]` chords) completes directly without opening `GuitarToPianoCapoDialog` (resetting `capo` to `0`).
- **EC-9:** Triggering browser Back (`POP`) while any of the 3 submit dialogs (`UnbracketedChordsDialog`, `ApplyTranspositionDialog`, `KeyDetectionDialog`) is open triggers `useUnsavedChanges` (`unsaved.isBlocked`) cleanly so `UnsavedChangesDialog` takes precedence without stacking dialogs.
- **EC-10:** Legacy/out-of-range Guitar `capo` loaded in Edit mode coerces safely to `'0'` via `toChordSheetFormValues`; during submission, `UnbracketedChordsDialog` explicitly disables its actions via `disabled={isSubmitting}` while `ApplyTranspositionDialog` and `KeyDetectionDialog` close synchronously on confirm before the async mutation starts.

## 8. Test Plan

- **Unit & integration (Vitest):** `tests/features/chord-sheets/components/editor/{ChordSheetForm,ChordSheetContentEditor,ChordSheetsSidebar,GuitarToPianoCapoDialog}.test.tsx` and `tests/features/chord-sheets/{chordSheet.schema,chordSheet.service,chordSheetContent,extractUsedChords,chordSheet.queries,chordSheet.mutations,ChordSheetCreatePage,ChordSheetEditPage,useUnsavedChanges,chordSheetsAudio}.test.ts(x)` covering 3-panel collapse/tri-state persistence, mobile dual `Sheet` drawers, Zod validation (including single-line `name`) & leading-space preservation, Guitar→Piano capo dialog, click-to-insert & transposition-safe `"En esta hoja"` insert guard & 50k limit, Write/Read transposition & overlays, Web Audio, unsaved guard, and concurrent-delete `404` (`≥ 90%` coverage).
- **Accessibility (`jest-axe`):** Zero violations across Create/Edit desktop & mobile drawers, `tablist`, `AlertDialog`s, and `320px` reflow.
- **Security rules (`pnpm test:rules`):** `tests/rules/firestore.rules.test.ts` validating all 10 `compositions` fields, immutability (`authorId`, `type`, `createdAt`), and `capo === 0` for Piano (`5/5`).
- **E2E (Playwright):** `tests/e2e/chord-sheets.spec.ts` verifying full Create/Edit round-trips, Piano creation, Guitar→Piano capo conversion, unsaved navigation blocker, and Firestore Emulator persistence.

## 9. Out of Scope

- Automatic key detection algorithm details (owned by [`key-detection`](../key-detection/spec.md)).
- Unbracketed chord detection assistant details (owned by [`unbracketed-chords-detection`](../unbracketed-chords-detection/spec.md)).
- Collaborative multi-user editing or document version history.
