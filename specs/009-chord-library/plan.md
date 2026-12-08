# Plan — 009 Multi-Instrument Chord Library (`Biblioteca de acordes`) & Shared Chord Audio

## 1. Architecture & Boundaries

- Strictly `app → features → shared`; **zero cross-feature imports**; **zero React effects** (`useEffect`, `useLayoutEffect`, `useInsertionEffect`, `useEffectEvent`); **zero new npm dependencies** (Web Audio API is native browser standard; `nuqs`, `zustand`, `lucide-react`, `sonner`, and `shadcn/ui` primitives `Dialog`, `Select`, `Switch`, `Input`, `Badge`, `Button`, `Tooltip`, `Separator` are already installed).
- Clean acyclic shared music architecture promoted to `app/src/shared/` (strictly honoring `react-shared`: pure constants in `constants/`, pure helpers/engines in `utils/`, shared hooks in `hooks/`, platform SVG UI primitives in `components/ui/`, and **every promoted module actively consumed by both `chord-library` and `chord-sheets`**):
  ```text
  shared/types/music.type.ts
        ▲
  shared/interfaces/chordDiagram.interface.ts
        ▲
  shared/constants/instruments.ts  (pure data tables: INSTRUMENT_REGISTRY, INSTRUMENT_LIST, note maps, CHORD_DIAGRAM_COPY)
        ▲
  shared/utils/instruments.ts      (pure helpers: formatInstrument, getInstrumentMetadata)
        ▲
  shared/utils/chordTheory.ts      (11 qualities with theoryIntervals + formulaLabels + flat-preserving getChordTheoryInfo + transposition)
        ▲
        ├── shared/utils/guitarChords.ts  (132 EADGBE voicings + getGuitarVoicingMidiNotes)
        └── shared/utils/pianoChords.ts   (132 2-octave voicings + slash builder + getPianoVoicingMidiNotes)
                  ▲
                  ├── shared/utils/chordCatalog.ts  (multi-instrument registry, resolveChordDiagram, flat-preserving & slash searchChordLibrary, getVoicingMidiNotes)
                  └── shared/utils/chordAudio.ts    (Web Audio API guitar/piano strum & arpeggio synth + visibilitychange stop + external store)
                            ▲
  shared/hooks/useChordAudio.ts     (useSyncExternalStore wrapper + unsupported-audio Sonner toast)
                            ▲
  shared/components/ui/{InstrumentIcon, GuitarChordDiagram, PianoChordDiagram, ChordDiagramCard}.tsx
  ```
- Isolated feature `app/src/features/chord-library/` exports **only** `{ chordLibraryRoutes }` from `index.ts`.
- `app/src/features/chord-sheets/` migrates its imports to `@/shared/...`, wires `useChordAudio` into `UsedChordsPanel`, `ChordLibraryPanel`, and `ChordDiagramModal` (capo-aware, omitting unavailable diagrams, stopping on transpose/capo/instrument change/close/unmount), and keeps its public API (`export { chordSheetsRoutes }`) unchanged.
- `app/src/features/home/` adds a pure route `<Link to="/chord-library">` with zero imports from `features/chord-library`.
- `app/src/features/settings/components/SettingsMusicalPreview.tsx` (`Spec 007 FR-7`) intentionally remains self-contained.
- **Zero Firestore schema or security-rule changes** (`leftHandedChords` is already synced and validated under Spec `007`).

## 2. Shared Promotion Gate Record (`react-shared`)

Every promoted module satisfies all 3 promotion gate criteria: (1) actively consumed by **2 features** (`chord-sheets` and `chord-library`), (2) domain-agnostic platform musical primitive (zero `ChordSheet` CRUD types or Firebase access), and (3) zero imports from `app` or any feature.

