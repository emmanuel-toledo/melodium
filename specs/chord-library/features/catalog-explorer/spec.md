# Spec — Multi-Instrument Chord Catalog Explorer

**Module:** [`chord-library`](../../module.md)
**Feature:** `catalog-explorer`
**Status:** Implemented
**Legacy Origin:** `009-chord-library` (`FR-1`, `FR-3`, `FR-4` filters/search, `FR-5`, `FR-9`, `AC-1`..`AC-5`, `EC-1`..`EC-3`, `EC-9`, `EC-11`..`EC-14`)

---

## 1. Overview & Goal

Provide the main catalog browsing and filtering experience of **Biblioteca de acordes** at `/chord-library`:

1. **Registry-driven instrument switching (`InstrumentSelector`):** Switch between `Guitarra` and `Piano` (scaling automatically as instruments join `INSTRUMENT_REGISTRY`) with URL persistence (`?instrument=`) and instrument-isolated voicing state.
2. **Contextual Guitarra left-handed quick toggle:** Surfaces a **Modo zurdo** `Switch` in the library header strictly when `getInstrumentMetadata(instrument).supportsLeftHanded === true`, bound bidirectionally to global `usePreferencesStore.leftHandedChords`.
3. **URL-synced multi-axis filtering & dynamic slash-chord search (`ChordLibraryToolbar`):** Standard English chord-notation search (preserving flat spellings like `Bb` with `= A#`, resolving lowercase mobile slash chords like `g/b` / `bb/d`, offering 1-click `hiddenSlashMatch` recovery), chromatic root pills (`Todas`, `C`..`B`), and 11-quality dropdown (`Todas las cualidades`).
4. **Adaptive aspect-aware batched grid (`ChordLibraryGrid`):** Chromatic ordering (`C`..`B` × quality), `24`-card incremental batching (`"Mostrar más (N)"`), responsive column counts driven by `diagramAspect` (`portrait` vs `landscape`), non-nested card inspect/voicing/audio controls, and calm empty states.

## 2. User Stories

- As an authenticated musician, I can open **Biblioteca de acordes** from `PortalSidebar` or **Inicio** and switch between Guitarra and Piano in one tap with my selection synced in the URL.
- As a left-handed guitarist, I can flip **Modo zurdo** right from the library header and see all guitar fretboards mirror immediately without seeing an irrelevant switch on Piano.
- As a guitarist or pianist looking up chords, I can search by standard chord symbol (including flats like `Bb`, aliases like `Dsus`/`B°`, or slash chords like `g/b`), filter by root and quality, listen to any voicing directly from its card, and reload or share the exact filtered URL.

## 3. Functional Requirements

- **FR-1 (Protected route & page shell):**
  - Lazy-loaded `/chord-library` under `RequireAuth`, `RouteErrorBoundary` (mounted in `chordLibrary.routes.tsx`), and `ChordLibraryLayout` (`<Suspense>` fallback `"Cargando biblioteca de acordes…"`).
  - Page root attaches a stable React 19 ref-callback cleanup (`useCallback(() => () => stopChordAudio(), [])`) so navigating away silences active chord audio with zero `useEffect`.
- **FR-2 (Scalable `InstrumentSelector` & contextual `Modo zurdo` switch):**
  - `InstrumentSelector` (`role="group"`, `aria-label="Instrumento"`) driven dynamically from `INSTRUMENT_LIST`, using CSS `overflow-x-auto snap-x` on narrow mobile viewports and wrapping cleanly on wider screens, with `aria-pressed` and a non-color-only active bottom accent indicator (WCAG 1.4.1).
  - Switching instruments updates `?instrument=` (`history: 'replace'`), resets `visibleCount` to `24` inside the event handler, calls `stopChordAudio()`, preserves active `q`, `root`, and `quality`, and isolates voicings per instrument via `getVoicingStorageKey`.
  - Renders a compact **Modo zurdo** `Switch` (`Hand` icon, visible `<Label>`) in the header **strictly when** `getInstrumentMetadata(instrument).supportsLeftHanded === true` (shown on Guitarra, omitted on Piano), bound to `usePreferencesStore.leftHandedChords` (reusing offline `pendingFields` & Firestore sync) and announcing `"Modo zurdo activado para guitarra"` / `"Modo zurdo desactivado para guitarra"` via polite `role="status"`.
