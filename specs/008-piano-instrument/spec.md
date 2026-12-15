# Spec 008 — Piano Instrument Support for Chord Sheets

**Status:** Done
**Version:** 1.2.0
**Amends / Supersedes:**
- `specs/003-chord-sheets-mvp/spec.md` (`FR-3`, `FR-4`, `FR-8`, `FR-18`, `FR-19`, `FR-20`, `FR-21`, `FR-22`, `FR-24`, `§9 Out of Scope`) — expands `InstrumentId` from fixed `'guitar'` to `'guitar' | 'piano'`, updates Firestore Security Rules to enforce `instrument in ['guitar', 'piano']` with `capo == 0` when `instrument == 'piano'`, renames the editor metadata field to **"Instrumento original"** with an interactive selector, hides **Capotraste** for piano sheets, adds a Guitar-with-capo → Piano conversion confirmation dialog (`GuitarToPianoCapoDialog`), plugs a 132-chord + real slash-bass Piano catalog and 2-octave SVG keyboard diagram into the multi-instrument registry, and adds a non-destructive viewing-instrument switcher to Editor `Lectura` mode.
- `specs/005-chord-sheets-list/spec.md` (`FR-1`, `FR-3`, `FR-4`, `FR-6`, `FR-7`, `FR-8`, `AC-3`, `AC-5`, `AC-6`, `EC-1`) — updates the list subtitle to cover guitar and piano, adds a URL-synced `?instrument=` (`'all' | 'guitar' | 'piano'`) filter to `ChordSheetToolbar`, renames the table column to **"Instrumento original"** with dynamic instrument iconography, renders `—` (`sr-only: "No aplica"`) in the `Capotraste` cell for piano sheets on desktop (and omits capo chips on mobile rows), and applies nulls-last ordering to piano sheets when sorting by `capo`.
- `specs/006-chord-sheet-detail/spec.md` (`FR-2`, `FR-3`, `FR-4`, `FR-5`, `FR-6`, `FR-8`, `AC-1`, `AC-2`, `AC-4`, `AC-5`, `EC-3`, `EC-4`) — treats the stored instrument as **"Instrumento original"**, hides `Capotraste` when `sheet.instrument === 'piano'`, adds an in-memory viewing-instrument switcher (`Guitarra` | `Piano`) in `ChordSheetDetailToolbar`, automatically adapts Guitar sheets with `capo > 0` to real sounding pitch when viewed in Piano mode (with a contextual notice and key preview), and composes temporary `-11..+11` semitone transposition cleanly on top of the active viewing instrument.
- `specs/007-configuration/spec.md` (`FR-6`) — explicitly scopes the global `leftHandedChords` preference to Guitar fretboard diagrams only (`PianoChordDiagram` is never mirrored).

## 1. Overview & Goal

Expand Melodium's **Hojas de acordes** (`features/chord-sheets`) beyond guitar to first-class **Piano** support so guitarists and pianists can author, browse, practice, and play from the same centralized repertoire without duplicating songs:

1. **Multi-instrument chord catalog & 2-octave Piano SVG diagrams (`132` canonical chords + real slash chords + `1–5` fingering):**
   - Generate a mathematically verified 132-chord Piano catalog (`12` roots × `11` qualities matching guitar) with playable inversions (`Posición fundamental`, `1ª inversión`, `2ª inversión`, and `3ª inversión` for 4-note chords) and ergonomic Right Hand (`MD`, `1–5`) fingering guaranteed to fit inside a standard 2-octave `C–B` keyboard (`0..23`).
   - Support **real slash-bass chords on piano** (e.g., `G/B`, `D/F#`, `Am/G`, `C/G`) using two-hand fingering: Left Hand (`MI`, finger `5`) on the explicit slash bass key (`0..11`) paired with the complete base chord strictly above in `[bassKey + 1 .. 23]` played by Right Hand (`MD`, fingers `1–5`), instead of falling back to the base chord.
   - Render each piano chord as a clean, dual-theme inline SVG 2-octave keyboard with upright `1–5` finger numerals inside pressed-key markers, non-color-only root (concentric outer halo ring) and slash-bass `MI` (high-contrast rounded square badge) differentiation (WCAG 1.4.1), an ascending note-name strip (`C`, `E`, `G`), the inversion label, and complete per-note hand/finger details in `aria-label`.
2. **"Instrumento original" authoring & Guitar-with-capo → Piano conversion flow:**
   - Enable the **`Instrumento original`** selector (`Guitarra` | `Piano`) in Create and Edit metadata; switching instruments immediately updates diagrams in both **"Biblioteca de acordes"** and **"Acordes en esta hoja"**.
   - Hide **`Capotraste`** whenever `Instrumento original` is `Piano` and enforce `capo === 0` across form state, Zod validation, and Firestore Security Rules.
   - When switching from `Guitarra` (with `capo > 0` and at least one bracketed chord in `content`) to `Piano`, prompt the musician via an accessible `AlertDialog` with a live example taken from their first chord (e.g., `[Am] → [Em]` with capo 7) to either **transpose chords (and `Tonalidad`) by `+capo` semitones**, **keep the original written chords**, or **cancel**.
3. **Live viewing-instrument switching in Detail & Editor Read mode (with automatic capo adaptation):**
   - Allow musicians in both `/chord-sheets/:chordSheetId` (Detail) and the Editor's `Lectura` mode to switch viewing diagrams between `Guitarra` and `Piano` in memory without modifying the saved chord sheet.
   - When viewing a `Guitarra` sheet with `capo > 0` in `Piano`, automatically adapt chords and musical key to the **real sounding pitch** (`+capo` semitones, e.g., `[Am]` with capo 7 → `[Em]`) with a clear `"Adaptado al tono real (capo N)"` notice, while keeping the `-11..+11` semitone transposition stepper working seamlessly from that real pitch.
4. **List filtering & presentation (`/chord-sheets`):**
   - Add an `Instrumento original` filter (`Todos los instrumentos` | `Guitarra` | `Piano`) synced in the URL (`?instrument=`), display dynamic Guitar/Piano icons, and render `—` in the `Capotraste` column for piano sheets with nulls-last sorting.

## 2. User Stories

