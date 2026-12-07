# Plan — 008 Piano Instrument Support for Chord Sheets

## 1. Architecture & Boundaries

- Strictly `app → features → shared`; **zero cross-feature imports**; **zero React effects** (`useEffect`, `useLayoutEffect`, `useInsertionEffect`, `useEffectEvent`); **zero new npm dependencies** (`lucide-react` already exports `Piano` alongside `Guitar`, and `shadcn/ui` `AlertDialog`, `Select`, `Badge`, and `Sheet` are already installed in `app/src/shared/components/shadcn/ui/`).
- Clean acyclic utility decomposition inside `app/src/features/chord-sheets/utils/`:
  ```text
  chordTheory.ts  (shared note/quality/alias/transposition primitives)
        ▲
        ├── guitarChords.ts  (132 EADGBE guitar voicings + getVoicingMaxFret)
        └── pianoChords.ts   (132 2-octave piano voicings + real slash-bass builder)
                  ▲
                  └── chordCatalog.ts  (multi-instrument registry, overloaded resolveChordDiagram, filterChordLibrary, voicing keys)
  ```
- Single pure reading-state derivation helper `computeReadingInstrumentState(...)` in `chordSheetContent.ts` guarantees identical capo-to-real-pitch adaptation and `-11..+11` transposition behavior across both `ChordSheetDetailPage` and `ChordSheetForm` (`Lectura` mode).
- `ChordSheetContentEditor` and `ChordSheetReader` remain strictly decoupled from chord catalogs, diagram SVGs, and modals, receiving only `InstrumentId`, offsets, and callback props.
- `app/src/features/chord-sheets/index.ts` public API (`export { chordSheetsRoutes }`) remains unchanged.

## 2. File Layout

### Specs & Security Rules
- `specs/008-piano-instrument/{spec.md, plan.md, task.md}` — [NEW] formal specification, technical plan, and task breakdown.
- `specs/README.md` — [MODIFY] register `008-piano-instrument`.
- `specs/003-chord-sheets-mvp/spec.md`, `specs/005-chord-sheets-list/spec.md`, `specs/006-chord-sheet-detail/spec.md`, `specs/007-configuration/spec.md` — [MODIFY] add concise lockstep amendment notes referencing Spec `008-piano-instrument` (Constitution §4).
- `firestore.rules` — [MODIFY] add `isValidInstrument` (`'guitar' | 'piano'`) and `isValidCapoForInstrument` (`capo == 0` for `'piano'`, `0..12` for `'guitar'`) inside `isValidChordSheet(data)`.

### Domain Types, Schemas & Utilities (`app/src/features/chord-sheets/`)
- `apis/services/chordSheet.service.ts` — [MODIFY] defensively sanitize `data.instrument` against `['guitar', 'piano']` (defaulting to `'guitar'`) and coerce `capo` to `0` when `instrument === 'piano'` in `mapSnapshotToChordSheet`.
- `types/chordSheet.type.ts` — [MODIFY] expand `InstrumentId = 'guitar' | 'piano'`; add `ChordSheetInstrumentFilter = 'all' | InstrumentId`.
- `interfaces/chordSheet.interface.ts` — [MODIFY] add `instrument: ChordSheetInstrumentFilter` to `ChordSheetFilters`.
- `interfaces/chordDiagram.interface.ts` — [MODIFY] add `GuitarChordVoicing`, `PianoFinger` (`1 | 2 | 3 | 4 | 5`), `PianoHand` (`'left' | 'right'`), `PianoChordVoicing` (including `fingers` and `hands` aligned 1:1 with `keys`), discriminated `GuitarChordDefinition | PianoChordDefinition`, and generic `ResolvedChordDiagram<TDef>`.
- `utils/chordSheetConstants.ts` — [MODIFY] add `INSTRUMENT_IDS`, `ALL_INSTRUMENTS_FILTER_VALUE`, `"Instrumento original"` labels, `"Piano"`, list instrument filter copy, viewing-instrument switcher copy, capo adaptation copy, and `GuitarToPianoCapoDialog` copy.
- `utils/chordSheet.schema.ts` — [MODIFY] accept `z.enum(INSTRUMENT_IDS)`, add cross-field `superRefine` (`piano => capo === '0'`), and coerce `capo` to `0` for piano in `toChordSheetInput` / `toChordSheetFormValues`.
- `utils/formatChordSheet.ts` — [MODIFY] extend `formatInstrument` with `case 'piano'`.
- `utils/chordTheory.ts` — [NEW] shared pure chord qualities, semitone tables, accidental normalization, canonical chord parser, and `transposeChordSymbol`.
- `utils/pianoChords.ts` — [NEW] 132-chord 2-octave (`0..23`) piano voicing/inversion generator, deterministic interval-based Right Hand (`MD`, `1–5`) ergonomic fingering solver, and two-hand slash-bass chord builder (`buildPianoSlashChordDefinition`: `MI` finger `5` on `bassKey` + complete `MD` upper chord in `[bassKey + 1 .. 23]`).
- `utils/guitarChords.ts` — [MODIFY] consume `chordTheory.ts` and tag every guitar definition with `instrument: 'guitar'`.
- `utils/chordCatalog.ts` — [NEW] `CHORD_CATALOG_BY_INSTRUMENT` (`guitar` + `piano`), overloaded `resolveChordDiagram`, multi-instrument `filterChordLibrary`, and `getVoicingStorageKey(instrument, canonicalSymbol)`.
- `utils/extractUsedChords.ts` — [MODIFY] import `normalizeChordAccidentals` and `resolveChordDiagram` from `chordCatalog.ts`.
- `utils/chordSheetContent.ts` — [MODIFY] import from `chordTheory.ts`; add pure `computeReadingInstrumentState(...)`.
- `utils/filterAndSortChordSheets.ts` — [MODIFY] filter by `filters.instrument`; sort `capo` using `compareNullableNumber` treating piano sheets as `null` (nulls-last).
- `hooks/useChordSheetFilters.ts` — [MODIFY] add URL-synced `instrument` filter (`?instrument=`), `setInstrument`, `hasActiveFilters`, `clearFilters`, and `currentSearch` serialization.

