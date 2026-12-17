# Module — `chord-library` (Multi-Instrument Chord Library)

## 1. Overview & Purpose

The `chord-library` module (`app/src/features/chord-library/`) delivers Melodium's standalone **Biblioteca de acordes** at the protected route `/chord-library`. Musicians browse, filter, search, listen to, inspect all voicings/inversions, study music theory intervals, and compare chords side-by-side across all registered instruments (**Guitarra** and **Piano** today, scalable via shared `INSTRUMENT_REGISTRY`).

## 2. Boundaries & Dependencies

- **Layer:** `features` (`app → features → shared`).
- **Public API (`app/src/features/chord-library/index.ts`):**
  - Exports **only** `{ chordLibraryRoutes }` (consumed by `app/src/routes/protected.router.tsx`).
  - All internal components, hooks, layouts, and constants stay strictly private.
- **Allowed imports:** `@/shared/*` (`INSTRUMENT_LIST`, `getInstrumentMetadata`, `chordCatalog`, `chordTheory`, `chordAudio`, `useChordAudio`, `usePreferencesStore`, `GuitarChordDiagram`, `PianoChordDiagram`, `ChordDiagramCard`, `InstrumentIcon`, `RouteErrorBoundary`, `shadcn/ui`) and external libraries (`react-router-dom`, `nuqs`, `lucide-react`).
- **Forbidden:** Zero cross-feature imports (zero coupling to `features/chord-sheets` or `features/settings`); zero React effects (`useEffect`); zero Firestore schema or security rule dependencies (contextual left-handed toggle reuses `usePreferencesStore.leftHandedChords`).

## 3. Route & URL-as-Source-of-Truth Contract

- **`/chord-library`** (protected under `RequireAuth`, lazy-loaded via `chordLibrary.routes.tsx` mounting `RouteErrorBoundary` and `ChordLibraryLayout` owning `<Suspense>` fallback `"Cargando biblioteca de acordes…"`):
  - Renders inside `RootLayout`'s standard authenticated portal shell (`PortalSidebar` + compact header + global footer).
  - URL query params managed inside `hooks/useChordLibraryFilters.ts`:
    - **Filters via `nuqs` (`useQueryStates`, `history: 'replace'`, `clearOnDefault: true`, `shallow: false`):**
      - `instrument`: `'guitar' | 'piano'` (default `'guitar'`; invalid values fall back to `'guitar'`).
      - `q`: string search query (default `''`; `200ms` debounce while typing; immediate clear on `X` / `"Limpiar filtros"`).
      - `root`: `'all' | MajorMusicalKey` (default `'all'`).
      - `quality`: `'all' | ChordQualityId` (default `'all'`).
    - **Inspected chord modal via React Router `navigate` (`replace: false`, `preventScrollReset: true`):**
      - `chord`: raw display symbol read from `URLSearchParams(location.search)` (e.g., `?chord=Am`, `?chord=Bb`, `?chord=G%2FB` / `?chord=G/B`), paired with `pushedFromState` (`{ fromKey, chord }`) choosing `navigate(-1)` for in-session pushes vs `navigate(..., { replace: true, preventScrollReset: true })` for external deep-links, plus `RootLayout`'s `${pathnameVisitId}:${location.key}` scroll preservation.
- **Shared voicing sync contract:** `voicingByKey` (`Record<string, number>` keyed by `getVoicingStorageKey(instrument, canonicalSymbol)`) is owned by `ChordLibraryPage` and shared across the catalog grid, single-instrument modal view, and cross-instrument `Comparar` view.

## 4. Features Index

| Feature | Summary | Status |
| :--- | :--- | :--- |
| [`catalog-explorer`](./features/catalog-explorer/spec.md) | `/chord-library` workspace, registry-driven `InstrumentSelector`, Guitarra contextual `Modo zurdo` switch, URL-synced English chord & slash-chord toolbar, adaptive aspect-aware batched grid, and card audio. | Implemented |
| [`chord-detail-comparison`](./features/chord-detail-comparison/spec.md) | `ChordDetailDialog` (`?chord=` Back/scroll history), `ChordTheoryStrip` (Spanish names, notes, intervals, slash bass role), simultaneous all-voicings view, `ChordInstrumentComparison`, and strum/arpeggio audio. | Implemented |
