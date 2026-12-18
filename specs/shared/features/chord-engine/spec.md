# Spec — Multi-Instrument Chord Engine & SVG Diagrams

**Module:** [`shared`](../../module.md)
**Feature:** `chord-engine`
**Status:** Implemented
**Legacy Origin:** `003-chord-sheets-mvp` (`FR-19`, `FR-20`, `FR-22`), `007-configuration` (`FR-6`), `008-piano-instrument` (`FR-2`, `FR-3`), `009-chord-library` (`FR-2`, `FR-4`..`FR-6`)

---

## 1. Overview & Goal

Provide Melodium's single, domain-agnostic source of truth for instrument metadata, music theory analysis, multi-instrument chord catalogs, search/resolution, and accessible dual-theme inline SVG chord diagrams—actively consumed by both `features/chord-sheets` and `features/chord-library` with zero cross-feature imports:

1. **Metadata-driven `INSTRUMENT_REGISTRY`:** Declares instrument labels, descriptions, diagram aspect ratios (`'portrait'` vs `'landscape'`), voicing unit labels (`posición`/`posiciones` vs `inversión`/`inversiones`), and contextual capabilities (`supportsCapo`, `supportsLeftHanded`) so future instruments plug in cleanly without rewriting consumer UIs.
2. **Music theory engine (`chordTheory.ts`):** Canonical 24-key sharp catalog, 11 chord qualities with degree-aligned `theoryIntervals` & `formulaLabels`, enharmonic flat normalization, `transposeChordSymbol`, and flat-preserving `getChordTheoryInfo` (Spanish full chord names, notes, intervals, and slash-bass role classification).
3. **132-chord Guitarra & Piano catalogs + dynamic two-hand Piano slash chords:**
   - **Guitarra (`guitarChords.ts`):** 132 canonical chords (`12` roots × `11` qualities), `2–3` curated playable open & movable CAGED voicings per chord, E-A-D-G-B-E MIDI pitch derivation (capo-aware), and base-chord fallback (`isBaseFallback: true`) for slash chords.
   - **Piano (`pianoChords.ts`):** 132 canonical chords with 2-octave (`0..23`) octave-normalized inversions (`2–4` voicings), deterministic interval-based Right Hand (`MD`, `1–5`) ergonomic fingering solver, and real **two-hand slash-bass chords** (`MI 5` on `bassKey` `0..11` + complete `MD` upper chord in `[bassKey + 1 .. 23]`).
4. **Unified catalog & search facade (`chordCatalog.ts`):** Overloaded `resolveChordDiagram`, `filterChordLibrary`, standard English chord-notation `searchChordLibrary` (preserving flat spellings like `"Bb"` with `= A#`, resolving case-insensitive dynamic slash chords like `"g/b"` / `"Bb/D"`, and exposing `hiddenSlashMatch`), and instrument-scoped voicing keys (`${instrument}:${canonicalSymbol}`).
5. **Accessible inline SVG diagram primitives:** `InstrumentIcon`, `GuitarChordDiagram` (capo clamp bar, `"Tr. N"` physical frets, global `leftHandedChords` horizontal string mirroring with upright text), `PianoChordDiagram` (2-octave keyboard, non-overlapping `1–5` finger markers, root halo, `MI` rounded-square bass badge, never mirrored), and non-nested `ChordDiagramCard`.

## 2. User Stories

- As a guitarist, I see clear, dual-theme 6-string fretboard diagrams with fingers `1–4`, barres, dynamic capo bars + `"Suena como ..."` readouts, and optional left-handed string mirroring (`1ª → 6ª`) with upright digits and fret labels.
- As a pianist, I see crisp 2-octave `C–B` keyboard diagrams with upright `1–5` fingerings, concentric root halos, distinct Left Hand (`MI 5`) square markers for real slash-bass chords, ascending canonical `#` note names, and inversion labels—never mirrored by left-handed guitar mode.
- As a musician searching chords anywhere in Melodium, typing standard English symbols—including flats (`Bb`), Unicode (`♯`/`♭`), aliases (`Dsus`, `B°`), or lowercase slash chords (`g/b`, `bb/d`)—resolves accurately while preserving my written flat spelling.

## 3. Functional Requirements

