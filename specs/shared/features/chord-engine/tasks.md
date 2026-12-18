# Tasks — Multi-Instrument Chord Engine & SVG Diagrams

**Module:** [`shared`](../../module.md)
**Feature:** `chord-engine`
**Spec:** [`spec.md`](./spec.md)
**Plan:** [`plan.md`](./plan.md)

---

## Phase 1 — Registry, Types & Music Theory Foundation
- [x] **T1.1** Create `app/src/shared/types/music.type.ts`, `app/src/shared/interfaces/chordDiagram.interface.ts`, `app/src/shared/constants/instruments.ts` (`INSTRUMENT_REGISTRY`, `INSTRUMENT_LIST`, 24-key & 7-flat Spanish maps, `CHORD_DIAGRAM_COPY`), and `app/src/shared/utils/instruments.ts` (`formatInstrument`, `getInstrumentMetadata`).  
  Refs: FR-1 (D1). Done when: `tests/shared/instruments.test.ts` passes with 100% coverage.
- [x] **T1.2** Create `app/src/shared/utils/chordTheory.ts` with all `11` chord qualities (`theoryIntervals` decoupled for `add9`, `formulaLabels`, Spanish names), accidental/alias normalization, `transposeChordSymbol`, and flat-preserving `getChordTheoryInfo` (including slash-bass degree classification).  
  Refs: FR-2 (D3). Done when: `tests/shared/chordTheory.test.ts` passes across all 12 roots × 11 qualities, flats, and slash chords.

## Phase 2 — Guitarra & Piano Catalogs + Search Facade
- [x] **T2.1** Implement `app/src/shared/utils/guitarChords.ts` with all `132` canonical Guitarra chords (`2–3` open + movable CAGED voicings), `getVoicingMaxFret`, `GUITAR_OPEN_STRINGS_MIDI`, and capo-aware `getGuitarVoicingMidiNotes`.  
  Refs: FR-3 (D2). Done when: `tests/shared/guitarChords.test.ts` mathematically verifies E-A-D-G-B-E pitch-class invariants across all 132 chords and capo shifts `0–12`.
- [x] **T2.2** Implement `app/src/shared/utils/pianoChords.ts` with all `132` canonical Piano chords (`0..23` octave-normalized inversions), deterministic `MD` `1–5` ergonomic fingering solver, real two-hand slash-bass builder (`MI 5` + complete `MD`), and `getPianoVoicingMidiNotes`.  
  Refs: FR-4, AC-2 (D2, D4). Done when: `tests/shared/pianoChords.test.ts` exhaustively verifies all `132` canonical chords and all `1,452` slash-bass combinations.
- [x] **T2.3** Implement `app/src/shared/utils/chordCatalog.ts` (`CHORD_CATALOG_BY_INSTRUMENT`, overloaded `resolveChordDiagram`, `filterChordLibrary`, English flat-preserving + case-insensitive slash `searchChordLibrary` with `hiddenSlashMatch`, `getVoicingMidiNotes`, `getVoicingStorageKey`).  
  Refs: FR-5, EC-1, EC-4, EC-5 (D7). Done when: `tests/shared/chordCatalog.test.ts` passes 100%.

## Phase 3 — Accessible Dual-Theme SVG Diagram Primitives
- [x] **T3.1** Build `app/src/shared/components/ui/InstrumentIcon.tsx` and `app/src/shared/components/ui/GuitarChordDiagram.tsx` (uniform `viewBox`, fingers `1–4`, barres, dynamic `"Capo N"` clamp bar, Spanish `"Tr. N"` physical frets, `leftHanded` string/gauge/barre mirroring with upright text & `", vista para zurdos"` ARIA).  
  Refs: FR-6, FR-8, AC-3, EC-3 (D6). Done when: `tests/shared/GuitarChordDiagram.test.tsx` passes with zero `jest-axe` violations.
- [x] **T3.2** Build `app/src/shared/components/ui/PianoChordDiagram.tsx` (`viewBox="0 0 168 84"`, non-overlapping `1–5` finger markers, concentric root halo, `MI 5` rounded-square bass badge, ascending canonical `#` note strip, complete hand/finger Spanish ARIA, never mirrored).  
  Refs: FR-7, AC-4, EC-2 (D5). Done when: `tests/shared/PianoChordDiagram.test.tsx` passes across all-black-key (`F#`), adjacent (`Cadd9`/`C/B`), and 5-key slash (`A#maj7/B`) chords with zero `jest-axe` violations.
- [x] **T3.3** Build `app/src/shared/components/ui/ChordDiagramCard.tsx` dispatching by `definition.instrument`, reading default `leftHanded` from `usePreferencesStore`, suppressing guitar capo UI on piano, omitting audio when `definition === null`, scoping `disabled` strictly to `onInsert`, and keeping all interactive controls strictly non-nested.  
  Refs: FR-8, AC-5 (D7). Done when: unit and `jest-axe` checks pass across both Guitarra and Piano cards.

## Phase 4 — Shared Promotion Verification & Sign-Off
- [x] **T4.1** Verify all promoted modules reside under `app/src/shared/`, are consumed cleanly by both `features/chord-sheets` and `features/chord-library` with zero cross-feature imports, and pass `pnpm typecheck`, `pnpm lint`, `pnpm test:coverage` (≥ 90%), and `pnpm build`.  
  Refs: AC-1, Constitution §3–§5. Done when: all automated gates pass.
- [ ] **T4.2** Record explicit user sign-off on `shared/chord-engine` to promote status from `Implemented` to `Done`.  
  Refs: Constitution §4. Done when: user signs off and status is updated in `spec.md`, `specs/shared/module.md`, and `specs/README.md`.