- As a pianist, I can create and edit a chord sheet with **Instrumento original: Piano**, browse piano keyboard diagrams (including inversions, `1–5` fingerings, and note names) in **Biblioteca de acordes**, and see my sheet's live piano chords in **Acordes en esta hoja** without being shown irrelevant guitar capo controls.
- As a guitarist converting an existing song with a capo (e.g., `[Am]` with Capo 7) to Piano in the editor, Melodium asks whether I want to transpose the written chords (and musical key) to their real sounding pitch (`[Em]`) or keep `[Am]` as written before clearing the capo.
- As a pianist rehearsing from a bandmate's Guitar chord sheet in Detail (or Editor Read mode), I can switch the viewing instrument to **Piano**, immediately see all chords adapted to real sounding pitch if a guitar capo was set, hover or tap any chord to inspect its 2-octave keyboard diagram and inversions, and transpose up/down by semitones as needed without altering the saved song.
- As a guitarist reading a Piano chord sheet in Detail (or Editor Read mode), I can switch the viewing instrument to **Guitarra** to view guitar fretboard diagrams (respecting my left-handed preference) and transpose by semitones on the fly.
- As a musician with a mixed library of guitar and piano songs, I can filter `/chord-sheets` by **Instrumento original** (`Guitarra` or `Piano`), share or reload the filtered URL, and sort by any column cleanly.

## 3. Functional Requirements

- **FR-1 (Multi-instrument data contract, Zod validation & Firestore Security Rules):**
  - Extend `InstrumentId` in `chordSheet.type.ts` to `'guitar' | 'piano'` (canonical persisted values; displayed in Spanish UI as `"Guitarra"` and `"Piano"`).
  - Keep `DEFAULT_INSTRUMENT = 'guitar'` for new chord sheets and safe fallback hydration.
  - Update `chordSheetFormSchema` (`chordSheet.schema.ts`):
    - Accept `instrument: z.enum(['guitar', 'piano'])`.
    - Enforce cross-field invariant (`superRefine`): when `instrument === 'piano'`, `capo` MUST be `'0'`.
    - In `toChordSheetInput`, coerce `capo` to `0` whenever `values.instrument === 'piano'`.
    - In `toChordSheetFormValues`, validate `sheet.instrument` against `['guitar', 'piano']` (falling back to `'guitar'`) and coerce `capo` to `'0'` when `sheet.instrument === 'piano'`.
  - Defensive service hydration in `chordSheet.service.ts` (`mapSnapshotToChordSheet`): sanitize `data.instrument` against `['guitar', 'piano']` (falling back to `DEFAULT_INSTRUMENT = 'guitar'` on unknown/corrupted values so `CHORD_CATALOG_BY_INSTRUMENT[instrument]` never throws) and coerce `capo` to `0` whenever `instrument === 'piano'`.
  - Update `firestore.rules` for `match /compositions/{compositionId}` (shared `isValidChordSheet(data)` enforced identically on both `create` and `update`):
    - `isValidInstrument(data.instrument)`: `data.instrument is string && data.instrument in ['guitar', 'piano']`.
    - `isValidCapoForInstrument(data.instrument, data.capo)`: `data.capo is int && ((data.instrument == 'guitar' && data.capo >= 0 && data.capo <= 12) || (data.instrument == 'piano' && data.capo == 0))`.
    - Retain all existing ownership, immutability (`authorId`, `type`, `createdAt`), timestamp, exact 10-field `hasAll`/`hasOnly`, and string/numeric bounds checks (must score `5/5` under `firebase-security-rules-auditor`).

