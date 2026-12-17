# Spec — Chord Sheet Detail Live Reading Studio

**Module:** [`chord-sheets`](../../module.md)
**Feature:** `detail`
**Status:** Implemented
**Legacy Origin:** `006-chord-sheet-detail` (consolidated with `003` FR-10/12/14/23, `007` FR-5/6/8, `008` FR-6..8, `009` FR-8, `010` FR-1/2)

---

## 1. Overview & Goal

Deliver `/chord-sheets/:chordSheetId` as a full-screen, strictly read-only **Live Reading Studio** engineered for rehearsing and playing from laptops, tablets, or phones:

1. **Full-viewport 2-panel studio (`handle: { layoutMode: 'studio' }`):** Auto-collapses `PortalSidebar` to mini-rail without overwriting saved preference, omits the global footer, and pairs an animated collapsible left used-chords panel (or `< lg` left `Sheet` drawer) with an edge-to-edge interactive `ChordSheetReader`.
2. **Compact musical header + on-demand `Info` popover + `"Reproducir"` CTA:** Keeps scannable musical context (`Instrumento original`, `Tonalidad` with live transposed preview, `BPM`, Guitarra `Capotraste`), moves creation/edit timestamps and `"Viendo en"` disclosure behind `Info`, launches `/chord-sheets/:id/play` forwarding active session state, and protects `"Eliminar"` as a discrete icon button.
3. **Interactive reading & non-destructive live controls:** Supports desktop mouse hover previews (`ChordPreviewHoverCard`), click/tap/keyboard chord modals (`ChordDiagramModal`) with synced `< 1/N >` voicings and click-to-listen Web Audio, viewing-instrument switching (`Guitarra` | `Piano`) with automatic Guitar-capo → Piano real-pitch adaptation, temporary `-11..+11` transposition, persisted `rem`/`em` reading font scaling (`A− / A+`), and ephemeral one-shot restoration when returning directly from `/play`.

## 2. User Stories

- As a musician practicing or playing live, I open a chord sheet in a spacious read-only studio showing key, BPM, original instrument, and capo at a glance, with a prominent `"Reproducir"` button to enter full-screen playback.
- As a guitarist or pianist checking a fingering, I hover (desktop) or click/tap any chord—or open the collapsible **Acordes** panel—to inspect and listen to its diagram reflecting active transposition, viewing instrument, capo, and global left-handed orientation.
- As a band member adapting to a different vocal range or instrument, I transpose temporarily (`-11..+11 st`) or switch between `Guitarra` and `Piano` (automatically adapting Guitar capo sheets to real sounding pitch) without altering the saved document, and retain those temporary choices across a `/play` round-trip while still resetting on reload or song change.
- As a musician reading from a stand, I scale text size (`A− / A+`) and have it remembered across songs and devices.

## 3. Functional Requirements

- **FR-1 (Full-viewport Studio Shell & async/error states):**
  - `/chord-sheets/:chordSheetId` declares `handle: { layoutMode: 'studio' }` (`lg:h-dvh lg:overflow-hidden`, no global footer, auto-collapsed `PortalSidebar` mini-rail).
  - Handles accessible loading skeleton (`aria-busy="true"`), non-enumerable neutral `ChordSheetNotFound` on `403`/`404`/wrong-`type` (evaluated **before** any cached `sheet` so concurrent remote deletion transitions immediately out of the studio, except while a local delete is in flight), and retryable destructive `Alert` with `AlertTitle` `"No pudimos cargar esta hoja de acordes."` and `AlertDescription` surfacing `error.message` (falling back to `"Revisa tu conexión e intenta de nuevo."`) on transient network/server errors.
