# Plan — Multi-Instrument Chord Engine & SVG Diagrams

**Module:** [`shared`](../../module.md)
**Feature:** `chord-engine`
**Spec:** [`spec.md`](./spec.md)

---

## 1. Architecture & Boundaries

Clean acyclic layered pipeline inside `app/src/shared/` (zero imports from `app` or features, zero React effects, zero new npm dependencies):

```text
shared/types/music.type.ts
      ▲
shared/interfaces/chordDiagram.interface.ts
      ▲
shared/constants/instruments.ts   (pure data tables & INSTRUMENT_REGISTRY)
      ▲
shared/utils/instruments.ts       (pure helpers: formatInstrument, getInstrumentMetadata)
      ▲
shared/utils/chordTheory.ts       (11 qualities, theoryIntervals, flat-preserving getChordTheoryInfo, transposeChordSymbol)
      ▲
      ├── shared/utils/guitarChords.ts  (132 E-A-D-G-B-E voicings + getGuitarVoicingMidiNotes)
      └── shared/utils/pianoChords.ts   (132 2-octave inversions + 1–5 MD solver + 2-hand slash builder + getPianoVoicingMidiNotes)
                ▲
                └── shared/utils/chordCatalog.ts  (CHORD_CATALOG_BY_INSTRUMENT, resolveChordDiagram, searchChordLibrary, getVoicingStorageKey)
                          ▲
shared/components/ui/{InstrumentIcon, GuitarChordDiagram, PianoChordDiagram, ChordDiagramCard}.tsx
```

## 2. File Layout

### Types, Interfaces & Constants (`app/src/shared/`)
- `app/src/shared/types/music.type.ts` — `InstrumentId`, `InstrumentDiagramAspect`, `MajorMusicalKey`, `MinorMusicalKey`, `MusicalKey`, `ChordQualityId`, `ChordRootFilter`, `ChordQualityFilter`, `PianoFinger`, `PianoHand`, `ChordPlaybackMode`.
- `app/src/shared/interfaces/chordDiagram.interface.ts` — `InstrumentMetadata`, `ChordQualityOption`, `ChordTheoryInterval`, `ChordTheoryInfo`, `ChordBarre`, `GuitarChordVoicing`, `PianoChordVoicing`, discriminated `GuitarChordDefinition | PianoChordDefinition`, `ResolvedChordDiagram`, `ChordLibraryFilterState`, `ChordLibraryCardItem`, `ChordLibrarySearchResult`.
- `app/src/shared/constants/instruments.ts` — Pure constants: `INSTRUMENT_IDS`, `DEFAULT_INSTRUMENT`, `INSTRUMENT_REGISTRY`, `INSTRUMENT_LIST`, `MAJOR_MUSICAL_KEYS`, `MINOR_MUSICAL_KEYS`, `MUSICAL_KEYS`, `ENHARMONIC_ROOT_LABELS`, `SPANISH_NOTE_NAMES`, `SPANISH_FLAT_NOTE_NAMES`, `SPANISH_ENHARMONIC_SHARP_NAMES`, `CHORD_DIAGRAM_COPY`.

### Pure Music Utilities (`app/src/shared/utils/`)
- `app/src/shared/utils/instruments.ts` — `formatInstrument`, `getInstrumentMetadata`.
- `app/src/shared/utils/chordTheory.ts` — Qualities with `theoryIntervals` + `formulaLabels`, accidental normalization, alias parsing, `transposeChordSymbol`, flat-preserving `getChordTheoryInfo`.
- `app/src/shared/utils/guitarChords.ts` — 132 guitar chords, `getVoicingMaxFret`, `GUITAR_OPEN_STRINGS_MIDI`, `getGuitarVoicingMidiNotes`.
- `app/src/shared/utils/pianoChords.ts` — 132 piano chords (`0..23`), interval-driven `MD` `1–5` fingering solver, `buildPianoSlashChordDefinition` (`MI 5` + complete `MD`), `getPianoVoicingMidiNotes`.
- `app/src/shared/utils/chordCatalog.ts` — `CHORD_CATALOG_BY_INSTRUMENT`, overloaded `resolveChordDiagram`, `filterChordLibrary`, `searchChordLibrary` (flat preservation + slash + `hiddenSlashMatch`), `getVoicingMidiNotes`, `getVoicingStorageKey`.