- **FR-2 (Piano chord catalog — 132 canonical chords, inversions & real slash-bass chords):**
  *(Amended by Spec `009-chord-library` `FR-2`: the instrument registry, chord theory/catalog utilities, and inline SVG chord diagram components are promoted to `app/src/shared/` so both `features/chord-sheets` and `features/chord-library` consume a single source of truth with zero cross-feature imports.)*
  - Introduce a discriminated `ChordDefinition` union (`GuitarChordDefinition` with `instrument: 'guitar'` | `PianoChordDefinition` with `instrument: 'piano'`) and decouple shared music-theory primitives (`chordTheory.ts`) from instrument catalogs (`guitarChords.ts`, `pianoChords.ts`) behind a unified multi-instrument facade (`chordCatalog.ts`) with zero circular imports.
  - Register `piano: PIANO_CHORD_CATALOG` in `CHORD_CATALOG_BY_INSTRUMENT` covering all **132 canonical chords** (`12` roots `C`–`B` × `11` qualities: `major`, `minor`, `7`, `maj7`, `m7`, `sus2`, `sus4`, `dim`, `aug`, `add9`, `5`).
  - Represent every `PianoChordVoicing` on a standard **2-octave `C–B` keyboard** (`0 = C` through `23 = B` of the second octave):
    - `keys: readonly number[]` — strictly ascending unique integers in `0..23`.
    - `fingers: readonly PianoFinger[]` — suggested piano fingers (`1 | 2 | 3 | 4 | 5`, where `1` = thumb, `5` = pinky) aligned 1:1 by index with `keys`.
    - `hands: readonly PianoHand[]` — hand assignment (`'left' | 'right'`) aligned 1:1 by index with `keys` (`'right'` for all notes in standard chords; `'left'` at index `0` and `'right'` for indices `1..` in slash chords).
    - `rootKey: number` — exact key index in `keys` corresponding to the harmonic root tone.
    - `bassKey?: number` — lowest key index (`keys[0]`) when representing an explicit slash bass note.
    - `notes: readonly string[]` — canonical sharp-notation (`#`) ascending note names corresponding 1:1 with `keys` (e.g., `['C', 'E', 'G']`, `['A#', 'D', 'F']`, `['B', 'D', 'G', 'B']`), matching Melodium's canonical `#` catalog even when the card title preserves a flat spelling like `Bb`.
    - `label: string` — concise Spanish voicing label (`"Posición fundamental"`, `"1ª inversión"`, `"2ª inversión"`, `"3ª inversión"`, `"Bajo en <Nota>"` for single-voicing slash chords, or `"Bajo en <Nota> (Pos. 1)"` / `"Bajo en <Nota> (Pos. 2)"` when two slash voicings fit in `0..23`).
  - **Deterministic ergonomic Right Hand (`MD`) fingering rules (`1–5`)** derived from adjacent semitone intervals (`gap_i = rhKeys[i + 1] - rhKeys[i]`):
    - **2-note chords (`'5'` power chords):** `[1, 5]` when `gap1 >= 6` (perfect 5th, root position); `[1, 4]` when `gap1 <= 5` (perfect 4th, 1st inversion).
    - **3-note chords (triads `major`, `minor`, `sus2`, `sus4`, `dim`, `aug` and all 3 inversions):**
      - `[1, 2, 5]` when `gap2 >= 5 && gap1 <= 4` (covers 1st inversion of **both** major `E–G–C` (`3, 5`) and minor `C–E–A` (`4, 5`) triads, `sus2` root `C–D–G` (`2, 5`), `sus4` 1st inversion `F–G–C` (`2, 5`), and `dim` 1st inversion `D#–F#–C` (`3, 6`)).
      - `[1, 4, 5]` when `gap1 >= 5 && gap2 <= 2` (covers `sus4` root `C–F–G` (`5, 2`) and `sus2` 2nd inversion `G–C–D` (`5, 2`)).
      - `[1, 3, 5]` otherwise (covers root position major/minor/dim/aug, 2nd inversion major/minor/dim, `sus2` 1st inversion `5, 5`, and `sus4` 2nd inversion `5, 5`).
    - **4-note chords (`7`, `maj7`, `m7`, `add9` and all 4 inversions):**
      - `[1, 3, 4, 5]` when `gap1 >= 5 && gap2 <= 2 && gap3 <= 2` (e.g., `Cadd9` 3rd inversion `G–C–D–E`).
      - `[1, 2, 4, 5]` when `gap3 <= 2` (e.g., 1st inversion of `7`/`maj7`/`m7`, 2nd inversion of `add9`).
      - `[1, 2, 3, 5]` otherwise (e.g., root positions, 2nd inversion of `7`/`maj7`/`m7`, 1st inversion of `add9`, 3rd inversion of `7`/`maj7`/`m7`).
  - Generate playable inversions for every canonical chord:
    - Power `'5'` (2 tones): `Posición fundamental`, `1ª inversión` (2 voicings).
    - Triads (`major`, `minor`, `sus2`, `sus4`, `dim`, `aug`, 3 tones): `Posición fundamental`, `1ª inversión`, `2ª inversión` (3 voicings).
    - 4-note chords (`7`, `maj7`, `m7`, `add9` in close `[0, 2, 4, 7]` voicing): `Posición fundamental`, `1ª inversión`, `2ª inversión`, `3ª inversión` (4 voicings).
    - Normalize each inversion downward by `12` whenever `min(keys) >= 12`, mathematically guaranteeing `0 <= min <= 11` and `max <= 22` (canonical chords) / `max <= 23` (two-hand slash chords) across the entire 2-octave `0..23` keyboard.
  - **Real two-hand slash-bass resolution for piano (`resolveChordDiagram(symbol, 'piano')`):**
    - Normalizes flats, Unicode accidentals (`♯`/`♭`), and quality aliases identically to guitar (`Bb/D` → `A#/D`, `Dsus/A` → `Dsus4/A`).
    - When a slash bass note (`/<Bass>`) is present and differs from the chord root, dynamically constructs a `PianoChordDefinition` (`isBaseFallback: false`, canonical symbol `<Root><Quality>/<Bass>`) using two-hand fingering:
      - Places `bassKey = bassSemitone` (`0..11`) as `keys[0]` with `hands[0] = 'left'` and `fingers[0] = 5` (Left Hand `MI` pinky).
      - Places the **complete base chord** (all `2`, `3`, or `4` chord pitch classes—intentionally duplicating the bass pitch class one octave higher at `bassKey + 12` when it is also a chord tone, so `MD` plays the complete chord shape) strictly above `bassKey` in `[bassKey + 1 .. bassKey + 12] <= 23`, assigned `hands[1..] = 'right'` and ergonomic Right Hand (`MD`) fingers computed by the rules above (e.g., `G/B` → `keys: [11, 14, 19, 23]`, `notes: ['B', 'D', 'G', 'B']`, `fingers: [5, 1, 3, 5]`, `hands: ['left', 'right', 'right', 'right']`; `Am/G` → `keys: [7, 9, 12, 16]`, `notes: ['G', 'A', 'C', 'E']`, `fingers: [5, 1, 3, 5]`, `hands: ['left', 'right', 'right', 'right']`).
      - If a distinct alternate upper `MD` inversion above `bassKey` also fits strictly inside `[bassKey + 1 .. 23]`, exposes both voicings with distinct labels `"Bajo en <Nota> (Pos. 1)"` and `"Bajo en <Nota> (Pos. 2)"`; otherwise labels the single voicing `"Bajo en <Nota>"`.
    - When the slash bass equals the chord root (e.g., `G/G`), resolves directly to the base single-hand `MD` chord definition (`isBaseFallback: false`, no `bassKey`).
    - Guitar slash-chord resolution (`resolveChordDiagram(symbol, 'guitar')`) remains unchanged (`isBaseFallback: true`, `"Digitación base"`).
    - Unsupported exotic extensions (e.g., `C13b9`) return `{ definition: null, isBaseFallback: false }` and render the calm `"Diagrama no disponible"` fallback card.