### UI Components & Pages (`app/src/features/chord-sheets/`)
- `components/common/InstrumentIcon.tsx` — [NEW] pure icon selector (`Guitar` | `Piano`).
- `components/chords/PianoChordDiagram.tsx` — [NEW] accessible dual-theme 2-octave inline SVG keyboard (`viewBox="0 0 168 84"`, `14` white keys, `10` black keys, strictly non-overlapping marker geometry `r=4.4` / root halo `r=5.4` / `MI` rounded square `9×9` on white keys and `r=4.0` / `r=4.9` / `8.2×8.2` on black keys, upright `1–5` finger numerals, ascending canonical `#` note strip with conditional `MI · MD` cue, distinct slash voicing labels, and complete hand/finger Spanish `aria-label`).
- `components/chords/ReadingInstrumentSwitcher.tsx` — [NEW] reusable segmented `Guitarra` | `Piano` switcher (`role="group"`, `aria-pressed`, `"Original"` cue, disabled on `0`-chord sheets, polite announcement callback).
- `components/chords/ChordDiagramCard.tsx` — [MODIFY] support `instrument` prop, render full-width `PianoChordDiagram` vs `GuitarChordDiagram`, suppress guitar capo UI for piano, keep `leftHanded` guitar-only.
- `components/chords/UsedChordsPanel.tsx` — [MODIFY] accept `instrument` and optional `capoAdaptedFrom`, switch grid to `grid-cols-1` when `instrument === 'piano'` (`grid-cols-2` for `guitar`), key voicings with `getVoicingStorageKey`, display single combined `"Adaptado al tono real (capo N)"` / `"Adaptado al tono real (capo N) · ±X st"` notice when active.
- `components/chords/ChordPreviewHoverCard.tsx` — [MODIFY] import `resolveChordDiagram` & `getVoicingStorageKey` from `chordCatalog.ts`; widen width to `248px` for piano (`192px` for guitar); show concise `"Adaptado (capo N)"` badge alongside `"Original: <chord>"` when `capoAdaptedFrom` is set; pass `instrument` to `ChordDiagramCard`.
- `components/chords/ChordDiagramModal.tsx` — [MODIFY] import from `chordCatalog.ts`, widen inner wrapper to `max-w-[300px]` for piano (`max-w-[240px]` for guitar), pass `instrument`, use instrument-aware description, support combined `capoAdaptedFrom` badge.
- `components/editor/GuitarToPianoCapoDialog.tsx` — [NEW] accessible 3-action `AlertDialog` with dynamic chord example (`[Am] → [Em]`) and optional `Tonalidad` shift preview.
- `components/editor/ChordSheetMetadataPanel.tsx` — [MODIFY] rename to `"Instrumento original"`, enable Guitarra/Piano `<Select>` routed through `onInstrumentChange`, hide `Capotraste` and omit `"y capotraste"` from subtitle/drawer description when `piano`.
- `components/editor/ChordSheetEditorHeader.tsx` — [MODIFY] dynamic `InstrumentIcon`; omit `Capotraste` HUD badge when `piano`.
- `components/editor/ChordLibraryPanel.tsx` — [MODIFY] dynamic `InstrumentIcon`, `chordCatalog.ts`, `grid-cols-1` for piano (`grid-cols-2` for guitar), instrument-scoped voicing keys, omit capo indicators for piano.
- `components/editor/ChordSheetsSidebar.tsx` — [MODIFY] propagate `instrument`, `capoAdaptedFrom`, and instrument-scoped voicing keys; reset `visibleCount` to `24` while preserving `libraryFilters` on instrument change.
- `components/editor/ChordSheetContentEditor.tsx` — [MODIFY] mount `ReadingInstrumentSwitcher` (disabled on `0`-chord sheets) and combined capo-adaptation notice in `Lectura` toolbar; pass `transposeSemitones + capoAdaptationSemitones` to `ChordSheetReader` while suppressing `Am → Am` when net shift mod `12 === 0` and keeping `"Aplicar transposición"` strictly scoped to `transposeSemitones`.
- `components/editor/ChordSheetForm.tsx` — [MODIFY] wire `handleInstrumentChange` (skipping dialog when `capo === 0`, `capo === 12`, or `0` chords; resetting `transposeSemitones` on all switches), `GuitarToPianoCapoDialog`, `readViewInstrumentOverride` (resetting to `null` when returning to `Escritura`), `KeyDetectionBanner` suppression during `isCapoAdaptedToPiano`, `computeReadingInstrumentState`, and instrument-scoped `voicingBySymbol`.
- `components/detail/ChordSheetDetailHeader.tsx` — [MODIFY] dynamic `InstrumentIcon`, `"Instrumento original"` labels, hide `Capotraste` for piano, show `"Viendo en"` in `Info` popover when viewing alternate instrument.
- `components/detail/ChordSheetDetailToolbar.tsx` — [MODIFY] mount `ReadingInstrumentSwitcher`, capo-adaptation notice badge, and combined key-shift preview.
- `components/detail/ChordSheetDetailChordsPanel.tsx` — [MODIFY] propagate `instrument` and `capoAdaptedFrom` to `UsedChordsPanel`.
- `pages/ChordSheetDetailPage.tsx` — [MODIFY] add keyed `viewInstrument` state, derive `computeReadingInstrumentState`, propagate to header, toolbar, chords panel, reader, hovercard, and modal.
- `components/list/ChordSheetToolbar.tsx` — [MODIFY] add `Instrumento original` `<Select>` filter with responsive `flex-col md:flex-row` stacking and `md:w-48` filter widths.
- `components/list/ChordSheetsTable.tsx` — [MODIFY] rename column to `"Instrumento original"`, dynamic `InstrumentIcon`, render `—` (`sr-only: "No aplica"`) in `Capotraste` for piano on desktop and omit on mobile.
- `pages/ChordSheetsListPage.tsx` — [MODIFY] wire `setInstrument` into `ChordSheetToolbar`.