- **FR-1 (Scalable `INSTRUMENT_REGISTRY` & pure helpers):**
  - Define pure constants in `shared/constants/instruments.ts`: `INSTRUMENT_IDS` (`['guitar', 'piano']`), `DEFAULT_INSTRUMENT = 'guitar'`, `INSTRUMENT_REGISTRY` (including `modalDescription`), `INSTRUMENT_LIST`, `MAJOR_MUSICAL_KEYS`, `MINOR_MUSICAL_KEYS`, `MUSICAL_KEYS` (24 canonical sharp keys), `ENHARMONIC_ROOT_LABELS`, `SPANISH_NOTE_NAMES`, `SPANISH_FLAT_NOTE_NAMES` (all 7 flats `Db`, `Eb`, `Gb`, `Ab`, `Bb`, `Cb`, `Fb`), `SPANISH_ENHARMONIC_SHARP_NAMES` (`E#`, `B#`), and `CHORD_DIAGRAM_COPY`.
  - Registry entries:
    - `guitar`: `label: 'Guitarra'`, `shortDescription: '6 cuerdas · afinación estándar E-A-D-G-B-E'`, `supportsCapo: true`, `supportsLeftHanded: true`, `diagramAspect: 'portrait'`, `voicingUnitLabel: { singular: 'posición', plural: 'posiciones' }`.
    - `piano`: `label: 'Piano'`, `shortDescription: 'Teclado de 2 octavas · digitación 1–5'`, `supportsCapo: false`, `supportsLeftHanded: false`, `diagramAspect: 'landscape'`, `voicingUnitLabel: { singular: 'inversión', plural: 'inversiones' }`.
  - Expose pure helpers in `shared/utils/instruments.ts`: `formatInstrument(instrument)` and `getInstrumentMetadata(instrument)`.
- **FR-2 (Music theory primitives & `getChordTheoryInfo` in `shared/utils/chordTheory.ts`):**
  - Enrich all `11` canonical `CHORD_QUALITIES` with `theoryIntervals` (strictly aligned 1:1 in harmonic degree order with `formulaLabels`, decoupled from `PIANO_CHORD_INTERVALS` close-voicing geometry so `add9` maps `theoryIntervals: [0, 4, 7, 2]` → `['1', '3', '5', '9']` while piano close voicing stays `[0, 2, 4, 7]`) and Spanish names (`mayor`, `menor`, `séptima dominante`, `mayor 7`, `menor 7`, `suspendido 2`, `suspendido 4`, `disminuido`, `aumentado`, `con novena añadida`, `quinta (power chord)`).
  - Normalize Unicode accidentals (`♯ → #`, `♭ → b`), enharmonic flats (`Bb → A#`, `Db → C#`, `Eb → D#`, `Gb → F#`, `Ab → G#`, `Cb → B`, `Fb → E`, `E# → F`, `B# → C`), and exact quality aliases (`sus → sus4`, `maj → major`, `M → major`, `min → m`, `° → dim`, `+ → aug`, `M7 → maj7`, `min7 → m7`, `(add9) → add9`).
  - `getChordTheoryInfo(rawSymbol)` returns `displaySymbol` (preserving flat spelling), `canonicalSymbol`, `isEnharmonicAlias`, `spanishFullName` (preserving written flat root/bass with `♭`/`#`, e.g., `Bb` → `"Si♭ mayor"`, `G/B` → `"Sol mayor con bajo en Si"`), ordered `intervals`, canonical `#` `notes`, and optional `slashBass` (`displayNote`, `canonicalNote`, `spanishNoteName`, `matchingDegree` distinguishing inversion bass vs external bass).
  - Uses prototype-safe `Object.hasOwn(...)` dictionary lookups so malformed symbols matching `Object.prototype` keys (`"Cconstructor"`, `"CtoString"`) return `null` cleanly instead of throwing.
  - Provide `transposeChordSymbol(symbol, semitones)` accepting case-insensitive root/bass letters and `6/9` extensions (`C6/9` → `D6/9`, `C6/9/G` → `D6/9/A`), validating suffixes against strict chord-suffix grammar so non-chord words (`"bad"`, `"apple"`, `"error"`) and malformed slashes (`"C/G/B"`, `"G/1"`, `"G/"`) return unchanged, guarding non-finite semitones, and always canonicalizing root and optional slash bass into `#` notation (even when `semitones % 12 === 0`).