- **FR-3 (Accessible dual-theme 2-octave `PianoChordDiagram` with `1–5` fingerings, adaptive 1-column layout & multi-instrument diagram overlays):**
  - Render `PianoChordDiagram` as a pure, zero-dependency inline `<svg role="img">` displaying a 2-octave `C–B` keyboard (`viewBox="0 0 168 84"`, `14` white keys × `12px`, `10` black keys) spanning the full inner width of `ChordDiagramCard` (without the portrait `max-w-[116px]` cap used for guitar fretboards) paired with an ascending monospace note-name strip and voicing/inversion label underneath.
  - **Adaptive card & overlay sizing for mobile-first legibility (Constitution §2):**
    - `UsedChordsPanel` and `ChordLibraryPanel` render a **1-column grid (`grid-cols-1`)** when `instrument === 'piano'` (preserving **`grid-cols-2`** for portrait `instrument === 'guitar'` cards) across desktop sidebars and mobile `Sheet` drawers so all `14` white keys and `1–5` numerals remain crisp and readable even at `320px`.
    - `ChordPreviewHoverCard` widens to **`248px`** (viewport-clamped) when `instrument === 'piano'` (preserving `192px` for `guitar`), and displays a concise `"Adaptado (capo N)"` badge alongside `"Original: <chord>"` whenever `isCapoAdaptedToPiano === true`.
    - `ChordDiagramModal` widens its inner card wrapper to **`max-w-[300px]`** when `instrument === 'piano'` (preserving `max-w-[240px]` for `guitar`).
  - Ensure unmistakable piano key legibility in both light and dark themes and across all 5 Melodium OKLCH accent palettes (white keys read clearly as light ivory keys; black keys read clearly as dark ebony keys; active key surfaces receive a subtle tint while the `1–5` numeral badges preserve `≥ 4.5:1` contrast).
  - **Upright `1–5` finger numerals, non-overlapping marker bounds & non-color-only visual hierarchy (WCAG 1.4.1):**
    - Every pressed key displays an upright bold finger numeral (`1–5`) centered inside its marker (white keys positioned cleanly in the lower open zone below black keys; black keys positioned in the lower portion of the key with crisp legibility).
    - **Strict zero-overlap marker geometry inside the `12px` white-key pitch:** white-key `MD` circle radius `r = 4.4` (`8.8px` dia), concentric root outer halo ring `r = 5.4` with `strokeWidth = 0.9` (`11.7px < 12px` outer dia), white-key `MI` rounded square `9.0 × 9.0` (`rx = 2.2`, guaranteeing `10.35px < 12px` even next to an adjacent `MD` root ring, e.g., `C/B`, `Cadd9`, `Csus2`); black-key `MD` circle `r = 4.0`, root halo `r = 4.9` (`strokeWidth = 0.85`), black-key `MI` rounded square `8.2 × 8.2` (`rx = 2.0`).
    - **Standard Right Hand (`MD`) chord tone:** filled `fill-primary` circular badge with bold `1–5` numeral (`fill-primary-foreground`).
    - **Right Hand (`MD`) root tone (`key === rootKey`):** filled `fill-primary` circular badge surrounded by the crisp **concentric outer halo ring** (`stroke-primary`) with bold `1–5` numeral, plus a highlighted root pill in the note strip below so the root stands out in every inversion.
    - **Left Hand (`MI`) slash bass tone (`hand === 'left'`, `key === bassKey`):** distinct **rounded square badge** in key-adaptive high-contrast styling (dark badge with white numeral `5` on ivory white keys; light badge with dark numeral `5` on ebony black keys)—differentiated in **both shape and contrast** from circular `MD` markers in both themes—plus a subtle bass-styled note pill and concise `"MI 5 · MD"` cue below the keyboard only when a slash bass is active.
  - Expose a complete Spanish `aria-label` on `<svg role="img">` enumerating hands, notes, and fingers:
    - Standard chord: `"Diagrama de piano para C (Posición fundamental): mano derecha, C con dedo 1, E con dedo 3, G con dedo 5"`.
    - Slash chord: `"Diagrama de piano para G/B (Bajo en B): mano izquierda B con dedo 5; mano derecha D con dedo 1, G con dedo 3, B con dedo 5"`.
    - Also expose `data-slot="piano-chord-diagram"`, `data-keys`, `data-fingers`, `data-root-key`, and optional `data-bass-key`.
  - **Left-handed preference isolation:** `leftHandedChords` (`Spec 007 FR-6`) MUST **never** mirror `PianoChordDiagram` or invert its `MD` finger numbers; piano keyboards always ascend left-to-right.
  - Update `ChordDiagramCard`, `UsedChordsPanel`, `ChordPreviewHoverCard`, and `ChordDiagramModal`:
    - Accept `instrument: InstrumentId` and dispatch between `GuitarChordDiagram` and `PianoChordDiagram` based on the resolved `definition.instrument`.
    - Suppress guitar-only capo UI (`Capo N` pill, `"Suena como ..."`, `"Traste alto (> 19)"`, `"Posiciones relativas al capo"`) whenever `instrument === 'piano'`.
    - Key voicing cycling state (`voicingBySymbol`) by **`${instrument}:${canonicalSymbol}`** so Guitar and Piano voicing positions never collide when toggling viewing instruments.
    - Update `ChordDiagramModal` accessible description per instrument (`"Diagrama de teclado para el acorde <symbol>."` for piano; `"Diagrama de digitación para el acorde <symbol>."` for guitar).

- **FR-4 (Editor `"Instrumento original"` selector & live multi-instrument chord tools):**
  - In `ChordSheetMetadataPanel` (Create & Edit):
    - Rename the instrument field label to **`"Instrumento original"`**.
    - Enable the `<Select>` (disabled only while `isSubmitting`) with options **`"Guitarra"`** (`'guitar'`) and **`"Piano"`** (`'piano'`), each displaying its matching `InstrumentIcon` (`Guitar` / `Piano`).
    - Remove the obsolete `"Más instrumentos próximamente"` helper text.
    - **Conditionally hide** the `Capotraste` field block whenever `selectedInstrument === 'piano'`, and adjust the metadata panel subtitle / mobile drawer description to omit `"y capotraste"` while `piano` is selected (e.g., `"Nombre, instrumento original, tonalidad y tempo."`).
  - In `ChordSheetEditorHeader`:
    - Render the dynamic `InstrumentIcon` in the compact metadata HUD badge.
    - Omit the `Capotraste` HUD badge whenever `watchedInstrument === 'piano'`.
  - In `ChordLibraryPanel` & `UsedChordsPanel` (left editor sidebar & mobile drawer):
    - Render the dynamic `InstrumentIcon` beside the active instrument badge.
    - Update both panels immediately whenever `Instrumento original` changes (in `Escritura` mode) or whenever the viewing instrument changes (in `Lectura` mode), without `useEffect`.
    - When switching instruments, preserve active local `libraryFilters` (query, root, quality) while resetting `visibleCount` to `CHORD_LIBRARY_BATCH_SIZE` (`24`) so the new instrument's catalog opens cleanly from the top.
    - Ensure `filterChordLibrary` resolves flat/alias search queries (`Bb`, `Dsus`, `B°`, etc.) consistently for both Guitar and Piano catalogs.