| Promoted Path (`app/src/shared/`) | Former Location | Consumers | Notes |
| :--- | :--- | :--- | :--- |
| `types/music.type.ts` | `features/chord-sheets/types/chordSheet.type.ts` | `chord-sheets`, `chord-library` | Music unions (`InstrumentId`, `MajorMusicalKey`, `ChordQualityId`, `PianoFinger`, `PianoHand`, `ChordPlaybackMode`). |
| `interfaces/chordDiagram.interface.ts` | `features/chord-sheets/interfaces/chordDiagram.interface.ts` | `chord-sheets`, `chord-library` | Adds `InstrumentMetadata`, `ChordTheoryInterval`, `ChordTheoryInfo`, `ChordLibraryCardItem`, `ChordLibrarySearchResult`. (`UsedChordItem` remains in `chord-sheets`.) |
| `constants/instruments.ts` | Split from `chordSheetConstants.ts` | `chord-sheets`, `chord-library` | Pure constants only: `INSTRUMENT_REGISTRY`, `INSTRUMENT_LIST`, `INSTRUMENT_IDS`, `DEFAULT_INSTRUMENT`, note/enharmonic/Spanish maps, `CHORD_DIAGRAM_COPY`. |
| `utils/instruments.ts` | Split from `formatChordSheet.ts` | `chord-sheets`, `chord-library` | Pure helper functions: `formatInstrument`, `getInstrumentMetadata`. |
| `utils/chordTheory.ts` | `features/chord-sheets/utils/chordTheory.ts` | `chord-sheets`, `chord-library` | Adds `theoryIntervals` (separate from piano close voicings so `add9` maps `[0, 4, 7, 2]` → `['1', '3', '5', '9']`), Spanish chord names, and flat-preserving `getChordTheoryInfo`. |
| `utils/guitarChords.ts` | `features/chord-sheets/utils/guitarChords.ts` | `chord-sheets`, `chord-library` | Adds `GUITAR_OPEN_STRINGS_MIDI` and `getGuitarVoicingMidiNotes(voicing, capo)`. |
| `utils/pianoChords.ts` | `features/chord-sheets/utils/pianoChords.ts` | `chord-sheets`, `chord-library` | Adds `getPianoVoicingMidiNotes(voicing)`. |
| `utils/chordCatalog.ts` | `features/chord-sheets/utils/chordCatalog.ts` | `chord-sheets`, `chord-library` | Adds `getVoicingMidiNotes` and standard English flat-preserving + case-insensitive slash `searchChordLibrary` (including `hiddenSlashMatch`). |
| `utils/chordAudio.ts` | *(New)* | `chord-sheets`, `chord-library` | Native Web Audio API strum/arpeggio synth (`await resume()` token-guarded, `visibilitychange` stop, `15ms` fade, RMS gain `<= 0.35`, external store). |
| `hooks/useChordAudio.ts` | *(New)* | `chord-sheets`, `chord-library` | `useSyncExternalStore` wrapper + deduplicated unsupported-audio Sonner toast. |
| `components/ui/InstrumentIcon.tsx` | `features/chord-sheets/components/common/InstrumentIcon.tsx` | `chord-sheets`, `chord-library` | Platform musical icon dispatcher by `InstrumentId`. |
| `components/ui/GuitarChordDiagram.tsx` | `features/chord-sheets/components/chords/GuitarChordDiagram.tsx` | `chord-sheets`, `chord-library` | Platform inline SVG 6-string guitar fretboard. |
| `components/ui/PianoChordDiagram.tsx` | `features/chord-sheets/components/chords/PianoChordDiagram.tsx` | `chord-sheets`, `chord-library` | Platform inline SVG 2-octave piano keyboard. |
| `components/ui/ChordDiagramCard.tsx` | `features/chord-sheets/components/chords/ChordDiagramCard.tsx` | `chord-sheets`, `chord-library` | Platform chord card (consumes `shared/stores/preferences.store.ts` for default `leftHanded`; adds non-nested `onInspect`, `onPlayAudio`, `isPlaying`, `showVoicingLabel`, `badgeText`, `equivalentSymbol`; omits audio button when `definition === null`; scopes `disabled` strictly to `Insertar`). |

## 3. File Layout