- **FR-2 (Compact Studio Header, Musical Strip, `Info` Popover & Actions — `ChordSheetDetailHeader`):**
  - Translucent full-width bar (`data-slot="detail-studio-bar"`, solid fallback under `prefers-reduced-transparency: reduce`).
  - **Left cluster:** `"Volver a hojas de acordes"` link preserving `fromSearch` from router state; `<h1>` song title (`break-words` safe at `320px`); scannable musical badges (`Instrumento original: Guitarra|Piano` with dynamic `InstrumentIcon`, `Tonalidad` omitted when `null` showing `<Key>` or `<Key> → <TransposedKey>` with `<span className="sr-only"> a </span>` around the decorative arrow when `effectivePitchShiftMod12 !== 0`, `<N> BPM` omitted when `null`, and `Capotraste` omitted completely when `sheet.instrument === 'piano'`).
  - **Right cluster:**
    - `Acordes (N)` toggle *(rendered only when `usedChords.length > 0`)* with `aria-expanded`, `aria-controls`, and labels `"Ocultar acordes"` / `"Mostrar acordes (N)"`.
    - `Info` button (`aria-label="Información de la hoja de acordes"`) opening an accessible `shadcn/ui` `Popover` showing full read-only details: title, `"Instrumento original"`, `"Viendo en"` *(only when `viewInstrument !== sheet.instrument`)*, original & active transposed key, tempo, capo *(omitted for piano)*, detected chord count, `"Creada el <fecha>"`, and edited timestamp when `updatedAt > createdAt` (`"Editada el <fecha>, HH:mm"` on same local calendar day, else `"Editada el <fecha>"`).
    - Prominent primary `"Reproducir"` `<Link>` (`Play` icon, compact responsive pill `px-2.5 sm:px-3.5`) navigating to `/chord-sheets/:id/play` forwarding `{ fromSearch, returnTo: detail(sheet.id), returnOrigin: 'detail', transposeSemitones: effectiveTransposeSemitones, viewInstrument }`.
    - Compact `"Editar"` link forwarding `navState` to `/chord-sheets/:id/edit`.
    - Discrete `"Eliminar"` icon button (`size-9 rounded-full`, `aria-label="Eliminar"`, `Tooltip` `"Eliminar"`, muted styling shifting destructive on hover/focus) opening `DeleteChordSheetDialog` (on confirm: invalidates list, removes detail cache, redirects to `backToListUrl` preserving `fromSearch`, shows `"Hoja de acordes eliminada."`).
- **FR-3 (Strictly Read-Only Collapsible Left Chords Panel & Mobile Sheet — `ChordSheetDetailChordsPanel`):**
  - Rendered **only** when `usedChords.length > 0` (omitted alongside toggle on `0`-chord sheets).
  - **Desktop (`lg+`):** Animated left pane (`w-80 xl:w-[21rem]` ↔ `w-0`, `inert` + `aria-hidden` when collapsed) hosting `<UsedChordsPanel variant="studio" />` (`grid-cols-2` Guitarra / `grid-cols-1` Piano; zero tabs, zero `"Biblioteca"`, zero `"Insertar"`).
  - **Mobile/tablet (`< lg`):** Left slide-over `<Sheet side="left">` triggered by `Acordes (N)` (starts closed on open).
  - **Tri-state preference (`usePreferencesStore.detailChordsPanelMode`):** `'auto' | 'open' | 'closed'` (`'auto'` opens on `xl+` and collapses on `lg`; manual toggles set `'open'`/`'closed'` directly and sync across devices).
  - Reflects live `transposeSemitones`, `viewInstrument` (`hasChords`-gated), `sheet.capo`, Guitar-capo → Piano real-pitch adaptation (`"Adaptado al tono real (capo N)"` / combined `"Adaptado al tono real (capo N) · ±X st"`), global `leftHandedChords` (Guitarra only), synced `< 1/N >` voicings keyed via canonical `getVoicingStorageKey(instrument, symbol)` (unifying enharmonic aliases `Bb` ↔ `A#` while keeping distinct slash chords `G` vs `G/B` independent), and click-to-listen Web Audio playback (`useChordAudio`, using unique chord `symbol` in `playId` to prevent `[G]`/`[G/B]` or `[Bb]`/`[A#]` collisions, stopping on voicing change, transpose, instrument switch, or unmount via React 19 ref-callback cleanup).
- **FR-4 (Interactive Read-Only `ChordSheetReader` & Chord Overlays):**
  - Renders `<ChordSheetReader />` directly in read-only mode (preserving aligned chord lines, inline hybrid ChordPro `[Em]Me quieren [Bm]agitar`, styled sections, and contained internal scroll on narrow screens).
  - Mouse hover (`pointerType === 'mouse'`) triggers non-blocking floating `ChordPreviewHoverCard` (`248px` Piano / `192px` Guitar, `"Original: <chord>"`, `"Adaptado (capo N)"`, dismissed on leave/scroll/`Escape`, hover-only with no audio).
  - Click, tap, or keyboard activation opens centered `ChordDiagramModal` (`max-w-[300px]` Piano / `max-w-[240px]` Guitar) sharing `< 1/N >` voicings with `UsedChordsPanel` and enabling click-to-listen Web Audio when `definition !== null` (stopping cleanly on modal close).