### Tests (`app/tests/`)
- `tests/rules/firestore.rules.test.ts` — [MODIFY] allow `'piano'` with `capo: 0`, deny `'piano'` with `capo > 0` on create & update (including guitar→piano update without capo reset), test `'ukulele'` rejection.
- `tests/features/chord-sheets/pianoChords.test.ts` — [NEW] exhaustive mathematical verification of all `132` piano chords + inversions and all `1,452` slash-bass combinations (`0..23`, pitch classes, `rootKey`, `bassKey`, note labels, `fingers` in `1..5`, `hands` alignment, strictly ascending `MD` fingers, and `MI 5` bass rule).
- `tests/features/chord-sheets/components/chords/PianoChordDiagram.test.tsx` — [NEW] SVG geometry, upright `1–5` finger numerals on white & black keys (e.g., `F#`), concentric root ring, `MI 5` rounded-square bass marker, note strip, hand/finger Spanish ARIA labels, `jest-axe`, and `ChordDiagramCard` piano dispatch (ignoring `leftHanded`).
- `tests/features/chord-sheets/components/editor/GuitarToPianoCapoDialog.test.tsx` — [NEW] dynamic example, key preview, all 3 actions, keyboard `Escape`, and `jest-axe`.
- `tests/features/chord-sheets/{guitarChords,chordSheet.schema,chordSheetContent,extractUsedChords,filterAndSortChordSheets,formatChordSheet,ChordSheetDetailPage,ChordSheetsListPage}.test.ts(x)` & `components/{editor/ChordSheetForm,editor/ChordSheetContentEditor,editor/ChordSheetsSidebar,list/ChordSheetsTable}.test.tsx` — [MODIFY] cover multi-instrument catalog, capo adaptation, viewing switcher, list instrument filter, nulls-last capo sort, and updated `"Instrumento original"` labels.
- `tests/e2e/chord-sheets.spec.ts` — [MODIFY] E2E journeys for Piano creation, Guitar-with-capo → Piano dialog (transpose & keep), Detail/Read viewing switcher with capo adaptation + transposition, and List instrument filter.