- **FR-5 (Editor Guitar-with-capo → Piano conversion confirmation flow — `GuitarToPianoCapoDialog`):**
  - Intercept instrument changes in `ChordSheetForm` via an event handler (`handleInstrumentChange`, zero `useEffect`):
    - **`piano → guitar`:** switches immediately to `'guitar'` (`capo` remains `'0'`), marks form dirty, resets `transposeSemitones` to `0`, resets `readViewInstrumentOverride` to `null`, and closes hover/modal chord previews.
    - **`guitar → piano` when `activeCapo === 0` OR `activeCapo === 12` (exact octave — chord symbols and key do not change) OR `content` contains `0` valid bracketed chords:** switches immediately to `'piano'`, resets `capo` to `'0'`, marks form dirty, resets `transposeSemitones` to `0`, resets `readViewInstrumentOverride` to `null`, and closes hover/modal chord previews (no dialog prompt).
    - **`guitar → piano` when `1 <= activeCapo <= 11` AND `content` contains `≥ 1` valid bracketed chord:** keeps `instrument = 'guitar'` and `capo` unchanged until the user responds to an accessible `shadcn/ui` `AlertDialog` (`GuitarToPianoCapoDialog`):
      - **Title:** `"¿Transponer los acordes al cambiar a piano?"`
      - **Description:** Explains that piano does not use a capo, shows a **concrete dynamic example** computed from the first valid bracketed chord in `content` (`sampleChord` → `transposeChordSymbol(sampleChord, activeCapo)`), e.g., `"Esta hoja tiene capotraste en el traste 7. En piano no se usa capotraste: puedes transponer los acordes al tono real (ej. [Am] → [Em]) o mantener los acordes escritos tal cual."`, and notes that the change applies to the editor (save to persist, or discard unsaved changes to revert).
      - **Key update note:** When `Tonalidad` (`key`) is currently selected (`!== 'none'`) AND `transposeMusicalKey(key, activeCapo) !== key`, displays an emphasized line: `"La tonalidad también se actualizará de <Key> a <TransposedKey>."`.
      - **Actions:**
        1. **`"Transponer acordes"`** (primary `AlertDialogAction`): transposes all valid bracketed chords in `content` by `+activeCapo` semitones into canonical `#` notation via `transposeChordSheetContent(content, activeCapo, 50_000)` (leaving section headers and lyrics untouched); if `exceedsLimit === true`, aborts cleanly and displays the existing Spanish 50,000-char limit error toast without altering form state. Otherwise updates `content`, updates `key` via `transposeMusicalKey(key, activeCapo)` when `key !== 'none'`, sets `instrument = 'piano'` and `capo = '0'` (`shouldDirty: true`), resets visual `transposeSemitones` to `0`, clears `dismissedKey` and `readViewInstrumentOverride`, and fires a Spanish Sonner toast `"Instrumento cambiado a Piano y acordes transpuestos (+<capo> st)."`.
        2. **`"Mantener acordes originales"`** (secondary `Button`): sets `instrument = 'piano'` and `capo = '0'` (`shouldDirty: true`) while leaving `content` and `key` completely untouched, resets `transposeSemitones` to `0` and `readViewInstrumentOverride` to `null`, and fires a Spanish Sonner toast `"Instrumento cambiado a Piano manteniendo los acordes originales."`.
        3. **`"Cancelar"`** (`AlertDialogCancel` / `Escape`): closes the dialog leaving `instrument = 'guitar'`, `capo`, `content`, `key`, and `transposeSemitones` completely unchanged.

- **FR-6 (Viewing-instrument switcher in Detail & Editor `Lectura` mode — `ReadingInstrumentSwitcher`):**
  - Provide a shared, accessible segmented control (`ReadingInstrumentSwitcher`, `role="group"`, `aria-label="Instrumento de visualización"`) presenting **`Guitarra`** and **`Piano`** buttons (`aria-pressed`, `InstrumentIcon`, non-color-only active indicator matching Melodium's segmented switch style, and a subtle `"Original"` indicator for whichever instrument matches the sheet's `Instrumento original`).
  - **Zero-chord state:** When `hasChords === false` (`0` valid bracketed chords), disable `ReadingInstrumentSwitcher` (matching the disabled state of `Transponer`) and suppress capo-adaptation notices.
  - Mount `ReadingInstrumentSwitcher` in:
    1. **`ChordSheetDetailToolbar`** on `/chord-sheets/:chordSheetId` (initial state `sheet.instrument`; resets cleanly on song change via `key={sheet.id}` and on reload; strictly non-destructive, never mutates Firestore or URL).
    2. **`ChordSheetContentEditor` (`Lectura` mode toolbar)** on Create & Edit (tracked via `readViewInstrumentOverride: InstrumentId | null` in `ChordSheetForm`; switching back from `Lectura` to `Escritura` resets `readViewInstrumentOverride` to `null` so `Escritura` always reflects `watchedInstrument` with no extra pending-instrument badge; switching viewing instrument in `Lectura` never dirties `formState.isDirty`, never mutates `instrument` or `content`, and updates `ChordSheetReader`, left sidebar `UsedChordsPanel` + `ChordLibraryPanel`, `ChordPreviewHoverCard`, and `ChordDiagramModal` immediately).
    *(Amended by Spec `010-chord-sheet-playback-viewer` `v1.4.2` `FR-2`: `ReadingInstrumentSwitcher` is also reused with `size="stage"` inside `PlaybackControlBar` on `/chord-sheets/:chordSheetId/play` — compact icon-only `< sm` with non-nested per-button tooltips when enabled, pill buttons with `pointer-coarse:min-h-10`, omitting the `"Original"` inline tag for a uniform accessible name across viewports, driving `computeReadingInstrumentState` with canonical `#` capo-to-piano adaptation, preserved manual transposition, symmetrical capo live-region announcements, and ephemeral Detail handoff sync with automatic orphaned-handoff pruning — leaving Detail and Editor `Lectura` (`size="default"`) completely unchanged.)*
  - Switching viewing instrument dismisses any open hovercard or chord modal and announces `"Mostrando acordes para <Guitarra|Piano>"` via the toolbar's polite `role="status"` live region (zero `useEffect`).

