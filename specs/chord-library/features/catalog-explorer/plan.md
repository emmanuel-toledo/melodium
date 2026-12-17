# Plan — Multi-Instrument Chord Catalog Explorer

**Module:** [`chord-library`](../../module.md)
**Feature:** `catalog-explorer`
**Spec:** [`spec.md`](./spec.md)

---

## 1. Architecture & Boundaries

- Isolated feature `app/src/features/chord-library/` exporting only `{ chordLibraryRoutes }` from `index.ts`.
- Consumes shared `@/shared/*` (`INSTRUMENT_LIST`, `getInstrumentMetadata`, `searchChordLibrary`, `getVoicingStorageKey`, `useChordAudio`, `usePreferencesStore`, `ChordDiagramCard`, `InstrumentIcon`, `RouteErrorBoundary`, `shadcn/ui`) with zero imports from `features/chord-sheets` or `features/settings` and zero `useEffect`.

## 2. File Layout

### Chord Library Explorer (`app/src/features/chord-library/`)
- `index.ts` — Minimal public barrel exporting `{ chordLibraryRoutes }`.
- `routes/chordLibrary.routes.tsx` — Lazy `/chord-library` route tree + `RouteErrorBoundary`.
- `layouts/ChordLibraryLayout.tsx` — Owns `<Suspense>` fallback (`"Cargando biblioteca de acordes…"`).
- `utils/chordLibraryConstants.ts` — Route path, `CHORD_LIBRARY_BATCH_SIZE = 24`, Spanish UI copy.
- `hooks/useChordLibraryFilters.ts` — `nuqs` URL sync for `instrument`, `q` (200ms debounced), `root`, `quality` (`history: 'replace'`, `clearOnDefault: true`, `shallow: false`) plus React Router `navigate` (`replace: false`, `preventScrollReset: true`, `pushedFromState`) for `?chord=` (replaces in-place when clearing a pre-existing invalid `?chord=`).
- `components/InstrumentSelector.tsx` — Registry-driven horizontal scroll-snap segmented selector.
- `components/ChordLibraryToolbar.tsx` — Translucent filter bar (`data-slot="chord-library-toolbar"`) with English chord search, quality select, 12-root chromatic pills, live counter, and `"Limpiar filtros"`.
- `components/ChordLibraryGrid.tsx` — Aspect-aware responsive grid (`portrait` vs `landscape`), flat-preserving cards (`= A#`), dynamic slash cards + `hiddenSlashMatch` 1-click recovery, 24-card pagination, and empty state.
- `pages/ChordLibraryPage.tsx` — Composes header + contextual Guitarra `Modo zurdo` switch, `InstrumentSelector`, `ChordLibraryToolbar`, `ChordLibraryGrid`, `ChordDetailDialog`, shared `voicingByKey`, and React 19 ref-callback audio unmount cleanup.

### Tests (`app/tests/`)
- `app/tests/features/chord-library/ChordLibraryPage.test.tsx`
- `app/tests/e2e/chord-library.spec.ts`

## 3. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | Route `/chord-library` under `RequireAuth` driven by shared `INSTRUMENT_REGISTRY` | Keeps URLs clean and lets future instruments automatically drive selector options, grid aspect ratio, and capability toggles. | FR-1, FR-2 |
| D2 | Chromatic 24-card incremental batching + `useDeferredValue` without list virtualization | Keeps initial SVG DOM light (`INP < 200ms`, zero extra npm dependencies) while resetting cleanly on instrument change or filter reset. | FR-4, EC-3 |
| D3 | Contextual `Modo zurdo` switch gated strictly by `supportsLeftHanded === true` | Avoids misleading Piano users while syncing Guitarra preference globally via `usePreferencesStore`. | FR-2, AC-5 |
| D4 | Stable React 19 ref-callback `stopChordAudio()` on page root | Guarantees instant audio teardown on route unmount with zero `useEffect`. | FR-1 |

## 4. Verification Strategy

- `cd app && pnpm typecheck && pnpm lint`
- `cd app && pnpm exec vitest run --coverage tests/features/chord-library/ChordLibraryPage.test.tsx`
- `cd app && pnpm build`
- `cd app && pnpm e2e tests/e2e/chord-library.spec.ts`