- **FR-5 (Viewing-Instrument Switcher, Capo-to-Piano Adaptation & Temporary Transposition — `ChordSheetDetailToolbar`):**
  - Mounts `ReadingInstrumentSwitcher` (`Guitarra` | `Piano`, `size="default"`, disabled on `0` chords) alongside the temporary transposition stepper (`−`, offset readout `0 st` / `+2 st` / `-3 st`, `+`, key preview `<Key> → <TransposedKey>`, `"Restablecer"`, disabled with `"Sin acordes para transponer"` on `0` chords).
  - Driven by pure `computeReadingInstrumentState` (canonical `#` output, unbounded in-memory `transposeChordSheetContent(sheet.content, totalDisplaySemitones, Number.POSITIVE_INFINITY)` so near-`50,000`-char sheets keep canvas & diagrams 100% synchronized).
  - **Strictly non-destructive:** Never renders `"Aplicar transposición"`, never mutates Firestore or URL, resets cleanly on `F5` reload, direct visit, Edit round-trip, or song change (`key={sheet.id}`, zero `useEffect`).
  - **Ephemeral `/play` round-trip restoration (`playbackDetailHandoff.ts`):** When returning directly from `/chord-sheets/:id/play` via `"Salir"` or browser Back, `ChordSheetDetailContent` peeks `peekPlaybackDetailReturnState(sheet.id)` inside `useState` initializers (`<StrictMode>`-safe) and clears it inside its mount ref callback, restoring live `transposeSemitones` and `viewInstrument` once without surviving `F5` reload.
- **FR-6 (Persisted Reading Font Scale `A− / A+` & Live Status Announcements):**
  - `ReaderFontScaleControls` (`sm: 88%`, `md: 100%`, `lg: 119%`, `xl: 138%` in `rem`/`em`) reads/writes `usePreferencesStore.readerFontScale` (1:1 synced with `/settings` and Editor `Lectura`).
  - Single visually hidden `<p role="status" aria-atomic="true" className="sr-only">` announces transposition, viewing-instrument, and font-scale changes in Spanish (zero `useEffect`).

## 4. Non-Functional Requirements

- **Accessibility (WCAG 2.2 AA):** Semantic landmarks, `Popover`/`Dialog`/`Sheet` keyboard & `Escape` dismissal, `rem`/`em` typography scaling without clipping, `prefers-reduced-motion` and `prefers-reduced-transparency` compliance (`[data-slot='detail-studio-bar']` solid fallback; `ChordPreviewHoverCard` uses high-opacity `bg-popover/95`), zero `jest-axe` violations on desktop and mobile.
- **Performance & Engineering (`Constitution §3`, `§6`):** `LCP < 2.5s`, `INP < 200ms`, `CLS < 0.1`; lazy route chunk keeping initial JS `< 200 kB` gzipped; zero `useEffect`, zero cross-feature imports, coverage `≥ 90%`.

## 5. UI/UX & Canonical Spanish Copy

- **Header:** `"Volver a hojas de acordes"`, `"Instrumento original: Guitarra|Piano"`, `"Acordes (N)"` / `"Ocultar acordes"` / `"Mostrar acordes (N)"`, `"Información de la hoja de acordes"`, `"Reproducir"`, `"Editar"`, `"Eliminar"`
- **Info popover:** `"Detalles de la hoja"`, `"Instrumento original"`, `"Viendo en"`, `"Sin tonalidad"`, `"Sin tempo"`, `"Sin capo"`, `"Creada el <fecha>"`, `"Editada el <fecha>[, HH:mm]"`
- **Toolbar:** `"Instrumento de visualización"`, `"Bajar un semitono"`, `"Subir un semitono"`, `"Restablecer"`, `"Sin acordes para transponer"`, `"Adaptado al tono real (capo N)"`, `"Vista transpuesta (<±X> st)"`, `"Tamaño del texto"`
- **Error & delete:** `"No pudimos cargar esta hoja de acordes."`, `"Reintentar"`, `"Hoja de acordes eliminada."`, `"No se pudo eliminar la hoja de acordes. Intenta de nuevo."`

## 6. Acceptance Criteria

