# Tasks — Multi-Instrument Chord Catalog Explorer

**Module:** [`chord-library`](../../module.md)
**Feature:** `catalog-explorer`
**Spec:** [`spec.md`](./spec.md)
**Plan:** [`plan.md`](./plan.md)

---

## Phase 1 — Feature Scaffold, Routing & URL Filters
- [x] **T1.1** Create `app/src/features/chord-library/index.ts` (exporting only `{ chordLibraryRoutes }`), `routes/chordLibrary.routes.tsx` (lazy `/chord-library` + `RouteErrorBoundary`), `layouts/ChordLibraryLayout.tsx`, `utils/chordLibraryConstants.ts`, and mount `chordLibraryRoutes` in `app/src/routes/protected.router.tsx`.  
  Refs: FR-1 (D1). Done when: `/chord-library` is protected by `RequireAuth` and lazy-loaded.
- [x] **T1.2** Implement `hooks/useChordLibraryFilters.ts` synchronizing `instrument`, `q` (debounced `200ms`), `root`, and `quality` via `nuqs` (`history: 'replace'`, `clearOnDefault: true`, invalid param fallbacks).  
  Refs: FR-3, EC-1. Done when: URL filter persistence and reset work cleanly across reloads.

## Phase 2 — Explorer UI Components & `ChordLibraryPage`
- [x] **T2.1** Create `components/InstrumentSelector.tsx` (registry-driven CSS scroll-snap selector with non-color-only active bar), `components/ChordLibraryToolbar.tsx` (`data-slot="chord-library-toolbar"`, standard English chord search, quality select, 12-root chromatic pills, live counter, `"Limpiar filtros"`), and `components/ChordLibraryGrid.tsx` (aspect-driven columns, flat-preserving `= A#` cards, dynamic slash cards + `hiddenSlashMatch` 1-click recovery, 24-card pagination, empty state).  
  Refs: FR-2..FR-4, AC-2..AC-4 (D1, D2). Done when: all explorer components compile cleanly and pass `jest-axe`.
- [x] **T2.2** Create `pages/ChordLibraryPage.tsx` wiring contextual Guitarra `Modo zurdo` switch (`supportsLeftHanded` + `usePreferencesStore` + polite `role="status"`), `useDeferredValue` search, shared `voicingByKey`, `useChordAudio`, and stable React 19 ref-callback unmount cleanup.  
  Refs: FR-1..FR-4, AC-1, AC-5, AC-6 (D3, D4). Done when: `ChordLibraryPage.test.tsx` passes with zero `useEffect` and zero `jest-axe` violations.

## Phase 3 — Automated Tests, Quality Gates & Sign-Off
- [x] **T3.1** Verify full unit, accessibility, and Playwright E2E coverage in `tests/features/chord-library/ChordLibraryPage.test.tsx` and `tests/e2e/chord-library.spec.ts` (filtering, flat & lowercase slash search + recovery, left-handed toggle sync, audio playback, `375px`/`320px` reflow).  
  Refs: AC-1..AC-6, EC-1..EC-5. Done when: `pnpm test:coverage` (≥ 90%), `pnpm e2e tests/e2e/chord-library.spec.ts`, `pnpm typecheck`, `pnpm lint`, and `pnpm build` pass 100%.
- [ ] **T3.2** Record explicit user sign-off on `chord-library/catalog-explorer` to promote status from `Implemented` to `Done`.  
  Refs: Constitution §4. Done when: user signs off and status is updated in `spec.md` and `specs/README.md`.