- **FR-7 (Automatic capo-to-real-pitch adaptation & composition with `-11..+11` transposition):**
  - Compute reading display offsets via a single pure helper `computeReadingInstrumentState({ originalInstrument, originalCapo, viewInstrument, transposeSemitones, hasChords })`:
    - `capoSemitoneShift = originalInstrument === 'guitar' && originalCapo > 0 ? originalCapo % 12 : 0`
    - `isCapoAdaptedToPiano = hasChords && originalInstrument === 'guitar' && capoSemitoneShift > 0 && viewInstrument === 'piano'`
    - `capoAdaptationSemitones = isCapoAdaptedToPiano ? capoSemitoneShift : 0`
    - `effectiveDiagramCapo = originalInstrument === 'guitar' && viewInstrument === 'guitar' ? originalCapo : 0`
    - `totalDisplaySemitones = hasChords ? capoAdaptationSemitones + transposeSemitones : 0`
    - `effectivePitchShiftMod12 = ((totalDisplaySemitones % 12) + 12) % 12`
  - **When `isCapoAdaptedToPiano === true`:**
    - `ChordSheetReader` displays chords shifted by `totalDisplaySemitones` (e.g., written `[Am]` with Capo 7 → displays `[Em]` at `0 st`, `[F#m]` at `+2 st`).
    - `UsedChordsPanel`, `ChordPreviewHoverCard`, and `ChordDiagramModal` resolve Piano diagrams for those adapted/transposed chords with `capo = 0` (`ChordPreviewHoverCard` & `ChordDiagramModal` show `"Original: <writtenChord>"` whenever `symbol !== originalSymbol` alongside the capo adaptation indicator).
    - **Combined single status notice:**
      - When `isCapoAdaptedToPiano && transposeSemitones === 0`: **`"Adaptado al tono real (capo N)"`**.
      - When `isCapoAdaptedToPiano && transposeSemitones !== 0`: single combined notice **`"Adaptado al tono real (capo N) · <±X> st"`** (avoiding stacked duplicate banners).
      - When `!isCapoAdaptedToPiano && transposeSemitones !== 0`: existing `"Vista transpuesta (<±X> st)"`.
    - **Musical key preview (header & toolbar):** displays `sheet.key → transposeMusicalKey(sheet.key, totalDisplaySemitones)` **only when** `sheet.key !== null && effectivePitchShiftMod12 !== 0` (so net `0` mod `12`, e.g., Capo 7 + `-7 st` or Capo 5 + `+7 st`, never renders a redundant `"Am → Am"` arrow).
    - **Editor `KeyDetectionBanner` suppression:** in `ChordSheetForm`, hide the inline `KeyDetectionBanner` whenever `effectiveTransposeSemitones !== 0 || isCapoAdaptedToPiano` so it never suggests `"Tonalidad detectada: Am"` over Piano-adapted `[Em]` chords.
  - **Transposition stepper (`-11..+11 st`) behavior:**
    - Continues incrementing/decrementing by `1` semitone exactly as before, relative to the active viewing baseline (`0 st` in Piano on a Capo-7 Guitar sheet represents real sounding pitch, not `-7 st`).
    - Clicking `"Restablecer"` resets `transposeSemitones` to `0` (preserving `viewInstrument` and any active capo adaptation).
    - In Editor `Lectura` mode, `"Aplicar transposición"` continues applying **only** the user's `transposeSemitones` to the form's `content` and `key` (never silently baking guitar capo into a guitar sheet or altering `Instrumento original`).
  - **When viewing a Piano sheet in Guitar mode:**
    - `capoAdaptationSemitones = 0`, `effectiveDiagramCapo = 0`, `totalDisplaySemitones = transposeSemitones`; Guitar diagrams render with `capo = 0` (respecting `leftHandedChords`).

- **FR-8 (Detail screen `"Instrumento original"` & Piano capo omission):**
  - In `ChordSheetDetailHeader`:
    - Metadata strip badge displays `<InstrumentIcon instrument={sheet.instrument} />` + `"Instrumento original: Guitarra"` or `"Instrumento original: Piano"`.
    - Metadata strip **omits** the `Capotraste` badge completely whenever `sheet.instrument === 'piano'`.
    - `Info` popover labels the instrument row **`"Instrumento original"`**, omits the `Capotraste` row whenever `sheet.instrument === 'piano'`, and adds a **`"Viendo en"`** row displaying `formatInstrument(viewInstrument)` whenever `viewInstrument !== sheet.instrument`.

- **FR-9 (List page `/chord-sheets` instrument filter, column label & Piano capo display):**
  - Update the page subtitle in `ChordSheetsListPage` to `"Crea, consulta y organiza tus hojas de acordes para guitarra y piano."`.
  - Extend `ChordSheetFilters` and `useChordSheetFilters` (`nuqs`) with `instrument: 'all' | 'guitar' | 'piano'` (URL param `?instrument=`, default `'all'`, `clearOnDefault: true`, `history: 'replace'`, invalid values fall back silently to `'all'`).
  - Include `instrument` in `hasActiveFilters`, `clearFilters()` (resets `q`, `instrument`, `key` while preserving `sort`), and `currentSearch` (preserved on Detail/Edit round-trips).
  - Add a compact rounded-full **`Instrumento original`** `<Select>` (`"Todos los instrumentos"`, `"Guitarra"`, `"Piano"`) to `ChordSheetToolbar` alongside the `Tonalidad` filter, stacking vertically below `md` (`flex-col md:flex-row`) with compact `md:w-56` (instrument) / `md:w-48` (key) filter widths so `"Todos los instrumentos"` never clips and the search input retains comfortable horizontal space on `sm`–`xl` viewports.
  - Update `ChordSheetsTable` & `filterAndSortChordSheets`:
    - Rename the sortable `instrument` column header (desktop table & mobile sort select) to **`"Instrumento original"`** and render dynamic `<InstrumentIcon />` per row.
    - For piano rows (`sheet.instrument === 'piano'`):
      - Desktop `Capotraste` cell displays muted `—` with `<span className="sr-only">No aplica</span><span aria-hidden="true">—</span>`.
      - Mobile `< md` stacked row omits the capo badge/text cleanly.
    - When sorting by `capo` (`capo-asc` / `capo-desc`), treat piano sheets as `null` via `compareNullableNumber` so piano rows (`—`) always sort **last** in both ascending and descending directions (matching `key` and `tempo` nulls-last semantics from Spec `005 FR-6`).

- **FR-10 (Architectural, accessibility & theme parity invariants):**
  - Strictly `app → features → shared`; zero cross-feature imports; zero `useEffect`/`useLayoutEffect`/`useInsertionEffect`/`useEffectEvent`; zero new npm dependencies.
  - All new dialogs, segmented controls, filters, badges, and SVG piano diagrams honor dual light/dark themes, all 5 OKLCH accent palettes, `prefers-reduced-motion`, `prefers-reduced-transparency`, `320px` mobile reflow with zero page-level horizontal overflow, and WCAG 2.2 AA contrast.

## 4. Non-Functional Requirements

- **Music-theory & fingering accuracy:** Automated invariant tests must mathematically verify every voicing of all `132` piano chords (pitch classes, `rootKey`, ascending `0..23` bounds, note labels, `fingers.length === keys.length`, `hands.length === keys.length`, strictly ascending `MD` fingers in `1..5`) and all `1,452` slash-bass combinations (`hands[0] === 'left'`, `fingers[0] === 5`, complete base chord in `hands[1..] === 'right'` with strictly ascending `1..5` fingers inside `0..23`), alongside existing 132-chord EADGBE guitar invariants.
- **Accessibility (WCAG 2.2 AA):** Non-color-only active states and piano root/bass markers (`1.4.1`), proper `AlertDialog` focus trap & `Escape` dismissal, keyboard-operable segmented switch & filters, polite `role="status"` announcements, and zero `jest-axe` violations across all new/modified views.
- **Security:** `firestore.rules` must achieve a `5/5 (Secure)` audit under `firebase-security-rules-auditor` and pass `pnpm test:rules` covering create & update parity for `'guitar'` and `'piano'`.
- **Performance & Quality Gates (Constitution §4–§6):** Initial JS bundle `< 200 kB` gzipped, `INP < 200ms` (`useDeferredValue` preserved), `pnpm typecheck`, `pnpm lint`, `pnpm test:coverage` (`≥ 90%`), `pnpm test:rules`, `pnpm build`, and `pnpm e2e` passing 100%.