## 3. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | Fixed 2-octave `C–B` (`0..23`) piano SVG keyboard with octave-normalized close voicings | Every pianist recognizes the `2-black / 3-black` `C`-anchored layout immediately; octave normalization (`min >= 12 => -12`) mathematically guarantees all `132` canonical chords & inversions fit in `0..22` and all `1,452` two-hand slash chords fit in `0..23`. | FR-2, FR-3, EC-10 |
| D2 | Discriminated `ChordDefinition` union (`instrument: 'guitar' \| 'piano'`) + acyclic `chordTheory` / `guitarChords` / `pianoChords` / `chordCatalog` split | Gives compile-time exhaustiveness in `ChordDiagramCard` without type casts, prevents circular imports, and preserves 100% compatibility for guitar voicings. | FR-2, FR-3 |
| D3 | Two-hand slash-bass piano voicings (`bassKey` in `0..11` as `MI 5`, complete base chord in `[bassKey + 1 .. bassKey + 12] <= 23` as `MD 1–5`) | Every pitch class (including the bass note duplicated an octave above when it is a chord tone) has a unique representative strictly above `bassKey` within `<= 23`, allowing `G/B`, `D/F#`, `Am/G`, and `A#maj7/B` to preserve the full right-hand chord shape cleanly on 2 octaves. | FR-2, AC-5, EC-9, EC-10 |
| D4 | 1-column piano card layout (`grid-cols-1`), widened overlays (`248px` HoverCard, `max-w-[300px]` Modal), and strictly non-overlapping SVG marker radii (`<= 11.7px` inside `12px` white keys) + HTML monospace note strip | Keeps all `14` white keys and upright `1–5` numerals crisp (`~10–12px` rendered) even at `320px` mobile without overlapping on adjacent pressed keys (`Cadd9`, `Csus2`, `C/B`), while preserving 2-column density for portrait guitar diagrams. | FR-3, AC-5, EC-15 |
| D5 | Instrument-scoped voicing keys (`${instrument}:${canonicalSymbol}`) | Prevents Guitar's voicing index (e.g., barre shape `2`) from bleeding into Piano's inversion index when toggling instruments on the same song. | FR-3, EC-11 |
| D6 | Pure `computeReadingInstrumentState` shared by Detail and Editor `Lectura` | Centralizes `capoAdaptationSemitones`, `effectiveDiagramCapo`, and `totalDisplaySemitones` in one unit-tested function with zero `useEffect`, ensuring identical musical behavior across Detail and Editor Read mode while keeping `"Aplicar transposición"` strictly tied to `transposeSemitones`. | FR-6, FR-7, EC-6 |
| D7 | Event-driven `handleInstrumentChange` + `GuitarToPianoCapoDialog` | Intercepts `guitar → piano` before mutating RHF state so `Cancel` leaves form state and `isDirty` untouched with zero `useEffect` rollback hacks. | FR-5, AC-3, AC-4 |
| D8 | Nulls-last `capo` sorting for Piano sheets in `filterAndSortChordSheets` | Matches `key` and `tempo` nulls-last semantics (`Spec 005 FR-6`) so Piano rows displaying `—` stay cleanly grouped at the end in both `asc` and `desc`. | FR-9, AC-8 |
| D9 | Firestore rule parity via `isValidCapoForInstrument(data.instrument, data.capo)` | Because Firestore evaluates `request.resource.data` as the merged post-update document on `update`, placing the rule in `isValidChordSheet` blocks both invalid creates and partial updates switching to `'piano'` without resetting `capo: 0`. | FR-1, AC-9, EC-14 |
| D10 | Interval-driven deterministic Right Hand (`MD`) ergonomic fingering solver (`gap2 >= 5 && gap1 <= 4` → `[1,2,5]`, `gap1 >= 5 && gap2 <= 2` → `[1,4,5]`, else `[1,3,5]` for triads) | Produces idiomatic classical/pop piano fingerings for all `132` chords (including both major and minor 1st-inversion triads as `[1,2,5]`), inversions, and slash voicings without brittle lookup tables. | FR-2, AC-5 |
| D11 | Distinct marker geometry for `MI` slash bass (rounded square `5`) vs `MD` chord tones (circle `1–5`) and root (concentric outer halo ring) | Distinguishes hand assignment and harmonic root through both shape and contrast (WCAG 1.4.1) so pianists immediately read two-hand slash voicings and inversions at a glance. | FR-3, AC-5, EC-15 |
| D12 | Modulo-12 pitch-shift guards (`capo === 12` silent switch; suppress `Am → Am` when `(capo + transpose) % 12 === 0`) + defensive `chordSheet.service.ts` hydration | Eliminates no-op `"Am → Am"` prompts/badges on 12-semitone octave shifts and prevents runtime crashes from corrupted/legacy Firestore documents. | FR-1, FR-5, FR-7, EC-16 |