### Specs & Traceability
- `specs/009-chord-library/{spec.md, plan.md, task.md}` — [NEW / UPDATED `v1.3.0`] formal specification, technical plan, and task breakdown.
- `specs/README.md` — [MODIFY] register `009-chord-library`.
- `specs/002-home-mvp/spec.md`, `specs/003-chord-sheets-mvp/spec.md`, `specs/004-portal-sidebar/spec.md`, `specs/006-chord-sheet-detail/spec.md`, `specs/007-configuration/spec.md`, `specs/008-piano-instrument/spec.md` — [MODIFY] complete lockstep amendment notes referencing Spec `009-chord-library` (`Constitution §4`).

### Shared Music Engine, Audio, Hooks & Diagrams (`app/src/shared/`)
- `types/music.type.ts` — [NEW] promoted music primitive unions.
- `interfaces/chordDiagram.interface.ts` — [NEW] promoted & enriched chord/instrument/theory contracts.
- `constants/instruments.ts` — [NEW] pure constants (`INSTRUMENT_REGISTRY`, `INSTRUMENT_LIST`, note/Spanish/enharmonic maps, `CHORD_DIAGRAM_COPY`).
- `utils/instruments.ts` — [NEW] pure helpers (`formatInstrument`, `getInstrumentMetadata`).
- `utils/chordTheory.ts` — [NEW] promoted theory primitives + `theoryIntervals` + flat-preserving `getChordTheoryInfo`.
- `utils/guitarChords.ts` — [NEW] promoted 132-chord guitar catalog + `getGuitarVoicingMidiNotes`.
- `utils/pianoChords.ts` — [NEW] promoted 132-chord piano catalog + slash builder + `getPianoVoicingMidiNotes`.
- `utils/chordCatalog.ts` — [NEW] promoted facade + `getVoicingMidiNotes` + flat-preserving/slash `searchChordLibrary`.
- `utils/chordAudio.ts` — [NEW] Web Audio API guitar/piano chord & arpeggio synth + `visibilitychange` listener + external store.
- `hooks/useChordAudio.ts` — [NEW] `useSyncExternalStore` hook wrapping `chordAudio.ts` + unsupported-audio Sonner toast.
- `components/ui/InstrumentIcon.tsx` — [NEW] promoted instrument icon dispatcher.
- `components/ui/GuitarChordDiagram.tsx` — [NEW] promoted inline SVG guitar fretboard.
- `components/ui/PianoChordDiagram.tsx` — [NEW] promoted inline SVG 2-octave piano keyboard.
- `components/ui/ChordDiagramCard.tsx` — [NEW] promoted chord card with non-nested inspect, audio (omitted when `definition === null`, never blocked by `Insertar`'s `disabled`), voicing label, equivalence cue, and badge slots.

### Chord Sheets Migration & Audio Integration (`app/src/features/chord-sheets/`)
- [DELETE] Promoted internal files (`interfaces/chordDiagram.interface.ts`, `utils/{chordTheory,guitarChords,pianoChords,chordCatalog}.ts`, `components/common/InstrumentIcon.tsx`, `components/chords/{GuitarChordDiagram,PianoChordDiagram,ChordDiagramCard}.tsx`).
- [MODIFY] Update `types/chordSheet.type.ts`, `interfaces/chordSheet.interface.ts` (keep `UsedChordItem`), `utils/{chordSheetConstants,formatChordSheet,extractUsedChords,chordSheetContent,detectMusicalKey}.ts`, `apis/services/chordSheet.service.ts`, and chord/editor/detail/list components to consume `@/shared/...`.
- [MODIFY] Wire `useChordAudio` onto `UsedChordsPanel.tsx`, `ChordLibraryPanel.tsx`, and `ChordDiagramModal.tsx` (passing `effectiveCapo` for real Guitar sounding pitch), stopping audio cleanly on modal close, instrument switch, capo change, transpose change, and unmount via stable React 19 ref-callback cleanup on `ChordSheetDetailPage.tsx` and `ChordSheetForm.tsx` (leaving `ChordPreviewHoverCard.tsx` pure hover-only).

### New Feature: Chord Library (`app/src/features/chord-library/`)
- `index.ts` — [NEW] public barrel exporting ONLY `{ chordLibraryRoutes }`.
- `routes/chordLibrary.routes.tsx` — [NEW] lazy `/chord-library` route tree + `RouteErrorBoundary`.
- `layouts/ChordLibraryLayout.tsx` — [NEW] owns `<Suspense>` with accessible Spanish fallback.
- `utils/chordLibraryConstants.ts` — [NEW] route path `/chord-library`, batch size (`24`), and Spanish UI copy.
- `hooks/useChordLibraryFilters.ts` — [NEW] `nuqs` URL-synced filters (`replace`) + `?chord=` (`push` with `location.key`-verified `window.history.back()` vs `replace` close).
- `components/InstrumentSelector.tsx` — [NEW] scalable CSS scroll-snap segmented selector driven by `INSTRUMENT_LIST`.
- `components/ChordLibraryToolbar.tsx` — [NEW] translucent filter bar (`data-slot="chord-library-toolbar"`) with standard English chord search, quality select, 12-root chromatic pill group, live count, and `Limpiar filtros`.
- `components/ChordLibraryGrid.tsx` — [NEW] aspect-aware responsive grid, flat-preserving cards (`= A#`), dynamic slash-chord handling (`hiddenSlashMatch` recovery), `Mostrar más` pagination, and empty state.
- `components/ChordTheoryStrip.tsx` — [NEW] canonical notes (root & slash bass role badges) and musical interval formula (`1 – 3 – 5`) strip.
- `components/ChordInstrumentComparison.tsx` — [NEW] side-by-side chord comparison across every instrument in `INSTRUMENT_LIST` synchronized with `voicingByKey`.
- `components/ChordDetailDialog.tsx` — [NEW] accessible sticky-header `Dialog` with flat-preserving title/Spanish name, theory strip, single-instrument header audio (hidden in `Comparar`, synced with active voicing `playId`), synchronized all-voicings grid with strictly non-nested sibling controls (`"Activa"`/`"Usar"` + `Escuchar` + `Arpegio`), contextual `Modo zurdo` switch on Guitarra, `Comparar` view, inner ref-callback `stopChordAudio()` cleanup (covering browser Back `POP`), and deep-link focus fallback.
- `pages/ChordLibraryPage.tsx` — [NEW] main page with stable React 19 ref-callback audio unmount cleanup, contextual `Modo zurdo` header switch, deferred search, shared `voicingByKey`, and keyed detail dialog.

### App Composition, Navigation, Home & Global CSS
- `app/src/routes/protected.router.tsx` — [MODIFY] mount `...chordLibraryRoutes` under `RequireAuth`.
- `app/src/app/layouts/RootLayout.tsx` — [MODIFY] refine `<ScrollRestoration />` key helper (`${pathnameVisitId}:${location.key}`) so same-pathname `POP` transitions preserve scroll offset while cross-pathname transitions always scroll to top `(0, 0)`.
- `app/src/app/constants/navigation.ts` — [MODIFY] add `Biblioteca de acordes` (`/chord-library`, `BookAudio`) to `PORTAL_PRIMARY_NAV_LINKS`.
- `app/src/features/home/types/home.type.ts` — [MODIFY] add `'chord-library'`, `'active'`, and `'book-audio'`.
- `app/src/features/home/utils/homeModules.ts` — [MODIFY] add `HOME_CHORD_LIBRARY_MODULE`.
- `app/src/features/home/components/HomeModuleCard.tsx` — [MODIFY] add `BookAudio` icon mapping and `'active'` non-hero navigable card styling (preserving `signingOut` disabled guard).
- `app/src/features/home/pages/HomePage.tsx` — [MODIFY] render `HOME_CHORD_LIBRARY_MODULE` (`sm:col-span-2 lg:col-span-6`) below the Hero + Account row.
- `app/src/index.css` — [MODIFY] include `[data-slot='chord-library-toolbar']` in `@media (prefers-reduced-transparency: reduce)`.

### Tests (`app/tests/`)
- `tests/shared/{instruments,chordTheory,guitarChords,pianoChords,chordCatalog,chordAudio,useChordAudio}.test.ts(x)` & `tests/shared/{GuitarChordDiagram,PianoChordDiagram}.test.tsx` — [NEW / MIGRATED] exhaustive music theory (`add9` degree alignment, flat Spanish names, slash bass roles), MIDI + capo derivation, flat-preserving & lowercase slash search (including `"m"` non-collision & `CM7` vs `Cm7`), Web Audio synth (`resume()` token guard, `visibilitychange`, anti-clipping, fallback), non-nested card controls (omitted when `definition === null`, unblocked by `Insertar`'s `disabled`), and `jest-axe`.
- `tests/features/chord-library/{ChordLibraryPage,ChordDetailDialog}.test.tsx` — [NEW] full filter matrix, URL sync (`replace` vs session-aware `push`/`history.back()` vs deep-link `replace`), flat search card → flat modal flow, slash search & recovery, contextual left-handed toggle (header + modal + offline), synchronized grid ↔ modal voicing state with non-nested sibling buttons, all-voicings detail, cross-instrument comparison, audio triggers without `aria-live` speech overlap, deep-link focus restoration, and `jest-axe`.
- `tests/app/{PortalSidebar,RootLayout,router}.test.tsx`, `tests/features/home/HomePage.test.tsx`, `tests/features/chord-sheets/**` — [MODIFY] update imports, verify same-pathname `POP` scroll preservation vs cross-pathname scroll-to-top in `RootLayout.test.tsx`, verify `signingOut` parity, cover chord-sheets audio triggers (`UsedChordsPanel`, `ChordLibraryPanel` in `Lectura`, `ChordDiagramModal` with capo, unavailable `[C13b9]` omitting audio, transpose/capo stop), and updated Home/Sidebar assertions.
- `tests/e2e/chord-library.spec.ts` — [NEW] E2E journeys across navigation, filtering, URL reload persistence, flat & lowercase slash search, left-handed toggle, detail modal + Back/Escape history integrity, cross-instrument comparison, audio playback, and `375px` mobile reflow.
- `tests/e2e/{home,portal-navigation,chord-sheets}.spec.ts` — [MODIFY] cover active `Biblioteca de acordes` links and chord-sheets audio triggers.

## 4. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | Route path `/chord-library` inside `RequireAuth` *(approved singular collective exception to `react-routing` plural default, matching `/login`)* | Pairs symmetrically with `/chord-sheets` (`features/chord-library` → `/chord-library`), matches `"Biblioteca de acordes"`, and makes shared URLs (`/chord-library?instrument=piano&chord=G%2FB`) unmistakable. | FR-1, AC-1 |
| D2 | Promote chord engine, registry, `chordAudio.ts`, `useChordAudio.ts`, and SVG diagrams to `app/src/shared/` with active consumption in **both** `chord-library` and `chord-sheets` | Strictly satisfies all 3 `react-shared` promotion gate rules (`≥ 2` active feature consumers, platform musical primitives, zero feature imports) and enforces zero cross-feature imports (`react-architecture`). Pure helpers live in `shared/utils/instruments.ts` separate from pure constants in `shared/constants/instruments.ts`. | FR-2, FR-8, AC-9 |
| D3 | Metadata-driven `INSTRUMENT_REGISTRY` (`supportsLeftHanded`, `supportsCapo`, `diagramAspect`, `voicingUnitLabel`) + CSS-scalable `InstrumentSelector` | Eliminates hardcoded instrument checks and avoids dead/untestable `> 4` `<Select>` branches while letting future instruments plug into grid density, toggles, and comparison views automatically. | FR-2, FR-3, FR-5 |
| D4 | Strictly non-nested sibling controls in both `ChordDiagramCard` and `ChordDetailDialog` voicing tiles; `disabled` scoped only to `Insertar`; omit audio button when `definition === null` | Prevents invalid nested `<button>` markup (`axe-core` `nested-interactive`), preserves audio playback in Editor `Lectura` mode, avoids broken audio triggers on unsupported chords (`[C13b9]`), and maintains logical Tab order. | FR-5, FR-7, FR-8, EC-8, EC-10 |
| D5 | Split `nuqs` history semantics (`replace` for filters; `push` for `?chord=`) + `location.key`-verified close (`history.back()` vs `replace`) + `RootLayout` `${pathnameVisitId}:${location.key}` scroll restoration | Lets browser/mobile **Back** close the modal naturally while preserving exact grid scroll position, avoids stale boolean refs after Back → Forward, leaves zero duplicate/ghost history entries, and never kicks deep-link visitors out of Melodium. | FR-1, FR-4, FR-7, EC-4 |
| D6 | Standard English chord-notation search (flats, aliases, `m`/`M` preservation, case-insensitive dynamic slash chords with `hiddenSlashMatch`, flat-preserving grid cards) | Eliminates Spanish-word substring collisions (`"m"` vs `"mayor"`), ensures mobile lowercase `"g/b"` and flat `"Bb"` queries work intuitively from grid card straight into `ChordDetailDialog` (`"Bb"` · `"Si♭ mayor"`), and keeps search identical across `/chord-library` and Editor `ChordLibraryPanel`. | FR-4, AC-3, AC-4, EC-2, EC-3 |
| D7 | Separate `theoryIntervals` (`add9: [0, 4, 7, 2]` → `['1', '3', '5', '9']`) from `PIANO_CHORD_INTERVALS` (`add9: [0, 2, 4, 7]`) + flat-preserving Spanish titles | Prevents degree-label mismatch on `add9` and respects the musician's written flat spelling in titles/Spanish names while keeping Melodium's canonical `#` diagrams consistent. | FR-6, AC-6 |
| D8 | Shared `voicingByKey` across grid, single-instrument modal (`"Activa"` highlight), and `Comparar` + contextual modal `Modo zurdo` switch on Guitarra + synced `playId` | Gives seamless continuity when inspecting or comparing a chosen voicing, synchronizes header/tile `"Detener"` states unambiguously (hiding header audio in `Comparar`), and lets users arriving from Piano flip guitar orientation inside the modal. | FR-7, AC-5, AC-6, AC-7, EC-5 |
| D9 | Zero-dependency Web Audio API synth with `await resume()` monotonic token guard, RMS gain ceiling (`<= 0.35`), `15ms` anti-click stop, `visibilitychange` + transpose/capo teardown, and silent `aria-pressed` | Guarantees reliable playback on desktop & iOS Safari, zero clipping, honest capo-shifted guitar audio in `chord-sheets`, and accessible screen-reader harmony. | FR-8, AC-8, EC-6, EC-7, EC-8, EC-10 |
| D10 | Zero-`useEffect` audio & modal lifecycle (`useSyncExternalStore`, stable `useCallback` React 19 ref-callback unmount cleanup on both page root AND `ChordDetailDialog` inner body, keyed modal inner body, module-level `visibilitychange`) | Complies 100% with Melodium's `react-effects` zero-effect policy with deterministic teardown on route unmount, `X`/`Escape`, browser Back `POP`, or tab switch. | FR-7, FR-8, FR-10, EC-7 |
| D11 | Chromatic 24-card incremental batching + `useDeferredValue` without virtualization *(documented zero-dependency choice vs `react-performance` `> 100` guideline)* | Keeps initial DOM light (`24` SVGs) for fast LCP and `< 200ms` INP without introducing `@tanstack/react-virtual`; resets to `24` on instrument change or `Limpiar filtros`. | FR-5, §4, EC-13 |
| D12 | Full-width `active` card placement on `HomePage` (`sm:col-span-2 lg:col-span-6`) | Highlights **Biblioteca de acordes** as a live module without competing with the Hero gradient (`Hojas de acordes`), preserves exact 2×2 symmetry for the 4 upcoming cards, and inherits `signingOut` disabled guards. | FR-1, AC-1, EC-14 |