- **FR-3 (URL-synced toolbar & standard English chord search — `ChordLibraryToolbar`):**
  - Translucent toolbar (`data-slot="chord-library-toolbar"`, solid fallback under `prefers-reduced-transparency: reduce`) synced via `nuqs` (`?instrument=&q=&root=&quality=`, `history: 'replace'`, `clearOnDefault: true`, `200ms` debounce on `q`).
  - Search `<Input type="search">` (`placeholder="Buscar acorde (ej. Am, Bb, G/B, Dsus4)…"`, `aria-label="Buscar acorde"`, inline clear `X` button) evaluated via `useDeferredValue` and shared `searchChordLibrary`:
    - Standard English chord notation only (no Spanish-word matching; preserves uppercase `M` vs lowercase `m` on exact tokens like `CM7` vs `Cm7`).
    - Preserves flat display spelling (`"bb"` → `"Bb"` with subtle `= A#` cue).
    - Resolves case-insensitive dynamic slash chords (`g/b`, `am/g`, `bb/d`, `F♯m/C♯`) with `"Bajo invertido"` badge; safely yields `0` on partial `"G/"`; resolves `"G/G"` to `G`; surfaces `hiddenSlashMatch` 1-click recovery (`"Ver <symbol> (limpiar raíz y cualidad)"`) when excluded only by active `root`/`quality`.
  - Quality `<Select>` (`aria-label="Tipo de acorde"`, `"Todas las cualidades"` + 11 qualities).
  - Chromatic root pills (`role="group"`, `aria-label="Filtrar por nota raíz"`, `"Todas"` + `C`..`B`, enharmonic `aria-label` & `title` on sharps like `"A# / Bb"`).
  - Live `role="status"` counter (`"Mostrando 24 de 132 acordes · Guitarra"`, `"12 acordes · Piano"`, `"1 acorde con bajo invertido · Piano"`) + `"Limpiar filtros"` button resetting `q`, `root`, `quality`, and `visibleCount` (`24`) while keeping `instrument`.
- **FR-4 (Adaptive aspect-aware batched grid — `ChordLibraryGrid`):**
  - Maintains chromatic ordering (`C`..`B` outer × quality inner).
  - Adapts grid columns dynamically from `getInstrumentMetadata(instrument).diagramAspect`:
    - `'portrait'` (Guitarra): `grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5`.
    - `'landscape'` (Piano): `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`.
  - Renders batches of `24` cards (`"Mostrar más (N)"`) when unfiltered; renders all matching cards immediately when any filter (`q`, `root`, `quality`) is active.
  - Each shared `ChordDiagramCard` exposes strictly non-nested sibling controls: click-to-listen audio (`Volume2`, `aria-pressed`), inspect stage button opening [`ChordDetailDialog`](../chord-detail-comparison/spec.md), voicing caption on Guitarra, and `< 1/N >` voicing cycler synced with `voicingByKey` (calling `stopChordAudio()` on voicing or filter changes).
  - Empty filter state shows `"No encontramos acordes con esos filtros."` + `"Limpiar filtros"` (plus 1-click `hiddenSlashMatch` button when applicable).

## 4. Non-Functional Requirements

- **Performance (`Constitution §6`):** Lazy route chunk keeping initial entry bundle `< 200 kB` gzipped; `LCP < 2.5s`, `INP < 200ms` via `useDeferredValue` + 24-card batching (zero virtualization dependency), `CLS < 0.1`; zero `useEffect`.
- **Accessibility (WCAG 2.2 AA):** Non-color-only active indicators (`1.4.1`), zero nested interactive controls (`4.1.2`), silent `aria-pressed` audio buttons, `320px` reflow with zero horizontal overflow, AA contrast across all 5 OKLCH accents, zero `jest-axe` violations.
- **Engineering & Language:** Zero cross-feature imports; Spanish UI copy; coverage `≥ 90%`.

## 5. UI/UX & Canonical Spanish Copy