- **FR-3 (132-chord Guitarra catalog — `shared/utils/guitarChords.ts`):**
  - Discriminated `GuitarChordDefinition` (`instrument: 'guitar'`) covering `12` roots × `11` qualities = `132` canonical chords with `2–3` playable open/CAGED voicings each (`frets`, `fingers`, `barres`, `baseFret`, Spanish `label` including `"Quinta (6ª cuerda)"` / `"Quinta (5ª cuerda)"` for movable power chords).
  - Export `getVoicingMaxFret`, `GUITAR_OPEN_STRINGS_MIDI = [40, 45, 50, 55, 59, 64]`, and `getGuitarVoicingMidiNotes(voicing, capo)` skipping muted `-1` strings and adding `+capo` semitones.
- **FR-4 (132-chord Piano catalog, ergonomic `1–5` fingering & real two-hand slash chords — `shared/utils/pianoChords.ts`):**
  - Discriminated `PianoChordDefinition` (`instrument: 'piano'`) covering `12` roots × `11` qualities = `132` canonical chords on a 2-octave `C–B` keyboard (`0..23`), octave-normalized (`min >= 12 => -12`) so all canonical inversions fit in `0..22` (`2` voicings for `'5'`, `3` for triads, `4` for 4-note chords).
  - Deterministic interval-based Right Hand (`MD`, `1–5`) fingering rules:
    - 2-note `'5'`: `[1, 5]` (`gap1 >= 6`), `[1, 4]` (`gap1 <= 5`).
    - 3-note triads: `[1, 2, 5]` (`gap2 >= 5 && gap1 <= 4`, covering 1st inversion of both major & minor triads), `[1, 4, 5]` (`gap1 >= 5 && gap2 <= 2`), `[1, 3, 5]` otherwise.
    - 4-note chords: `[1, 3, 4, 5]` (`gap1 >= 5 && gap2 <= 2 && gap3 <= 2`), `[1, 2, 4, 5]` (`gap3 <= 2`), `[1, 2, 3, 5]` otherwise.
  - Real two-hand slash-bass resolution (`buildPianoSlashChordDefinition`): when slash bass differs from chord root, places `bassKey = bassSemitone` (`0..11`) at `keys[0]` with `hands[0] = 'left'` and `fingers[0] = 5` (`MI 5`), plus the complete base chord strictly above in `[bassKey + 1 .. 23]` with `hands[1..] = 'right'` and `MD 1–5` fingers; generates 1–2 voicings (`"Bajo en <Nota>"` or `"Bajo en <Nota> (Pos. 1)"` / `"(Pos. 2)"`); `G/G` resolves cleanly to standard `G`.
  - Export `getPianoVoicingMidiNotes(voicing)` (`C3 = 48` anchor for two-hand slash chords; `C4 = 60` anchor for standard right-hand chords).
- **FR-5 (Multi-instrument catalog facade & search — `shared/utils/chordCatalog.ts`):**
  - `CHORD_CATALOG_BY_INSTRUMENT` (`guitar`, `piano`), overloaded `resolveChordDiagram(symbol, instrument)` (Guitar slash fallback `isBaseFallback: true`; Piano real two-hand slash `isBaseFallback: false`; unsupported exotic chords return `{ definition: null, isBaseFallback: false }`), canonicalized `getVoicingStorageKey(instrument, symbol)` (unifying enharmonic/alias spellings such as `Bb` ↔ `A#` and `Dsus` ↔ `Dsus4` while keeping distinct slash chords like `G` vs `G/B` separate), `getVoicingMidiNotes`, `filterChordLibrary`, and `searchChordLibrary`:
    - Strict standard English chord-notation search (never matching Spanish quality words; quality-only queries matching `/^(?:dim|aug|add\d*|sus[24]?|maj\d*|min\d*|m\d*|\d+|°|ø|\+|\/)/i`—including `"dim"`, `"aug"`, `"add9"`, `"sus4"`, `"maj7"`, `"°"`, `"+"`—match via substring across all 12 roots; note-prefixed queries match via symbol `startsWith` while guarding minor queries like `"Am"` from matching `"Amaj7"`, preventing incomplete lowercase `"Cmaj"`/`"Bbmaj"` prefixes from widening to all `C*`/`Bb*` chords, and preventing `"G"`/`"A"`/`"D"` from matching unrelated `*aug`/`*dim`/`*add9` suffixes; preserves uppercase `M` vs lowercase `m` on exact tokens like `CM7` vs `Cm7`).
    - Preserves flat display spelling (`"bb"` → `displaySymbol: 'Bb'`, `equivalentSymbol: 'A#'`).
    - Resolves case-insensitive dynamic slash queries (`"g/b"`, `"bb/d"`, `"F♯m/C♯"`; ignores incomplete `"G/"`; resolves `"G/G"` to non-dynamic `G`, surfacing `hiddenSlashMatch` when excluded only by active `root`/`quality`).