## 5. Acceptance Criteria

- **AC-1:** Creating or editing a chord sheet allows selecting **`Guitarra`** or **`Piano`** under **`Instrumento original`**; changing the instrument immediately switches diagrams in both **"Biblioteca de acordes"** and **"Acordes en esta hoja"** between guitar fretboards and 2-octave piano keyboards.
- **AC-2:** Selecting **`Piano`** hides the **`Capotraste`** field in the editor metadata panel and editor HUD, persists `instrument: 'piano'` with `capo: 0` in Firestore, and hides `Capotraste` in Detail header and `Info` popover.
- **AC-3:** In the editor, switching from `Guitarra` (with `capo > 0`, e.g., `Traste 7`, and ≥ 1 chord, e.g., `[Am]`) to `Piano` opens `GuitarToPianoCapoDialog` displaying the dynamic example `[Am] → [Em]` (and key shift `Am → Em` if `Tonalidad` is set):
  - Choosing **"Transponer acordes"** rewrites chords in `content` (`[Am] → [Em]`), transposes `Tonalidad` when set, sets `instrument = 'piano'` and `capo = 0`, and shows a Spanish confirmation toast.
  - Choosing **"Mantener acordes originales"** keeps `[Am]` and `Tonalidad` unchanged, sets `instrument = 'piano'` and `capo = 0`, and shows a Spanish confirmation toast.
  - Choosing **"Cancelar"** (or `Escape`) leaves `instrument = 'guitar'`, `capo`, `content`, and `Tonalidad` untouched.
- **AC-4:** Switching from `Guitarra` (`capo > 0`) to `Piano` when `content` has `0` valid chords—or when `capo === 0`, or when `capo === 12` (exact octave without symbol change), or switching `Piano → Guitarra`—completes immediately without opening a dialog, keeps `capo = 0` for piano, and resets `transposeSemitones` to `0`.
- **AC-5:** Every Piano diagram renders in a 1-column sidebar/drawer layout (2 columns preserved for Guitar) and widened overlays (`248px` HoverCard, `max-w-[300px]` Modal) as a dual-theme 2-octave `C–B` SVG keyboard (`14` white keys, `10` black keys) with upright, non-overlapping `1–5` finger numerals inside pressed-key markers, distinguishes the root visually via a concentric outer halo ring (not by color alone), displays ascending canonical `#` note names and inversion label underneath, supports `< 1/N >` voicing cycling, renders **real two-hand slash chords** (`MI` finger `5` inside a distinct rounded-square badge on the lowest key + complete `MD` upper chord with `1–5` fingers and distinct position labels, without `"Digitación base"`), describes hands and fingers in its Spanish `aria-label`, and is never mirrored by `leftHandedChords`.
- **AC-6:** On `/chord-sheets/:chordSheetId` (Detail) and in Editor `Lectura` mode, `ReadingInstrumentSwitcher` toggles between `Guitarra` and `Piano` in memory without modifying Firestore or `isDirty`, updating `ChordSheetReader`, `UsedChordsPanel` (plus `ChordLibraryPanel` in Editor), `ChordPreviewHoverCard`, and `ChordDiagramModal` immediately with instrument-isolated voicing state; returning from Editor `Lectura` to `Escritura` resets the reading override cleanly, and `0`-chord sheets disable `ReadingInstrumentSwitcher`.
- **AC-7:** Viewing a `Guitarra` sheet with `1 <= capo <= 11` and chords (e.g., `[Am]` with capo 7, key `Am`) in `Piano` mode automatically adapts displayed chords to `[Em]` and key badge to `Am → Em` with an `"Adaptado al tono real (capo 7)"` notice (hiding Editor `KeyDetectionBanner` during adaptation); stepping `Transponer` (`+2 st`) shifts to `[F#m]` and `Am → F#m` with Piano `F#m` diagrams and a single combined notice `"Adaptado al tono real (capo 7) · +2 st"`; reaching net `0` mod `12` (e.g., `-7 st`) suppresses redundant `"Am → Am"` arrows; and switching back to `Guitarra` restores Capo 7 guitar diagrams cleanly.
- **AC-8:** On `/chord-sheets`, the toolbar includes the URL-synced **`Instrumento original`** filter (`?instrument=guitar|piano`), `"Limpiar filtros"` resets `q`, `instrument`, and `key` while preserving `sort`, the column header reads `"Instrumento original"` with dynamic icons, Piano rows display `—` (`sr-only: "No aplica"`) in `Capotraste` (omitted on mobile rows), and sorting by `capo` places Piano rows last in both `asc` and `desc`.
- **AC-9:** `firestore.rules` permits `instrument: 'piano'` with `capo: 0`, rejects `instrument: 'piano'` with `capo > 0` on both `create` and `update` (including updating a guitar sheet with capo to piano without resetting `capo`), rejects unknown instruments (e.g., `'ukulele'`), and scores `5/5` on red-team audit.
- **AC-10:** Zero `useEffect`, zero cross-feature imports, zero `jest-axe` violations, `pnpm typecheck`, `pnpm lint`, `pnpm test:coverage` (`≥ 90%`), `pnpm test:rules`, `pnpm build`, and `pnpm e2e` pass 100%.

## 6. Edge Cases

