# Spec — Chord Detail Modal, Theory & Cross-Instrument Comparison

**Module:** [`chord-library`](../../module.md)
**Feature:** `chord-detail-comparison`
**Status:** Implemented
**Legacy Origin:** `009-chord-library` (`FR-4` `?chord=` history, `FR-6`, `FR-7`, `FR-8`, `AC-6`..`AC-8`, `EC-4`..`EC-7`, `EC-10`, `EC-11`)

---

## 1. Overview & Goal

Deliver the deep-inspection modal (`ChordDetailDialog`) in `/chord-library` when a musician clicks any chord diagram card or opens a deep-linked `?chord=` URL:

1. **Session-aware URL history & scroll preservation (`?chord=`):** Opening a chord pushes `?chord=<symbol>` so browser/mobile **Back** closes the modal naturally while preserving grid scroll offset, closing via `X`/`Escape`/overlay avoids ghost duplicate history entries, and closing an external deep-link keeps the user inside Melodium with clean focus restoration to `<main>`.
2. **Music theory analysis (`ChordTheoryStrip`):** Preserves flat spelling in title and Spanish name (e.g., `"Bb"` · `"Si♭ mayor"` with `"Equivale a A#"`), displays canonical `#` chord tones (highlighting root and classifying slash bass as chord inversion vs external bass), and renders accurate harmonic interval formulas (`1 – 3 – 5`, `add9` → `1 – 3 – 5 – 9`).
3. **Simultaneous all-voicings view & cross-instrument comparison (`ChordInstrumentComparison`):** Displays every voicing/inversion of the active instrument at once using strictly non-nested sibling controls synchronized with the catalog grid's `voicingByKey`, offers a contextual **Modo zurdo** toggle whenever Guitarra is shown, provides a **`Comparar`** tab comparing all registered instruments side-by-side, and enables **Escuchar** (`strum`) and **Arpegio** (`arpeggio`) Web Audio playback with deterministic teardown on close or browser Back.

## 2. User Stories

- As a musician learning a chord, I can click its diagram (or open a shared `?chord=` link) to view all of its positions or inversions at once, read its Spanish name, notes, and interval formula, and listen to each position as a chord or ascending arpeggio.
- As a multi-instrumentalist, I can switch to **Comparar** inside the modal to inspect Guitarra and Piano voicings side-by-side (including real two-hand slash chords on Piano vs base voicings on Guitarra) without altering the catalog's `?instrument=` filter.
- As a user on desktop or mobile, pressing browser **Back**, `Escape`, or `X` closes the modal cleanly, stops audio immediately, preserves my catalog scroll offset, and leaves no duplicate history entries.

## 3. Functional Requirements