- **AC-1:** `/chord-sheets/:id` renders in `layoutMode: 'studio'` (no footer, auto-collapsed sidebar) with compact musical header (`Instrumento original`, optional `Tonalidad`/`BPM`, Guitarra-only `Capotraste`, `Acordes (N)`, `Info`, `"Reproducir"`, `"Editar"`, discrete `"Eliminar"` icon).
- **AC-2:** `Info` popover shows complete metadata including creation/same-day-edited dates and `"Viendo en"` when viewing an alternate instrument, closing on outside click or `Escape`.
- **AC-3:** Interactive read-only `ChordSheetReader` supports mouse hover `ChordPreviewHoverCard` and click/keyboard `ChordDiagramModal` synced with the left `UsedChordsPanel` and Web Audio playback.
- **AC-4:** Switching `Guitarra` ↔ `Piano` adapts Guitar sheets with `1 <= capo <= 11` to real sounding pitch (composing `-11..+11` transposition cleanly, suppressing `0 mod 12` key arrows, and isolating per-instrument voicings), and unbounded visual transposition maintains near-50k diagram parity.
- **AC-5:** Transposition and viewing instrument restore once on direct return from `/play` via `playbackDetailHandoff` and strictly reset to `0 st` and `sheet.instrument` on `F5` reload, direct visit, Edit round-trip, or song change.
- **AC-6:** `A− / A+` font scaling and tri-state `detailChordsPanelMode` persist via `usePreferencesStore`; `0`-chord sheets omit the chords panel/drawer/toggle and disable transposition & instrument switcher; `320px` reflow has zero page-level horizontal overflow.

## 7. Edge Cases

- **EC-1:** Sheet with `0` bracketed chords omits `Acordes (N)`, panel, and drawer, and disables transposition & `ReadingInstrumentSwitcher`.
- **EC-2:** Sheet with `key: null` and `tempo: null` omits those badges from header and shows `"Sin tonalidad"`/`"Sin tempo"` in `Info`.
- **EC-3:** Guitar `capo = 7` + Piano view + `-7 st` suppresses redundant `"Am → Am"` key arrow; `capo = 12` shows no false capo-adaptation badge.
- **EC-4:** Navigating `/chord-sheets/a` → `/chord-sheets/b` remounts `key={sheet.id}`, resetting transposition, viewing instrument, voicings, and overlays while preserving persisted `readerFontScale` and `detailChordsPanelMode`.
- **EC-5:** Font scale `xl` (`138%`) at `320×640` wraps titles/lyrics and scrolls wide chord lines strictly inside `ChordSheetReader` with zero page overflow.
- **EC-6:** Transient `503`/`0` error renders retryable `Alert`; `403`/`404`/wrong-`type` renders neutral `ChordSheetNotFound`.
- **EC-7:** Network/Firestore failure when confirming deletion preserves the Detail screen, resets `deletingSheet`, and fires error toast `"No se pudo eliminar la hoja de acordes. Intenta de nuevo."` (`id: 'chord-sheet-delete-error'`).
- **EC-8:** Tampered `location.state.fromSearch` not starting with `'?'` falls back safely to `/chord-sheets`; remote deletion of the viewed sheet transitions to neutral `ChordSheetNotFound` on refetch without leaking ownership details.

## 8. Test Plan

- **Unit & integration (Vitest):** `tests/features/chord-sheets/{ChordSheetDetailPage,chordSheetsAudio,chordSheet.service,chordSheet.queries,chordSheet.mutations}.test.ts(x)` covering studio shell & `Info` popover dates, interactive hover/modal diagrams + Web Audio, viewing-instrument switching & Guitar-capo→Piano adaptation, near-50k unbounded transposition parity, `playbackDetailHandoff` one-shot restore vs `F5` reset, `A−/A+` & `detailChordsPanelMode` persistence, `0`-chord suppression, `403`/`404`/retry states, and delete error handling (`≥ 90%` coverage).
- **Accessibility (`jest-axe`):** Zero violations on desktop & mobile Detail studio, `Info` popover, `ChordDiagramModal`, and `320×640` at `138%` text scale.
- **E2E (Playwright):** `tests/e2e/chord-sheets.spec.ts` and `tests/e2e/playback-viewer.spec.ts` verifying Detail reading, transposition/instrument switching, `/play` round-trip restoration, and deletion.

## 9. Out of Scope

- Editing lyrics/chords, `"Biblioteca de acordes"`, `"+ Insertar"`, or `"Aplicar transposición"` on the read-only Detail page.
- Persisting temporary Detail transposition or viewing instrument in Firestore or URL.