### SVG UI Primitives (`app/src/shared/components/ui/`)
- `app/src/shared/components/ui/InstrumentIcon.tsx`
- `app/src/shared/components/ui/GuitarChordDiagram.tsx`
- `app/src/shared/components/ui/PianoChordDiagram.tsx`
- `app/src/shared/components/ui/ChordDiagramCard.tsx`

### Tests (`app/tests/shared/`)
- `app/tests/shared/instruments.test.ts`
- `app/tests/shared/chordTheory.test.ts`
- `app/tests/shared/guitarChords.test.ts`
- `app/tests/shared/pianoChords.test.ts`
- `app/tests/shared/chordCatalog.test.ts`
- `app/tests/shared/GuitarChordDiagram.test.tsx`
- `app/tests/shared/PianoChordDiagram.test.tsx`
- `app/tests/shared/InstrumentIcon.test.tsx`

## 3. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | Metadata-driven `INSTRUMENT_REGISTRY` separating constants (`constants/instruments.ts`) from helpers (`utils/instruments.ts`) | Enables future instruments to drive grid density, capo/left-handed capabilities, and voicing labels without hardcoded switches while respecting `react-shared` organization. | FR-1 |
| D2 | Discriminated `ChordDefinition` union (`instrument: 'guitar' \| 'piano'`) | Guarantees compile-time exhaustiveness in `ChordDiagramCard` and audio pitch extraction without unsafe casts. | FR-3, FR-4, FR-8 |
| D3 | Separate `theoryIntervals` (`add9: [0, 4, 7, 2]`) from `PIANO_CHORD_INTERVALS` (`[0, 2, 4, 7]`) | Prevents harmonic degree mismatch (`1, 3, 5, 9`) while preserving ergonomic close-position piano voicings. | FR-2 |
| D4 | Octave-normalized 2-octave (`0..23`) piano keyboard with interval-driven `MD` `1–5` solver and two-hand slash builder (`MI 5` + complete `MD` in `[bassKey+1..23]`) | Guarantees every canonical inversion (`0..22`) and all `1,452` slash chords (`0..23`) fit cleanly with idiomatic fingerings and zero lookup bloat. | FR-4, AC-2, EC-2 |
| D5 | Strictly non-overlapping SVG marker radii (`<= 11.7px` inside `12px` white key) + distinct root halo & `MI` rounded square | Ensures `1–5` digits remain crisp and non-overlapping even on adjacent keys (`Cadd9`, `C/B`, `A#maj7/B`) and satisfies WCAG 1.4.1 non-color-only differentiation. | FR-7, AC-4, EC-2 |
| D6 | Mathematical X-coordinate mirroring + `Math.min`/`Math.max` barre clamping in `GuitarChordDiagram` | Accurately flips string gauges, markers, dots, and full/partial barres for left-handed players without flipping text glyphs (`1–4`, `"Tr. N"`, `"Capo N"`). | FR-6, AC-3, EC-3 |
| D7 | Standard English chord-notation search with flat-preserving cards and non-nested sibling controls in `ChordDiagramCard` | Eliminates Spanish-word false positives, supports lowercase mobile slash queries (`g/b`), and enforces zero `nested-interactive` accessibility violations. | FR-5, FR-8, AC-5 |

## 4. Verification Strategy

- `cd app && pnpm typecheck && pnpm lint`
- `cd app && pnpm exec vitest run --coverage tests/shared/instruments.test.ts tests/shared/chordTheory.test.ts tests/shared/guitarChords.test.ts tests/shared/pianoChords.test.ts tests/shared/chordCatalog.test.ts tests/shared/GuitarChordDiagram.test.tsx tests/shared/PianoChordDiagram.test.tsx`
- `cd app && pnpm build`
