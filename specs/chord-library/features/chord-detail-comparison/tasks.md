# Tasks — Chord Detail Modal, Theory & Cross-Instrument Comparison

**Module:** [`chord-library`](../../module.md)
**Feature:** `chord-detail-comparison`
**Spec:** [`spec.md`](./spec.md)
**Plan:** [`plan.md`](./plan.md)

---

## Phase 1 — `?chord=` History & Music Theory Strip
- [x] **T1.1** Extend `hooks/useChordLibraryFilters.ts` with `?chord=` via React Router `navigate` (`replace: false, preventScrollReset: true`) and `pushedFromState` (`{ fromKey, chord }`) choosing `navigate(-1)` for in-session closes vs `navigate(..., { replace: true, preventScrollReset: true })` for external deep-links.  
  Refs: FR-1, AC-5, EC-2 (D1). Done when: Back, `Escape`, `X`, and deep-link close behave without ghost history entries or external navigation.
- [x] **T1.2** Create `components/ChordTheoryStrip.tsx` displaying canonical `#` note chips (non-color-only `"Raíz"` highlight + `"Bajo en <Nota> (<intervalo> del acorde)"` / `"Bajo en <Nota> (bajo externo)"` slash classification) and musical interval formulas (`sr-only sm:not-sr-only`) powered by `getChordTheoryInfo`.  
  Refs: FR-3, AC-1. Done when: `add9` (`1, 3, 5, 9`), flats (`Bb`), and slash chords (`G/B`, `Am/G`) render accurately.

## Phase 2 — All-Voicings Modal & Cross-Instrument Comparison
- [x] **T2.1** Create `components/ChordInstrumentComparison.tsx` rendering all registered instruments from `INSTRUMENT_LIST` side-by-side with synchronized `voicingByKey`, `< 1/N >` voicing cyclers, and independent `"Escuchar"` / `"Arpegio"` controls.  
  Refs: FR-5, AC-3. Done when: Guitarra and Piano compare cleanly (including slash chords) and scale automatically with `INSTRUMENT_LIST`.
- [x] **T2.2** Create `components/ChordDetailDialog.tsx` (sticky header, `.studio-scroll` body, keyed inner content, flat-preserving title/Spanish name + `"Equivale a ..."`, local view switcher, contextual Guitarra `Modo zurdo` switch, simultaneous all-voicings grid with non-nested sibling selection and per-tile audio controls, inner ref-callback `stopChordAudio()` cleanup covering browser Back `POP`, and `<main>` deep-link focus fallback).  
  Refs: FR-1..FR-6, AC-1..AC-5 (D2..D4). Done when: `ChordDetailDialog.test.tsx` passes with zero `useEffect` and zero `jest-axe` violations.

## Phase 3 — Automated Tests, Quality Gates & Sign-Off
- [x] **T3.1** Verify full unit, accessibility, and Playwright E2E coverage in `tests/features/chord-library/ChordDetailDialog.test.tsx` and `tests/e2e/chord-library.spec.ts` (flat deep-links, Back/Escape history integrity, voicing sync, `Comparar`, strum/arpeggio audio teardown, `320px` sticky header).  
  Refs: AC-1..AC-5, EC-1..EC-4. Done when: `pnpm test:coverage` (≥ 90%), `pnpm e2e tests/e2e/chord-library.spec.ts`, `pnpm typecheck`, `pnpm lint`, and `pnpm build` pass 100%.
- [ ] **T3.2** Record explicit user sign-off on `chord-library/chord-detail-comparison` to promote status from `Implemented` to `Done`.  
  Refs: Constitution §4. Done when: user signs off and status is updated in `spec.md` and `specs/README.md`.