- **EC-1 (Guitar capo 7 + `[Am]` → Piano transpose):** `[Am]` transposes to `[Em]`, slash chords like `[D/F#]` transpose both root and bass (`[A/C#]`), section headers (`[Intro]`, `[Coro]`) and lyrics remain untouched.
- **EC-2 (50,000-char limit during Guitar → Piano capo transposition):** If transposing natural chords (e.g., `[C]` → `[C#]`) would push `content` past `50,000` characters, abort conversion cleanly, keep `instrument = 'guitar'` and `capo` intact, and fire `toastContentLimitReached`.
- **EC-3 (Guitar capo > 0 + 0 chords → Piano):** No dialog opens; switches directly to `piano` and resets `capo` to `'0'`.
- **EC-4 (Guitar capo > 0 + unapplied visual transposition in Editor `Lectura` → switching `Instrumento original` to Piano):** Both `"Transponer acordes"` and `"Mantener acordes originales"` (as well as direct switches without dialog) reset visual `transposeSemitones` to `0` and `readViewInstrumentOverride` to `null` to prevent double-shifting confusion.
- **EC-5 (Mobile `< lg` metadata drawer + `GuitarToPianoCapoDialog`):** Changing `Instrumento original` inside the right mobile `Sheet` stacks `GuitarToPianoCapoDialog` cleanly without trapping focus or clipping on `320px` viewports.
- **EC-6 (Editor `Lectura` viewing Piano + `"Aplicar transposición"` & `KeyDetectionBanner`):** Applying `+2 st` while previewing a Capo-7 Guitar sheet in Piano transposes the underlying guitar `content`/`key` by `+2 st` ONLY (never baking `+7` capo into a Guitar sheet and never changing `Instrumento original`); while `isCapoAdaptedToPiano` is active, `KeyDetectionBanner` stays hidden so it never displays `"Tonalidad detectada: Am"` over adapted `[Em]` chords; returning to `Escritura` resets `readViewInstrumentOverride` to `null`.
- **EC-7 (Guitar Capo 7 sheet with `0` bracketed chords viewed in Detail / `Lectura`):** Disables both `Transponer` (`"Sin acordes para transponer"`) and `ReadingInstrumentSwitcher`, omits the left chords panel, and suppresses any `"Adaptado al tono real"` notice.
- **EC-8 (Song-to-song navigation in Detail):** Navigating `/chord-sheets/guitar-song` (currently switched to `Piano` at `+2 st`) → `/chord-sheets/piano-song` resets `viewInstrument` to `piano-song.instrument`, `transposeSemitones` to `0`, and `voicingBySymbol` cleanly via `key={sheet.id}` (zero `useEffect`).
- **EC-9 (Slash chords on Piano with flats, Unicode, or same root):** `Bb/D` resolves to `A#/D` (`D` lowest key with `MI 5` + complete `A#` triad in `MD`), `F♯m/C♯` resolves to `F#m/C#` (`C#` lowest key with `MI 5` + complete `F#m` triad in `MD`), `G/G` resolves cleanly to `G` root position (`MD` `1–3–5`, no `bassKey`), and `G/B` in Guitar mode continues falling back to `G` with `"Digitación base"`.
- **EC-10 (High-root piano chords, inversions & 5-key slash chords):** `Bmaj7`, `Badd9`, `B/A#`, `G/B` (`[11, 14, 19, 23]`), and `A#maj7/B` (`[11, 14, 17, 21, 22]`, `MI 5` + `MD 1–2–4–5`) all fit strictly within keys `0..23` without overflowing the 2-octave SVG keyboard.
- **EC-11 (Voicing index isolation across instruments):** Cycling `Am` to voicing `3/3` in Guitar and switching to Piano starts `Am` at voicing `1/3` (`Posición fundamental`) rather than inheriting Guitar's index; switching back to Guitar remembers `3/3`.
- **EC-12 (Left-handed mode enabled in `/settings` + Piano view):** Guitar diagrams mirror `1ª → 6ª`; switching the same sheet to Piano renders an unmirrored standard left-to-right keyboard (`C` on the left).
- **EC-13 (Invalid URL `?instrument=ukulele` on `/chord-sheets`):** Silently falls back to `'all'` (`"Todos los instrumentos"`) without crashing or polluting history.
- **EC-14 (Firestore update bypass attempt):** Direct client `updateDoc` changing `{ instrument: 'piano' }` on a guitar doc that still has `capo: 5` (without sending `capo: 0`) is denied by `firestore.rules`.
- **EC-15 (All-black-key chords, adjacent pressed keys & compact marker legibility):** Chords played exclusively on black keys (`F#` = `[F#, A#, C#]` with `MD 1–3–5`, `D#m`), chords with adjacent white keys (`Cadd9`, `Csus2`, `C/B`), and 5-key slash chords (`A#maj7/B` with `MI 5` + `MD 1–2–4–5`) render upright, non-overlapping, WCAG AA-contrast `1–5` finger numerals cleanly across 1-column sidebar cards, `248px` hovercards, and `max-w-[300px]` modal diagrams in both light and dark themes at `320px+`.
- **EC-16 (`capo === 12`, net `0 mod 12` shifts, flat-spelled chords & legacy corrupted docs):**
  - Switching Guitar (`capo = 12`) → Piano completes without `GuitarToPianoCapoDialog` and resets `capo = 0`; in reading mode, `capo = 12` does not trigger a false capo-adaptation badge, and net shifts with `(capo + transpose) % 12 === 0` (e.g., Capo 7 + `-7 st` or Capo 5 + `+7 st`) suppress redundant `"Am → Am"` arrows.
  - Flat-spelled chords (e.g., `[Bb]`) keep `"Bb"` as the card title while displaying Melodium's canonical `#` notes (`A# · D · F`) in the piano note strip.
  - Corrupted or legacy Firestore docs containing an unknown `instrument` or `{ instrument: 'piano', capo: 3 }` sanitize safely in `mapSnapshotToChordSheet` (`'guitar'` fallback; `capo: 0` for piano) without runtime crashes.

## 7. Out of Scope

- Additional instruments beyond Guitarra and Piano (`ukulele`, `bass`, etc.) — the discriminated catalog architecture keeps adding future instruments modular.
- Interactive capo selector on the read-only Detail page (transposition `±11 st` covers live pitch adjustments).
- Audio playback / Web Audio synth previews of piano or guitar chords *(amended by Spec `009-chord-library` `FR-8`: zero-dependency Web Audio API chord and arpeggio previews are introduced in `app/src/shared/utils/chordAudio.ts` + `useChordAudio.ts` and enabled across both `/chord-library` and persistent chord cards in `features/chord-sheets` — `UsedChordsPanel`, `ChordLibraryPanel`, and `ChordDiagramModal` — with capo-shifted Guitarra pitch and 2-octave/slash Piano playback)*.
- Persisting the temporary Detail/Read viewing-instrument choice in Firestore or `localStorage` across sessions.
- Two-hand grand-staff / 88-key piano notation or a Left Hand (`MI`) fingering toggle for single-hand (non-slash) piano chords.