- **FR-6 (Accessible dual-theme inline SVG `GuitarChordDiagram`):**
  - Uniform fixed `viewBox` (`4` fret rows default, `5` only for 5-fret spans), `6` strings with tapered gauges, finger digits `1–4`, rounded barres, `○`/`×` markers, sanitized `capo` (`Number.isFinite(capo) ? Math.max(0, Math.trunc(capo)) : 0`), Spanish `"Tr. N"` physical fret labels (`safeCapo + baseFret`), branded `"Capo N"` clamp bar for `baseFret === 1` with `safeCapo > 0`, and `"Traste alto (> 19)"` cue when `safeCapo + maxFret > 19`.
  - Supports `leftHanded?: boolean`: mirrors string X (`visualCol = 5 - stringIndex`), gauges, open/muted markers, finger dots, and positive-width barres (`Math.min`/`Math.max`) while keeping all text (`1–4`, `"Tr. N"`, `"Capo N"`) upright (never CSS `scaleX(-1)`), exposing `data-left-handed` and appending `", vista para zurdos"` to `<svg role="img">` Spanish `aria-label`.
- **FR-7 (Accessible dual-theme inline SVG `PianoChordDiagram`):**
  - `viewBox="0 0 168 84"` (`14` white keys × `12px`, `10` black keys), never mirrored by `leftHandedChords`.
  - Strictly non-overlapping marker geometry (`12px` pitch): white-key `MD` circle `r = 4.4`, concentric root halo `r = 5.4` (`strokeWidth = 0.9`), white-key `MI` rounded square `9.0 × 9.0` (`rx = 2.2`); black-key `MD` circle `r = 4.0`, root halo `r = 4.9`, `MI` square `8.2 × 8.2` (`rx = 2.0`).
  - Distinguishes root (halo ring + highlighted root note pill) and `MI` slash bass (key-adaptive high-contrast rounded square `5` + `"MI 5 · MD"` cue) via both shape and contrast (WCAG 1.4.1).
  - Ascending canonical `#` note strip, Spanish voicing/inversion label, and complete hand/note/finger Spanish `aria-label`.
- **FR-8 (Platform `ChordDiagramCard` & `InstrumentIcon`):**
  - `InstrumentIcon` dispatches `Guitar` / `Piano` icons by `InstrumentId`.
  - `ChordDiagramCard` dispatches `GuitarChordDiagram` vs `PianoChordDiagram` by `definition.instrument`, defaults `leftHanded` from `usePreferencesStore((s) => s.leftHandedChords)`, suppresses guitar capo UI (`Capo N`, `"Suena como ..."`, `"Traste alto (> 19)"`) on piano, renders calm `"Diagrama no disponible"` fallback when `definition === null`, and enforces strictly **non-nested** sibling `<button>` elements (audio button omitted when `definition === null`; `disabled` scoped strictly to `onInsert`, never blocking `onPlayAudio` or `< 1/N >` voicing cycling).

## 4. Non-Functional Requirements

- **Mathematical Verification:** Automated unit suites verify all `132` guitar chords (E-A-D-G-B-E pitch-class invariants), all `132` piano chords + inversions, all `1,452` piano two-hand slash-bass combinations, and `getChordTheoryInfo` across all `12` roots × `11` qualities.
- **Accessibility (WCAG 2.2 AA):** Zero nested interactive controls, non-color-only root/bass/active differentiation (`1.4.1`), descriptive Spanish `<svg role="img">` `aria-label`s, AA contrast across light/dark and all 5 OKLCH accent palettes, zero `jest-axe` violations.
- **Performance & Engineering (`Constitution §3`, `§6`):** Pure zero-dependency TypeScript & inline SVG keeping initial entry bundle `< 200 kB` gzipped and interactive renders within `INP < 200ms` / `CLS < 0.1` (`LCP < 2.5s`); zero React effects; zero imports from `app` or features; `≥ 90%` coverage.

## 5. UI/UX & Canonical Spanish Copy