- **Heading & loading:** `"Biblioteca de acordes"`, `"Cargando biblioteca de acordes…"`
- **Controls:** `"Instrumento"`, `"Modo zurdo"`, `"Buscar acorde (ej. Am, Bb, G/B, Dsus4)…"`, `"Tipo de acorde"`, `"Todas las cualidades"`, `"Todas"`, `"Limpiar filtros"`, `"Mostrar más (N)"`
- **Slash & empty states:** `"Bajo invertido"`, `"No encontramos acordes con esos filtros."`, `"Ver <symbol> (limpiar raíz y cualidad)"`
- **Left-handed announcements:** `"Modo zurdo activado para guitarra"` / `"Modo zurdo desactivado para guitarra"`

## 6. Acceptance Criteria

- **AC-1:** Authenticated users open `/chord-library` defaulting to `Guitarra` (`24` of `132` chromatic chords with `"Mostrar más (108)"`); unauthenticated visitors redirect to `/login`.
- **AC-2:** Switching instruments via `InstrumentSelector` updates `?instrument=`, adapts grid density (`portrait` vs `landscape`), resets `visibleCount` to `24`, stops audio, preserves filters, and isolates voicings.
- **AC-3:** Search (`Am`, `Bb`, `Dsus`, `B°`, `CM7` vs `Cm7`), root pills, and quality select update the grid live, show flat cards with `= A#`, persist across reloads, and `"Limpiar filtros"` resets `q`/`root`/`quality`/`visibleCount` while keeping `instrument`.
- **AC-4:** Lowercase/flat/Unicode slash queries (`g/b`, `bb/d`, `F♯m/C♯`) resolve dynamically (`"Bajo invertido"`, Piano two-hand / Guitar `"Digitación base"`), `"G/"` does not crash, `"G/G"` resolves to `G`, and `hiddenSlashMatch` offers 1-click recovery.
- **AC-5:** Contextual **Modo zurdo** switch appears on Guitarra only, syncs bidirectionally with `usePreferencesStore` (even offline), and hides cleanly on Piano.
- **AC-6:** Clicking card audio buttons plays the active voicing via `useChordAudio` and stops cleanly on instrument switch or route leave; zero `jest-axe` violations and zero `320px` overflow.

## 7. Edge Cases

- **EC-1:** Invalid URL params (`?instrument=ukulele&root=Z&quality=invalid`) fall back silently to `'guitar'`, `'all'`, `'all'`.
- **EC-2:** Single-letter `"m"` search matches minor/maj7/m7/dim chords without Spanish `"mayor"` false positives.
- **EC-3:** Expanding Guitarra to `48` cards and switching to Piano or clicking `"Limpiar filtros"` resets `visibleCount` to `24`.
- **EC-4:** Toggling **Modo zurdo** while offline updates `localStorage` immediately and queues `pendingFields` for Firestore sync.
- **EC-5:** While `useSessionStore.signingOut === true`, `PortalSidebar` disables navigation links while `/chord-library`'s read-only catalog controls remain safe local UI until `RequireAuth` redirects to `/login` (with route unmount ref callback silencing active audio).

## 8. Test Plan

- **Unit & integration (Vitest):** `tests/features/chord-library/ChordLibraryPage.test.tsx` (default Guitarra 24/132 batching, `"Mostrar más"`, instrument switching + URL `?instrument=` sync + voicing isolation + audio teardown, English chord/flat/alias/slash search & `hiddenSlashMatch` recovery, contextual Guitarra-only `Modo zurdo` synced with `usePreferencesStore`, `"Limpiar filtros"`, invalid URL param fallback; `≥ 90%` coverage).
- **Accessibility (`jest-axe`):** Zero violations across Guitarra and Piano views, non-nested card controls, and `320px` reflow.
- **E2E (Playwright):** `tests/e2e/chord-library.spec.ts` verifying URL persistence across reload, instrument switch, slash-chord search, Guitarra left-handed sync, and card audio playback.

## 9. Out of Scope

- Chord detail modal, theory strip, all-voicings view, and cross-instrument comparison (owned by [`chord-detail-comparison`](../chord-detail-comparison/spec.md)).
- Spanish-word chord queries, favorite chords, or interactive capo simulator inside `/chord-library`.