- **FR-1 (URL `?chord=` push history, scroll preservation & deep-link safety):**
  - Read directly from `URLSearchParams(location.search)` inside `useChordLibraryFilters.ts` (decodes both `?chord=G/B` and `?chord=G%2FB`; invalid/blank/unresolvable values keep modal closed cleanly).
  - Clicking a card captures the clicked button via `event.currentTarget` (WebKit/Firefox-macOS safe, stored in `returnFocusToRef`), records `pushedFromState = { fromKey: location.key, chord }`, and pushes `?chord=<symbol>` via React Router `navigate({ pathname, search }, { replace: hasInvalidExistingChord, preventScrollReset: true })` (using `replace: true` if landing from an invalid `?chord=` param so Back/Escape never restores the invalid param while still preserving in-session card focus restoration):
    - `ChordDetailDialog` tracks `prevChordKey = "${isOpen}:${inspectedChordParam}"` so open-to-open chord switches (`?chord=Am → ?chord=G`) resync `lastOpenedInSession` cleanly before `closeChord()` runs: when `lastOpenedInSession && triggerEl?.isConnected`, focuses the exact triggering chord card (`event.preventDefault()`); when closing an external deep-link OR when the card trigger is no longer connected to the DOM (`!triggerEl?.isConnected`), restores focus cleanly to `<main id="main-content">` (never dropping focus to `document.body`).
    - When `isVerifiedInSessionPush` is true, `closeChord()` calls `navigate(-1)` (preserving exact scroll offset via `RootLayout`'s `${pathnameVisitId}:${location.key}`); otherwise calls `navigate({ pathname, searchWithoutChord }, { replace: true, preventScrollReset: true })` so external deep-link visitors are never navigated out of Melodium.
- **FR-2 (Accessible sticky-header modal & local view switcher — `ChordDetailDialog`):**
  - `shadcn/ui` `Dialog` (`max-w-3xl lg:max-w-4xl`) with sticky header + `.studio-scroll` body so close `X` stays reachable on `320px × 568px` viewports.
  - Inner content keyed on `${instrument}:${displaySymbol}` so local tab state resets cleanly to the library's active `instrument` on chord change (zero `useEffect`).
  - Header displays monospace `<DialogTitle>` (`displaySymbol`), optional `"Equivale a <canonical>"` pill when `isEnharmonicAlias === true`, `<DialogDescription>` (`spanishFullName`), segmented view switcher (`role="group"`, `aria-label="Vista del acorde"`: every instrument in `INSTRUMENT_LIST` + **`"Comparar"`** with `ArrowLeftRight` icon — strictly local state, never mutating `?instrument=`), and contextual **Modo zurdo** `Switch` derived dynamically from `INSTRUMENT_REGISTRY` (`activeInstrumentMeta.supportsLeftHanded` / `INSTRUMENT_LIST.some((m) => m.supportsLeftHanded)`), accompanied by an independent modal-scoped `modalLeftHandedAnnouncement` live region (`<p role="status" aria-live="polite" aria-atomic="true" className="sr-only">`, initialized empty `''` per modal open so prior page-header toggles never stale-announce when opening a modal).
  - Web Audio playback controls (**`"Escuchar"`**, **`"Arpegio"`**, toggling to **`"Detener"`**) live strictly inside each voicing tile (single-instrument view) and inside each instrument column (`Comparar` view), never duplicated in the modal header.
- **FR-3 (Music theory strip — `ChordTheoryStrip`):**
  - Displays canonical `#` **Notas** chips (highlighting Root non-color-only with `"Raíz"` cue; classifying distinct slash bass with Spanish interval descriptions like `"Bajo en <Nota> (3ª menor del acorde)"` / `"Bajo en <Nota> (5ª del acorde)"` for chord-tone inversions vs `"Bajo en <Nota> (bajo externo)"` for external bass) alongside **Intervalos** chips (`1`, `b3`, `5`, `9`, etc.) exposing Spanish interval names via `<span className="sr-only sm:not-sr-only">` (no prohibited `aria-label` on `<span>`) powered by `getChordTheoryInfo`.
- **FR-4 (Simultaneous all-voicings grid with non-nested sibling controls):**
  - Displays all voicings/inversions simultaneously (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3` for `portrait`; `grid-cols-1 sm:grid-cols-2` for `landscape`), falling back to `"Diagrama no disponible para este instrumento."` when unresolved.
  - Each `<article>` voicing tile renders voicing label, ordinal (`1 / N`), SVG diagram, and strictly sibling `<button type="button">` controls (zero `nested-interactive`):
    - Selection button (`"Activa"` `aria-pressed="true"` + primary border ring vs `"Usar"` `aria-pressed="false"`), synced bidirectionally with `voicingByKey` in the catalog grid.
    - `"Escuchar"` and `"Arpegio"` buttons using deterministic `playId` (`modal:${modalInstrument}:${canonicalSymbol}:${index}:${mode}`) and marking that voicing `"Activa"` on trigger.
- **FR-5 (Cross-instrument comparison — `ChordInstrumentComparison`):**
  - Resolves inspected chord across every instrument in `INSTRUMENT_LIST` side-by-side (`grid-cols-1 md:grid-cols-2`), each column displaying `<InstrumentIcon />`, instrument label, voicing count badge (`3 posiciones` / `3 inversiones`), `< 1/N >` voicing cycler synced with `voicingByKey`, SVG diagram (showing Guitar `"Digitación base"` beside Piano two-hand `"Bajo en <Nota>"` for slash chords), and independent `"Escuchar"` + `"Arpegio"` triggers.
- **FR-6 (Deterministic audio teardown on close & browser Back `POP`):**
  - Calls `stopChordAudio()` on modal close (`X`, `Escape`, overlay) AND attaches a stable React 19 ref-callback cleanup (`useCallback(() => () => stopChordAudio(), [])`) on the dialog's inner mounted content so URL-driven browser Back `POP` unmounts always silence playback (zero `useEffect`).

## 4. Non-Functional Requirements

- **Performance (`Constitution §6`):** Lazy route chunk keeping initial entry bundle `< 200 kB` gzipped; `LCP < 2.5s`, `INP < 200ms`, `CLS < 0.1`; zero `useEffect`.
- **Accessibility (WCAG 2.2 AA):** Zero nested interactive controls (`4.1.2`), Radix focus trap + `Escape` + focus restoration (including `<main>` fallback on deep-link close), non-color-only root/active indicators (`1.4.1`), silent `aria-pressed` audio triggers, sticky header on `320px`, zero `jest-axe` violations.
- **Engineering & Language:** Zero `useEffect`; zero cross-feature imports; Spanish UI copy; coverage `≥ 90%`.

## 5. UI/UX & Canonical Spanish Copy

- **Modal header & views:** `"Vista del acorde"`, `"Comparar"`, `"Equivale a <canonical>"`, `"Modo zurdo"`, `"Diagrama no disponible para este instrumento."`
- **Audio & selection controls:** `"Escuchar"`, `"Arpegio"`, `"Detener"`, `"Activa"`, `"Usar"`
- **Theory strip:** `"Notas"`, `"Intervalos"`, `"Raíz"`, `"Bajo en <Nota> (<intervalo> del acorde)"`, `"Bajo en <Nota> (bajo externo)"`

## 6. Acceptance Criteria

- **AC-1:** Clicking any card (including flat `"Bb"` → `?chord=Bb`) or opening deep-linked `/chord-library?instrument=piano&chord=G%2FB` opens `ChordDetailDialog` displaying written flat title, Spanish name, `"Equivale a A#"` (when enharmonic), canonical notes, accurate interval formulas (`add9` → `1, 3, 5, 9`), and slash-bass role.
- **AC-2:** All voicings/inversions render simultaneously with strictly non-nested sibling selection (`"Usar"`/`"Activa"`) and per-tile audio (`"Escuchar"`/`"Arpegio"`/`"Detener"`) controls synchronized with the catalog grid's `voicingByKey`.
- **AC-3:** Switching modal tabs (`Guitarra` | `Piano` | `Comparar`) stays local without mutating `?instrument=`; `Comparar` displays all registered instruments side-by-side with independent voicing cyclers and audio triggers.
- **AC-4:** Contextual **Modo zurdo** appears inside the modal whenever Guitarra is visible (`Guitarra` tab or `Comparar`) and syncs globally via `usePreferencesStore`.
- **AC-5:** Closing via `X`, `Escape`, overlay, or browser Back immediately stops audio (including `POP` unmount), preserves catalog scroll offset, leaves zero duplicate history entries, and keeps external deep-link visitors on `/chord-library` with focus restored to `<main>`.

## 7. Edge Cases

- **EC-1:** Invalid/blank `?chord=C13b9` or `?chord=%20` keeps modal closed cleanly without error.
- **EC-2:** Back → Forward re-entry into an in-session `?chord=` preserves `pushedFromState` (`location.key !== fromKey`) and returns safely to `/chord-library` via `navigate(-1)` inside Melodium, while external deep-links (`pushedFromState === null`) clear `?chord=` via `replace` and restore focus to `<main>`.
- **EC-3:** Cycling Guitarra `Am` to `3/3` in the grid opens modal with `3/3` `"Activa"`, while Piano stays isolated at `1/3` (`Posición fundamental`).
- **EC-4:** Four Piano inversions (`Cmaj7`) and `Comparar` columns scroll smoothly inside the modal body at `320px` while keeping the close `X` button sticky and reachable.

## 8. Test Plan

- **Unit & integration (Vitest):** `tests/features/chord-library/{ChordDetailDialog,ChordLibraryPage}.test.tsx` covering flat/slash deep-links (`?chord=Bb`, `?chord=G%2FB`), invalid `?chord=` no-op, theory strip (notes, intervals, inversion vs external slash bass including `b5`/`#5`/`b7`), simultaneous voicing tiles with non-nested sibling selection/audio buttons, `Comparar` multi-instrument view without mutating `?instrument=`, independent modal-scoped `Modo zurdo` announcements, `location.key`-verified Back/Escape close, WebKit-safe `event.currentTarget` trigger capture + detached-card `<main>` focus fallback, open-to-open `?chord=` resync, and browser Back `POP` audio teardown (`≥ 90%` coverage).
- **Accessibility (`jest-axe`):** Zero violations across single-instrument and `Comparar` modal views and `320px` sticky header layout.
- **E2E (Playwright):** `tests/e2e/chord-library.spec.ts` verifying modal open/close history, scroll offset preservation on Back, `Comparar` tab, and deep-link navigation safety.

## 9. Out of Scope

- Editing or saving custom user chord voicings.
- Syncing modal view tabs (`Comparar`) to URL query params.