- **Instrument labels:** `"Guitarra"`, `"Piano"`
- **Guitar capo & fallback:** `"Capo N"`, `"Tr. N"`, `"Suena como <Chord>"`, `"Traste alto (> 19)"`, `"Digitación base"`, `"Diagrama no disponible"` (suppresses `"Suena como ..."` when `definition === null` and the symbol is unparseable)
- **Piano voicing labels:** `"Posición fundamental"`, `"1ª inversión"`, `"2ª inversión"`, `"3ª inversión"`, `"Bajo en <Nota>"`, `"Bajo en <Nota> (Pos. 1)"`, `"Bajo en <Nota> (Pos. 2)"`, `"MI 5 · MD"`
- **Card actions:** `"Escuchar acorde <symbol> (<voicing>)"`, `"Detener audio del acorde <symbol>"`, `"Ver detalles y todas las <posiciones|inversiones> de <symbol>"` (parameterized by `voicingUnitLabel.plural`), `"Posición anterior de <symbol>"` / `"Siguiente posición de <symbol>"` (uniform voicing cycler ARIA labels across instruments), `"Insertar"`

## 6. Acceptance Criteria

- **AC-1:** `INSTRUMENT_REGISTRY`, catalogs, theory helpers, and SVG primitives reside strictly in `app/src/shared/` and are consumed by both `features/chord-sheets` and `features/chord-library` with zero cross-feature imports.
- **AC-2:** All `132` Guitar chords, `132` Piano chords + inversions, and `1,452` Piano slash chords pass automated music-theory & fingering invariant tests.
- **AC-3:** `GuitarChordDiagram` renders capo clamp bars, physical `"Tr. N"` labels, `"Suena como ..."` pills, and mirrors strings/barres accurately under `leftHanded` while keeping all text upright.
- **AC-4:** `PianoChordDiagram` renders crisp non-overlapping `1–5` fingerings, root halo, `MI 5` square bass markers, ascending canonical `#` notes, and complete Spanish ARIA descriptions, unaffected by `leftHandedChords`.
- **AC-5:** `ChordDiagramCard` renders strictly non-nested sibling controls, omits audio on unavailable diagrams (`definition === null`), keeps audio & voicing cycling enabled when `Insertar` is disabled, and passes `jest-axe` with zero violations.

## 7. Edge Cases

- **EC-1:** Flat-spelled chords (`Bb`, `Bb/D`) display `"Bb"`/`"Bb/D"` on cards (`= A#` cue) while rendering canonical `#` piano note strips and Spanish flat names (`"Si♭ mayor"`).
- **EC-2:** All-black-key piano chords (`F#`, `D#m`), adjacent white-key chords (`Cadd9`, `Csus2`, `C/B`), and 5-key slash chords (`A#maj7/B`) fit inside `0..23` with zero marker overlap.
- **EC-3:** Guitar left-handed full barre (`F`) and partial barre (`Bm`) with `capo > 0` render positive-width barres and upright `"Capo N"`/`"Tr. N"` labels.
- **EC-4:** Same-root slash queries (`G/G`, `bb/bb`) resolve to standard `G`/`Bb`; incomplete `"G/"` returns `0` matches cleanly; unsupported exotic chords (`C13b9`) return `definition: null` cleanly.
- **EC-5:** Voicing keys `${instrument}:${canonicalSymbol}` isolate Guitar and Piano voicing positions completely.
- **EC-6:** Prototype-key quality strings (`"Cconstructor"`, `"CtoString"`), malformed slashes (`"C/G/B"`), and non-finite `semitones`/`capo` inputs degrade cleanly without throwing or producing `NaN`/`undefined`.

## 8. Test Plan

- **Unit & invariant suites (Vitest):** `tests/shared/{instruments,chordTheory,guitarChords,pianoChords,chordCatalog}.test.ts` (exhaustive verification of all `132` guitar chords, `132` piano chords + inversions, `1,452` piano slash chords, 12×11 theory formulas, flat-preserving search, and `getVoicingStorageKey` isolation) plus `tests/shared/{GuitarChordDiagram,PianoChordDiagram}.test.tsx` (`≥ 90%` coverage).
- **Accessibility (`jest-axe`):** Zero violations across `GuitarChordDiagram` (capo + left-handed + barres), `PianoChordDiagram` (root halo + `MI 5` slash bass), and `ChordDiagramCard` (non-nested sibling controls).
- **E2E (Playwright):** Verified indirectly across `tests/e2e/chord-library.spec.ts` and `tests/e2e/chord-sheets.spec.ts`.

## 9. Out of Scope

- Instruments beyond Guitarra and Piano (`ukulele`, `bass`, etc. — plug into `INSTRUMENT_REGISTRY` in future specs).
- Two-hand grand-staff / 88-key notation or left-hand piano inversion toggles.
- Web Audio sound generation (owned by [`chord-audio`](../chord-audio/spec.md)).
