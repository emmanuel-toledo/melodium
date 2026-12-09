# Spec 010 — Chord Sheet Playback Viewer (`Visor de reproducción de hojas de acordes`)

**Status:** Draft
**Version:** 1.2.1
**Amends:**
- `specs/004-portal-sidebar/spec.md` (`FR-1`) — extends `RootLayout`'s conditional shell to support `handle: { layoutMode: 'playback', hideSidebar: true, hideHeader: true }`, rendering a full-viewport (`h-dvh overflow-hidden`) shell omitting `PortalSidebar`, the global `app-header`, and `footer` while keeping `<ScrollRestoration />`, the skip link, and `<main id="main-content">` owned by `RootLayout`.
- `specs/005-chord-sheets-list/spec.md` (`FR-4`, `FR-8`) — adds a quick **Reproducir** icon action (`Play` icon, `aria-label="Reproducir <name>"`) alongside `Editar` and `Eliminar` in `ChordSheetsTable` (both desktop table rows and mobile stacked rows), navigating to `/chord-sheets/:id/play` while forwarding `{ fromSearch, returnTo }`.
- `specs/006-chord-sheet-detail/spec.md` (`FR-2`, `FR-6`, `FR-7`) — adds a prominent **Reproducir** CTA in `ChordSheetDetailHeader` navigating to `/chord-sheets/:id/play` while forwarding active `{ fromSearch, returnTo, returnOrigin: 'detail', transposeSemitones, viewInstrument }`; allows `ChordSheetDetailPage` to restore temporary `transposeSemitones` and `viewInstrument` once via an ephemeral in-memory handoff when returning from `/play` (via `"Salir"` or browser Back) while strictly resetting on reload (`F5`), direct visit, Edit round-trip, or song change (`AC-5` intact); and confirms `ReaderFontScaleControls` is reused (with stage touch-target sizing) in session-only mode inside `/play` while Detail and Editor Read views keep their existing persisted scaling and line-wrapping behavior (`EC-6`) unchanged.
- `specs/007-configuration/spec.md` (`§1`, `FR-5`, `FR-7`, `FR-10`, `FR-11`, `FR-12`, `§5`, `§6`, `§7`, `§10`) — expands `SyncedUserPreferences` and `userPreferences/{uid}` from 7 synced fields (+ `updatedAt` = 8) to **10 synced fields (+ `updatedAt` = 11)** by adding `playbackShowChords`, `playbackScrollSpeed`, and `playbackHighlightEnabled`; adds a **Visor de reproducción** subsection to `/settings` (`ReadingStudioSection`) backed by `shadcn/ui` `Slider` (`slider.tsx`) and a dedicated self-contained `PlaybackSettingsPreview` (leaving `SettingsMusicalPreview` focused strictly on Reading/Studio); updates `ResetPreferencesDialog` and `isDefaultPreferences` across all 10 fields; updates `firestore.rules` (`5/5` audited); adds `needsSchemaBackfill` full-`setDoc` upgrade for pre-existing 8-field Firestore documents; and clarifies Screen Wake Lock is automatically acquired during active playback while keeping a manual Settings toggle out of scope.

## 1. Overview & Goal

Deliver a stage-ready, full-viewport **Visor de reproducción de hojas de acordes** at the protected route `/chord-sheets/:chordSheetId/play` designed specifically for musicians reading chord sheets during live performances and rehearsals, paired with cross-device synchronized system defaults in **Configuración** (`/settings`):

1. **True full-viewport stage presentation (`CA-01`):**
   - Dedicated authenticated route `/chord-sheets/:chordSheetId/play` declaring `handle: { layoutMode: 'playback', hideSidebar: true, hideHeader: true }` so `RootLayout` yields `100dvh × 100vw` without sidebar, global header, or footer, supplemented by an optional browser **Fullscreen API** toggle (`requestFullscreen` / `exitFullscreen`) when supported by the device (and exiting browser Fullscreen cleanly on route leave/unmount).
   - Clean 3-part flex column (`PlaybackTopBar` → `PlaybackCanvas flex-1` → `PlaybackControlBar`) so native horizontal scrollbars are never obscured on desktop and controls never cover lyrics on narrow `320px` mobile screens—paired with `scrollTop` visual-anchor compensation when hiding/showing the top bar so active lyrics stay visually anchored in place.
   - Accessible from both **Detalle de hoja** (`ChordSheetDetailHeader`, inheriting active temporary transposition and viewing instrument and restoring them via an ephemeral one-shot in-memory handoff on `"Salir"` or browser Back without surviving `F5` reload) and **Listado de hojas** (`ChordSheetsTable` desktop and mobile quick action).
2. **System defaults in `/settings` vs. session-scoped viewer overrides (`CA-02`, `CA-03`, `CA-05`, `CA-07`):**
   - Three new preferences persisted locally and synced in real time via Firestore `userPreferences/{uid}`:
     - `playbackShowChords` (`boolean`, default `true`) — default visibility of chords above lyrics when opening the playback viewer.
     - `playbackScrollSpeed` (`number`, `1..10` in `0.5` steps, default `3`, pace `"Moderado"`) — default auto-scroll speed, powered by official `shadcn/ui` `Slider` (`app/src/shared/components/shadcn/ui/slider.tsx`, Radix-based, zero new npm dependencies, strictly compliant with `Constitution §3` and `react-stack`).
     - `playbackHighlightEnabled` (`boolean`, default `true`) — enables or disables current-line visual highlighting (managed exclusively from `/settings`, never toggled inside the viewer).
   - Inside the playback viewer, **Mostrar/ocultar acordes**, **Velocidad de desplazamiento**, and reused **Tamaño de texto (`A− / A+`)** derive reactively from `/settings` (`override ?? storeDefault`, synced to `playbackEngine` via `usePreferencesStore.subscribe` inside `attachRoot` with zero `useEffect`) until the user modifies that control in the current session, after which changes remain strictly **session-local** and never mutate persisted system preferences.
3. **Smooth continuous auto-scroll with inertia-safe manual scroll handoff (`CA-03`, `CA-04`):**
   - Visual-only teleprompter (produces zero audio) opening paused so the musician starts when ready (`Iniciar` / `Pausar` / `Space`) and auto-pausing cleanly at the end of the sheet with quick **Volver al inicio** (resetting both `scrollTop` and `scrollLeft` to `0`).
   - Sub-pixel-accurate `requestAnimationFrame` scroll engine mapped via a musically tuned progressive speed curve (`12 px/s` → `180 px/s`, scaled proportionally to active reading font size for constant lines-per-minute cadence).
   - Full manual vertical and horizontal scrolling at any moment: when the user scrolls manually while auto-scroll is active (mouse wheel, touch drag with native momentum, scrollbar drag, or keyboard), auto-scroll yields until native momentum finishes (`scrollend` event with `180ms` scroll-inactivity fallback), re-anchors at the user's new position, and continues forward—never snapping back or resetting to the top—while keeping horizontal scroll (`scrollLeft`) untouched.
   - Acquires native **Screen Wake Lock** (`navigator.wakeLock.request('screen')`) while actively playing and releases it on pause, end, or exit (degrading silently where unsupported).
4. **Progressive upper-third block highlighting & strict original format preservation (`CA-05`, `CA-06`):**
   - Preserves original line breaks, spaces, indentation, and column alignments with **zero text wrapping** (`whitespace-pre`, `flex-nowrap`, `w-max min-w-full` inside an internal `overflow-auto` canvas).
   - Starts line 1 cleanly at the top of `PlaybackCanvas` with **no wasted empty void on open** (`CA-01`). When `playbackHighlightEnabled === true`, the reading focal anchor starts at line 1 and transitions progressively into the upper third (`32%`) as the song scrolls; conditional bottom lead-out clearance (`Math.max(0, Math.round(clientHeight * 0.68 - bottomPadding))`) is applied **strictly when the song's natural content exceeds the viewport height** (measured on an independent inner `[data-slot="playback-lines"]` wrapper so short songs never gain artificial scrollbars and long songs land their very last block cleanly at the `32%` focal band).
   - Pairs a `chords-only` line immediately followed by a `lyric` line into one unified highlightable unit, applying a crisp left accent bar + subtle primary tint + WCAG-AA-legible dimming of inactive lines; applies zero visual highlight or dimming effects when `playbackHighlightEnabled === false`.
   - Chords inside the playback viewer render strictly as clean non-interactive visual badges (no hover cards or diagram modals during live performance).

## 2. User Stories

- As a musician performing live, I can open any chord sheet in a full-screen playback viewer from either the song detail screen (preserving my active temporary transposition and viewing instrument, and restoring them seamlessly if I exit back to Detail) or directly from my chord sheets list so I can use the entire screen for reading.
- As a vocalist or rhythm player, I can configure whether chords are shown by default in **Configuración** (with a dedicated preview scoped clearly to the playback viewer) and toggle them on or off temporarily inside the playback viewer without altering my saved system preference.
- As a musician following a song hands-free, I can set a default auto-scroll speed in **Configuración**, start and pause auto-scroll anytime in the viewer, and slide smoothly left (slower) or right (faster) during playback without modifying my saved default speed.
- As a musician adjusting mid-song (for an extended solo or skipped verse), I can manually scroll vertically (including touch/trackpad flicks with natural momentum) or horizontally even while auto-scroll is running, and have playback resume seamlessly from my new position with the highlighted line immediately updated—never jumping back or restarting.
- As a musician reading under stage lighting, I can enable or disable current-line highlighting from **Configuración** so I can spot my exact place in the song at a glance—or turn it off completely for a uniform page look.
- As a musician whose chord sheets rely on custom horizontal spacing and line breaks, I can rely on the playback viewer to never wrap lines or distort my original alignment, while resizing the text (`A− / A+`) for my current session and hiding the control bars cleanly whenever I want maximum canvas space.

## 3. Functional Requirements

### FR-1 — Protected Full-Viewport Route, Flex Stage Shell & Entry Points (`CA-01`)
- Register lazy-loaded route `/chord-sheets/:chordSheetId/play` inside `app/src/features/chord-sheets/routes/chordSheets.routes.tsx` under `RequireAuth` and `ChordSheetsLayout` (`<Suspense>` + `RouteErrorBoundary`):
  - Declares `handle: { layoutMode: 'playback', hideSidebar: true, hideHeader: true }` *(symmetric verb sub-route matching existing `/chord-sheets/:chordSheetId/edit`)*.
  - Unauthenticated requests redirect to `/login` via existing `RequireAuth`.
- Extend `app/src/app/layouts/RootLayout.tsx`:
  - When a matched route declares `layoutMode === 'playback'` (or `hideSidebar: true` + `hideHeader: true`), omit `PortalSidebar`, `<header data-slot="app-header">`, and `<footer>`, rendering `<div data-layout-mode="playback" data-shell="fullscreen" className="relative flex h-dvh w-full flex-col overflow-hidden">` with `<ScrollRestoration getKey={getScrollRestorationKey} />`, the accessible skip link `"Saltar al contenido principal"`, and `<main id="main-content" key={location.pathname} ref={handleMainMount} tabIndex={-1} className="relative flex min-h-0 flex-1 flex-col overflow-hidden outline-none">`.
- **Entry points & ephemeral round-trip navigation (`ChordSheetPlaybackNavState` + `playbackDetailHandoff.ts`):**
  - **Detail (`ChordSheetDetailHeader`):** Render a prominent primary `"Reproducir"` `<Link>` (`Play` icon, compact responsive pill `px-2.5 sm:px-3.5` keeping the mobile `< lg` sticky header compact at `320px`) navigating to `/chord-sheets/:chordSheetId/play` with router state `{ fromSearch: navState?.fromSearch, returnTo: CHORD_SHEETS_ROUTES.detail(sheet.id), returnOrigin: 'detail', transposeSemitones: effectiveTransposeSemitones, viewInstrument }`.
  - **List (`ChordSheetsTable`):** Render a compact `"Reproducir"` icon `<Link>` (`Play` icon, `size-9`, `aria-label="Reproducir <name>"`, desktop `Tooltip` `"Reproducir"`) next to `Editar` and `Eliminar` in both desktop table rows and mobile stacked rows (preserving `min-w-0 flex-1 break-words` on song titles at `320px`), navigating to `/chord-sheets/:chordSheetId/play` with router state `{ fromSearch, returnTo: fromSearch ? \`/chord-sheets\${fromSearch}\` : '/chord-sheets', returnOrigin: 'list' }` without triggering row-click detail navigation.
  - **Exit / Back link (`PlaybackTopBar`) & ephemeral Detail restoration (`playbackDetailHandoff.ts`):**
    - `"Salir"` navigates to validated internal `returnTo` (strictly matching `^\/(?!\/)`, defaulting to `/chord-sheets/:chordSheetId` on direct URL entry/reload or invalid state), forwarding strictly `{ fromSearch }` in `location.state` (never storing `restore*` in `window.history.state`).
    - When `returnOrigin === 'detail'` and `(effectiveTransposeSemitones !== 0 || viewInstrument !== sheet.instrument)`, exiting `/play` (via `"Salir"` OR browser Back `POP`, inside the session ref-callback teardown — zero `useEffect`) stores `{ sheetId, transposeSemitones, viewInstrument }` in an ephemeral module-level in-memory handoff (`playbackDetailHandoff.ts`).
    - `ChordSheetDetailContent` (`key={sheet.id}`) reads the handoff purely via `peekPlaybackDetailReturnState(sheet.id)` inside its `useState` initializers (React 19 `<StrictMode>`-safe across double-invoked initializers and separate `viewInstrument`/`transposeSemitones` state hooks) and clears it via `clearPlaybackDetailReturnState()` inside its mount ref callback (zero `useEffect`). Consequently:
      - Returning from `/play` to Detail via `"Salir"` or browser Back restores the active temporary transposition and viewing instrument cleanly.
      - Reloading Detail (`F5`), opening Detail directly, navigating to `"Editar"` and cancelling, or switching songs strictly resets to `0 st` and `sheet.instrument` (`Spec 006 AC-5` preserved 100%).
- **Optional Browser Fullscreen API toggle & automatic unmount teardown:**
  - Feature-detect `document.fullscreenEnabled === true && typeof document.documentElement.requestFullscreen === 'function'`.
  - Render the `"Pantalla completa"` / `"Salir de pantalla completa"` action button (no `aria-pressed`) in `PlaybackTopBar` **only** when supported (omitted cleanly on unsupported browsers such as iOS Safari).
  - Track browser fullscreen state reactively via `fullscreenchange` (bound via React 19 ref callback cleanup, zero `useEffect`) and catch `requestFullscreen()` / `exitFullscreen()` rejections silently.
  - Exiting `/chord-sheets/:chordSheetId/play` (via `"Salir"`, browser Back `POP`, or auth sign-out redirect) automatically calls `document.exitFullscreen()` during engine teardown whenever `document.fullscreenElement !== null` so other screens are never left trapped in browser fullscreen.
- **Async / error states on `/chord-sheets/:chordSheetId/play`:**
  - Shares TanStack Query cache via `useChordSheet(authorId, chordSheetId)`.
  - Renders accessible full-viewport skeleton (`role="status"`, `aria-busy="true"`, `aria-label="Cargando visor de reproducción…"`) while loading, neutral `ChordSheetNotFound` on `403`/`404`, and retryable destructive `Alert` (`"No pudimos cargar esta hoja de acordes."` + `"Reintentar"`) on transient errors (`0` / `>= 500`).

### FR-2 — Inherited Transposition, Viewing Instrument & Non-Interactive Visual Chords (`CA-01`)
- Sanitize router state `transposeSemitones` (integer clamped to `-11..+11`, default `0`) and `viewInstrument` (`'guitar' | 'piano'`, default `sheet.instrument`).
- Compute `totalDisplaySemitones` and capo-to-piano real-pitch adaptation via existing pure `computeReadingInstrumentState` (`Spec 008 FR-7`).
- Display concise stage-context badges in `PlaybackTopBar` when applicable: musical key (or `<Key> → <TransposedKey>` when shifted), `Capo N` (when Guitar original viewed in Guitar with `capo > 0`), and `"Adaptado (capo N)"` (when Guitar with capo viewed in Piano).
- Render chord tokens strictly as non-interactive visual `<span>` badges inside `PlaybackCanvas` (zero hover cards, zero diagram modals, zero Web Audio playback) matching `ChordSheetReader`'s monospace pill treatment (`em`-relative padding) while preserving all original spaces and line breaks.

### FR-3 — Show / Hide Chords, Override-or-Store Derivation & Hybrid ChordPro Blocks (`CA-02`)
- Persisted system default: `usePreferencesStore.playbackShowChords` (`boolean`, default `true`), configurable in `/settings`.
- **Override-or-store session derivation (eliminates cold-load Firestore hydration race):**
  - `ChordSheetPlaybackSession` (`key={sheet.id}`) keeps `sessionShowChords: boolean | null` (initially `null`) and computes `const showChords = sessionShowChords ?? defaultPlaybackShowChords`.
  - Before the user clicks the toggle in the current session, late Firestore hydration updates `showChords` automatically; once the user toggles it, `sessionShowChords` locks to the user's session value, isolating it from external updates and NEVER mutating `usePreferencesStore`, `localStorage`, or Firestore.
- Session toggle control (`PlaybackControlBar`):
  - Semantic `<button type="button" aria-label="Mostrar acordes" aria-pressed={showChords}>` with visible text `"Acordes"` and `Eye`/`EyeOff` icon styled via `[aria-pressed="true"]` (static accessible name paired with `aria-pressed` per WAI-ARIA APG — never mutates label when toggled).
  - When the sheet has `0` detected chords (`!hasChords`), natively `disabled` with tooltip/hint `"Esta hoja no tiene acordes"`.
- **Pure block transformation (`buildPlaybackBlocks(lines, showChords)` in `utils/playbackContent.ts`):**
  - When `showChords === true`:
    - Pairs a `chords-only` line with the immediately following line **strictly when** `lines[i + 1]?.type === 'lyric'`, producing one `'chord-lyric-pair'` highlightable block (if `chords-only` is followed by another `chords-only`, a `chord-lyric`, a `section`, or a `blank`, it remains a standalone `'chords-only'` highlightable block).
    - Keeps inline `'chord-lyric'`, plain `'lyric'`, `'section'`, and `'blank'` blocks in exact document order.
  - When `showChords === false`:
    - Omits `'chords-only'` lines completely so no empty chord row remains above paired lyrics, while **preserving all original `'blank'` lines verbatim** (ensuring user-authored stanza breaks are never silently deleted per `CA-06`).
    - Renders `'chord-lyric'` lines as pure lyric text by concatenating every segment's `lyric` string verbatim with zero chord pills and zero chord-row vertical gap.
    - Preserves `'section'` headers and `'lyric'` lines intact.
  - **Instrumental chords-only fallback (`hiddenChordsOnlySheet === true`):** When a sheet has chords (`hasChords === true`), `showChords === false`, and `highlightableCount === 0`:
    - Immediately pauses auto-scroll (`engine.pause()`), releases Screen Wake Lock, and disables transport controls (`Iniciar` / `Volver al inicio`) while the notice is active.
    - Displays a clear non-blocking stage notice (`"Esta hoja solo contiene acordes y actualmente están ocultos."`) paired with a 1-click `"Mostrar acordes"` button that sets `sessionShowChords = true` (without changing `/settings`).

### FR-4 — Strict Original Format Preservation / Zero Text Wrapping (`CA-06`)
- Every content block inside `PlaybackCanvas` MUST preserve original line breaks, leading spaces, internal spacing, and horizontal alignment with **zero automatic text wrapping**:
  - Plain `lyric` lines, `chords-only` lines, and `chord-lyric` lyric segments MUST use `whitespace-pre`.
  - Inline `chord-lyric` rows MUST use `flex-nowrap` (never `flex-wrap`).
  - The inner document wrapper (`[data-slot="playback-content"]`) MUST use `w-max min-w-full` inside the `overflow-auto` scrollable canvas (`[data-slot="playback-canvas"]`) so:
    1. Wide lines remain extended horizontally without wrapping at any viewport width (`320px`..`2560px`) or font scale (`88%`..`138%`).
    2. Horizontal scrolling stays strictly contained within `PlaybackCanvas` with its native horizontal scrollbar 100% unobstructed above `PlaybackControlBar`.
    3. Active highlight backgrounds extend cleanly across the full width of the widest line during horizontal scrolling.
- `ChordSheetReader` in Detail and Editor Read views remains **unchanged**, preserving Spec `006 EC-6` wrapping behavior.

### FR-5 — Auto-Scroll Speed Scale, `shadcn/ui` Slider & Sub-Pixel Engine (`CA-03`)
- Persisted system default: `usePreferencesStore.playbackScrollSpeed` (`number`, range `1`..`10`, step `0.5`, default `3`), configurable in `/settings`.
- **Override-or-store session derivation synced cleanly to `playbackEngine` (zero `useEffect`):**
  - `ChordSheetPlaybackSession` keeps `sessionSpeed: number | null` (initially `null`) and computes `const speed = sessionSpeed ?? defaultPlaybackScrollSpeed`.
  - `playbackEngine` subscribes to `usePreferencesStore.subscribe` inside `attachRoot` (cleaned up on unmount, zero `useEffect`) and tracks `sessionSpeedOverride: number | null` and `sessionFontScaleOverride: ReaderFontScale | null`. Until the user adjusts speed or font scale in the viewer, late Firestore preference hydration updates the engine's live velocity immediately; once the user adjusts a control, the engine locks to that session override and NEVER mutates `usePreferencesStore`, `localStorage`, or Firestore.
- **Consistent speed display formatting (`formatPlaybackSpeed(speed)`):** Renders integers cleanly without trailing zero (`"1"`, `"3"`, `"10"`) and half-steps with one decimal (`"1.5"`, `"3.5"`, `"9.5"`), used uniformly across `/settings`, `PlaybackControlBar`, `aria-valuetext` (`"Velocidad 3 de 10"` / `"Velocidad 3.5 de 10"`), and `ResetPreferencesDialog`.
- Session slider (`PlaybackControlBar`):
  - Uses official `shadcn/ui` `<Slider />` (`min={1}`, `max={10}`, `step={0.5}`, `value={[speed]}`, `onValueChange={([next]) => handleSpeedChange(next)}`, left decreases speed, right increases speed) exposing accessible label `"Velocidad de desplazamiento"` and `aria-valuetext` directly on the `[role="slider"]` thumb, paired with slow/fast labels (`"Lento"` / `"Rápido"`) and a `tabular-nums` readout badge.
  - Adjusting the slider while paused updates the speed readout and engine velocity **without** auto-starting playback.
- **Musically tuned speed curve (`playbackSpeedToPixelsPerSecond(speed, fontScalePercentage)`):**
  - Maps `speed` (`1..10`) via monotonic curve `12 + t * 68 + t * t * 100` where `t = (clamp(speed, 1, 10) - 1) / 9` (`12 px/s` at `1`, `32 px/s` at `3`, `62 px/s` at `5`, `180 px/s` at `10`), multiplied by `(fontScalePercentage / 100)` so lines-per-minute reading cadence remains consistent when scaling text with `A− / A+`.
  - Uses `requestAnimationFrame` with `dt = Math.min((now - prev) / 1000, 0.1)` and a floating-point `virtualScrollTop` accumulator so slow speeds on 60Hz/120Hz displays advance smoothly without integer-pixel truncation stalls.
  - Independent of the chord sheet's optional `tempo` (BPM) metadata field.

### FR-6 — Flex Control Bars, Inertia-Safe Manual Scroll Handoff, Focus, WCAG-Safe Shortcuts & Wake Lock (`CA-04`)
- **3-part flex column layout (`PlaybackTopBar` → `PlaybackCanvas flex-1` → `PlaybackControlBar`):**
  - `PlaybackTopBar` (`shrink-0`, frosted translucent `bg-background/85 backdrop-blur-md border-b`, `pt-[env(safe-area-inset-top)]`, solid fallback under `prefers-reduced-transparency: reduce`) sits cleanly above `PlaybackCanvas`.
  - `PlaybackCanvas` (`flex-1 min-h-0 overflow-auto`) occupies all remaining height so its native horizontal scrollbar is 100% accessible above `PlaybackControlBar` and neither bar can ever overlap song lines on `320px` mobile viewports.
  - `PlaybackControlBar` (`shrink-0`, frosted translucent `bg-card/90 backdrop-blur-md border-t`, `pb-[calc(0.625rem+env(safe-area-inset-bottom))]`, solid fallback under `prefers-reduced-transparency: reduce`) uses a semantic container (`<div role="region" aria-label="Controles de reproducción">`) containing logically grouped `role="group"` clusters (Transporte, Velocidad, Visualización, Tamaño del texto) — intentionally avoiding `role="toolbar"` roving-arrow semantics so Radix `<Slider>` owns `ArrowLeft`/`ArrowRight`/`Home`/`End` cleanly and native `disabled` buttons work naturally in Tab order.
- **Transport controls (action buttons — no `aria-pressed`):**
  - Opens **paused** (`isPlaying: false`).
  - Primary Play/Pause/Restart button (`min-h-11`, label `"Iniciar"` when paused, `"Pausar"` when playing, `"Reiniciar"` when `isAtEnd === true`, disabled when `hiddenChordsOnlySheet === true`) toggles continuous auto-scroll; activating when `isAtEnd === true` resets `scrollTop = 0` and begins playing from the top.
  - `"Volver al inicio"` icon button (`RotateCcw`, `min-h-10 min-w-10`, disabled when `hiddenChordsOnlySheet === true`) resets **both** `scrollTop = 0` AND `scrollLeft = 0` (`behavior: 'instant'` when playing or under `prefers-reduced-motion: reduce`; `'smooth'` when paused with motion allowed) and clears `isAtEnd = false`.
  - Reaching the bottom (`maxScrollTop = scrollHeight - clientHeight`, `scrollTop >= maxScrollTop - 0.5`) — either via auto-scroll or manual vertical scroll down while playing — auto-pauses cleanly, sets `isAtEnd = true`, releases Screen Wake Lock, and announces `"Fin de la hoja de acordes"`. If the user manually scrolls back UP while `isAtEnd === true` (`scrollTop < maxScrollTop - 2`), `isAtEnd` immediately resets to `false` (restoring `"Iniciar"`).
- **Inertia-safe manual scroll handoff (vertical & horizontal):**
  - Users can manually scroll vertically and horizontally at any time (wheel, trackpad, touch drag with momentum, scrollbar drag, keyboard) whether playing or paused.
  - While `isPlaying === true`:
    - Programmatic scrolling updates `el.scrollTop` exclusively and NEVER touches `el.scrollLeft`.
    - Tracks active user interaction via `wheel`, `touchstart`, `touchend`/`touchcancel`, `pointerdown` (paired with `window` `pointerup`/`pointercancel` so releasing a scrollbar drag outside the canvas never leaves the engine stuck), vertical scroll keys (`ArrowUp`, `ArrowDown`, `PageUp`, `PageDown`, `Home`, `End`), and external `scrollTop` drift `> 1.5px` relative to `lastAppliedScrollTop`.
    - Yields programmatic writes while a touch hold (vertical or horizontal) or scrollbar drag is active AND while native scroll inertia is coasting, resuming via the native **`scrollend`** event (`'onscrollend' in window`) with an automatic **`180ms` scroll-inactivity fallback timer** where `scrollend` is unavailable. Upon settle, re-anchors `virtualScrollTop = el.scrollTop` and continues auto-scrolling smoothly forward from the user's new position—never snapping back, never resetting to the top, and keeping the highlight continuously synced.
- **Immersive control hiding with `scrollTop` compensation & deterministic focus handoff (WCAG 2.4.3):**
  - Activating `"Ocultar controles"` captures `topBarHeight` and hides `PlaybackTopBar` and `PlaybackControlBar`, calling `engine.adjustScrollTopBy(-topBarHeight)` (and `engine.adjustScrollTopBy(+topBarHeight)` when restoring, updating both `virtualScrollTop` and `lastAppliedScrollTop` atomically and clamping to `[0, maxScrollTop]` so active playback never mistakes the shift for manual user drift and the active lyric stays visually anchored in place).
  - While controls are hidden, renders a minimal translucent floating corner pill (`data-slot="playback-floating-pill"`, `absolute right-4 bottom-5`, clearing both the native horizontal scrollbar and `env(safe-area-inset-bottom)`) with `"Mostrar controles"` and a compact Play/Pause/Restart button mirroring `PlaybackControlBar` (`"Iniciar"` / `"Pausar"` / `"Reiniciar"` when `isAtEnd === true`, disabled when `hiddenChordsOnlySheet === true`).
  - Hiding controls moves keyboard focus deterministically to the `"Mostrar controles"` button in the floating pill (zero lost focus to `<body>`); restoring controls moves keyboard focus back to `"Ocultar controles"` in `PlaybackTopBar` (via ref callbacks / `requestAnimationFrame`, zero `useEffect`).
- **WCAG 2.2 Level A SC 2.1.4-compliant keyboard shortcuts (zero single-letter global shortcuts):**
  - `Space`: ignores `event.repeat === true` and modifier keys (`ctrlKey || metaKey || altKey`); calls `event.preventDefault()` and toggles Play/Pause strictly when focus is NOT inside an interactive control (`button`, `a`, `input`, `textarea`, `select`, `[role="slider"]`, `[role="switch"]`, `[role="radio"]`) and `!hiddenChordsOnlySheet` — including when focus is on `<main>` or `PlaybackCanvas` (`tabIndex={0}`), preventing accidental browser page-jump while leaving `ArrowUp`/`ArrowDown`/`ArrowLeft`/`ArrowRight`/`PageUp`/`PageDown`/`Home`/`End` free for manual keyboard scrolling.
  - `Escape`: restores controls when `controlsHidden === true` (if browser Fullscreen is also active, the browser natively handles the first `Escape` to exit Fullscreen via `fullscreenchange`, and a subsequent `Escape` restores hidden controls).
  - No single-letter character shortcuts (`C`/`F`/`H`/`R`) are registered globally, ensuring 100% WCAG 2.2 Level A SC 2.1.4 compliance with voice-control and assistive technologies.
- **Screen Wake Lock API:**
  - Feature-detect `'wakeLock' in navigator && typeof navigator.wakeLock?.request === 'function'`.
  - Acquire `navigator.wakeLock.request('screen')` when auto-scroll starts playing; release cleanly on pause, end of sheet, `hiddenChordsOnlySheet`, non-scrollable transition, or unmount; re-acquire on `document` `visibilitychange` when returning to a visible tab while `isPlaying === true`. All failures degrade silently.

### FR-7 — Progressive Upper-Third Highlight & Zero-Void Short-Song Behavior (`CA-05`)
- Controlled strictly via **Configuración** (`usePreferencesStore.playbackHighlightEnabled`, default `true`) — NO highlight toggle is rendered inside the playback viewer.
- **No wasted top gap & exact conditional bottom lead-out (zero ResizeObserver loop):**
  - `PlaybackCanvas` uses normal compact vertical padding (`pt-5 pb-8 sm:pt-6`, zero wasted top void) so line 1 starts immediately visible at the top (`CA-01`).
  - Inside `PlaybackCanvas`, all song lines sit inside an independent `[data-slot="playback-lines"]` wrapper whose height is observed separately from any trailing lead-out spacer.
  - `playbackEngine` computes from `ResizeObserver` on `[data-slot="playback-canvas"]` and `[data-slot="playback-lines"]`:
    - `isVerticallyScrollable = linesHeight + topPadding + bottomPadding > clientHeight + 1`.
    - `leadOutHeightPx = isVerticallyScrollable ? Math.max(0, Math.round(clientHeight * 0.68 - bottomPadding)) : 0`.
  - **Only when `playbackHighlightEnabled === true && isVerticallyScrollable === true`**, `PlaybackCanvas` renders a trailing bottom lead-out spacer (`style={{ height: leadOutHeightPx }}`, `aria-hidden="true"`) so the very last highlightable block lands cleanly at the exact `32%` upper-third focal band—while short songs that fit inside one viewport (`isVerticallyScrollable === false`) never gain artificial scrollbars (`EC-1`).
  - If toggling chords or shrinking font scale transitions `isVerticallyScrollable` from `true` to `false` while `isPlaying === true`, `playbackEngine` immediately pauses cleanly (`isPlaying = false`, releasing Wake Lock).
- **Deterministic focal anchor & tie-breaking (`resolveActiveBlockIndex` in `utils/playbackContent.ts`):**
  - If `rects.length === 0`, return `-1`.
  - If `scrollTop <= 1`, return `rects[0].index` (line 1 active on open).
  - If `maxScrollTop > 1 && scrollTop >= maxScrollTop - 1`, return `rects[rects.length - 1].index` (last block active at bottom).
  - Compute progressive focal Y: `targetFocalOffset = Math.max(contentTopOffset, clientHeight * 0.32)`, `ramp = Math.max(1, targetFocalOffset - contentTopOffset)`, `focalOffset = contentTopOffset + Math.min(scrollTop, ramp)`, `focalY = scrollTop + focalOffset`.
  - Return the block containing `focalY` (`top <= focalY && focalY <= bottom`); if `focalY` falls in a gap/section/blank between blocks, return the block with minimum distance from `focalY` to `[top, bottom]` (tie-breaking toward the entering/later block).
- **Visual treatment:**
  - When `playbackHighlightEnabled === true`:
    - Active block (`activeHighlightIndex === block.highlightIndex`) receives `data-playback-active="true"`, `aria-current="location"`, left `3px` primary accent bar (`border-l-[3px] border-l-primary`), subtle primary tinted surface (`bg-primary/10 dark:bg-primary/16 rounded-r-xl`), and `opacity-100`.
    - Inactive highlightable blocks reserve identical `border-l-[3px] border-l-transparent` width (zero horizontal shift) and apply gentle dimming (`opacity-55`, maintaining `≥ 5.5:1` WCAG AA contrast in light & dark modes; elevated to `opacity-85` with a crisp active border under `@media (prefers-contrast: more)`).
    - Synchronized continuously via passive `scroll` listener + `ResizeObserver` while playing, paused, manually scrolling, resizing, rotating, toggling chords, or scaling font—notifying React subscribers **only** when a snapshot field changes (zero per-pixel React re-renders).
  - When `playbackHighlightEnabled === false`:
    - Zero visual highlight effects applied: no `data-playback-active`, no `aria-current`, no accent border, no tinted backdrop, no bottom lead-out spacer, and `opacity-100` across every line.

### FR-8 — Reuse of Reading Font Scale Controls (`CA-07`)
- Reuse existing `app/src/features/chord-sheets/components/chords/ReaderFontScaleControls.tsx` (`A− / 88% | 100% | 119% | 138% / A+`) inside `PlaybackControlBar`, adding an optional `size?: 'default' | 'stage'` prop (`'default'` unchanged for Detail & Editor; `'stage'` in `PlaybackControlBar` providing `min-h-10 min-w-10` / `44px`-ergonomic mobile touch targets on coarse pointers per `react-a11y`).
- Uses override-or-store session derivation (`sessionFontScale ?? defaultReaderFontScale`, synced to `playbackEngine` on cold hydration via store subscription), scaling `PlaybackCanvas` via Melodium's exact `rem`/`em` scale tokens (`sm: 0.875rem`, `md: 1rem`, `lg: 1.1875rem`, `xl: 1.375rem`, unitless `line-height`, composing cleanly with `<meta name="text-scale" content="scale" />`), updating engine velocity and highlight bounds automatically, and remaining **strictly session-only** (never mutating `usePreferencesStore`, `/settings`, or Firestore).

### FR-9 — System Configuration (`/settings`), `shadcn/ui` Slider, Dedicated Playback Preview, Backfill & `5/5` Security Rules (`CA-02`, `CA-03`, `CA-05`)
- **Shared Preference Contract (`app/src/shared/constants/preferences.ts` & `preferences.store.ts`):**
  - Extend `SyncedUserPreferences`, `SYNCED_PREFERENCE_KEYS`, `DEFAULT_PREFERENCES`, `sanitizePreferences`, `isDefaultPreferences`, `extractSyncedPreferences`, `hydrateFromRemote`, `partialize`, `resetPreferences`, and `clearAuthenticatedPreferences` with:
    - `playbackShowChords: boolean` (default `true`)
    - `playbackScrollSpeed: number` (default `3`, validated finite number in `1..10` on `0.5` step via `sanitizePlaybackScrollSpeed`, formatted via `formatPlaybackSpeed`)
    - `playbackHighlightEnabled: boolean` (default `true`)
  - Add actions `setPlaybackShowChords`, `setPlaybackScrollSpeed`, and `setPlaybackHighlightEnabled` updating local state immediately (`0ms`), queueing `pendingFields`, and bumping `localChangeId`.
  - Pre-existing Spec `007` `localStorage['melodium:preferences']` snapshots missing the 3 new fields sanitize cleanly to defaults on rehydration.
- **`shadcn/ui` Slider Primitive (`app/src/shared/components/shadcn/ui/slider.tsx`):**
  - Install official `shadcn/ui` `slider` component via CLI (`radix-maia`, backed by already-installed `radix-ui`; zero new npm dependencies; consumed by both `features/settings` and `features/chord-sheets`), strictly honoring `Constitution §3`, `react-stack`, and `react-shared`.
  - Ensure `aria-label` / `aria-labelledby` / `aria-describedby` / `aria-valuetext` are properly bound on the inner `[role="slider"]` thumb element (verified via `getByRole('slider', { name: ... })` and `jest-axe`), with `≥ 3:1` track & focus-ring contrast, `touch-action: none` on the slider track/thumb, and `min-h-10` touch ergonomics.
- **Settings UI (`app/src/features/settings/`):**
  - Keep `SettingsMusicalPreview.tsx` strictly focused on **Lectura y estudio musical** (`readerFontScale` + `leftHandedChords`) so users never mistake playback-only settings for affecting Detail or Editor.
  - Inside Section 2 (**Lectura y estudio musical**, `ReadingStudioSection.tsx`), add a dedicated **`<h3>Visor de reproducción</h3>`** subsection (disabled cleanly when `signingOut === true`) pairing:
    - Controls column:
      1. `Switch` — **Mostrar acordes al iniciar** (`playbackShowChords`)
      2. `Switch` — **Resaltar línea actual** (`playbackHighlightEnabled`)
      3. `Slider` — **Velocidad predeterminada de desplazamiento** (`1`..`10`, step `0.5`, live visual readout during drag via base-keyed `draftSpeed: { baseSpeed: number; value: number } | null` — automatically invalidating if `disabled` flips to `true`, on `onPointerCancel`, or if external `playbackScrollSpeed` changes via Reset/remote snapshot without `useEffect` — and committing `setPlaybackScrollSpeed` + polite live-region announcement cleanly via `onValueCommit`, with pace descriptors `1–2.5`: `"Lento"`, `3–6.5`: `"Moderado"`, `7–10`: `"Rápido"`).
    - Dedicated self-contained **`PlaybackSettingsPreview.tsx`** card (`"Vista previa del visor"`, importing zero modules from `features/chord-sheets`) displaying a compact 2-line monospace stage preview that reacts instantaneously to `playbackShowChords`, `playbackHighlightEnabled`, `readerFontScale`, `theme`, and `accentColor`.
  - Update `ResetPreferencesDialog` copy and `SETTINGS_COPY.announcements` across all 10 synced preferences.
- **Firestore Rules (`firestore.rules`) & Legacy 8-Field Schema Backfill:**
  - Update `isValidUserPreferences(data)` in `firestore.rules` to validate the exact **11 fields** (`hasAll` + `hasOnly`) identically on BOTH `create` and `update`:
    - `data.playbackShowChords is bool`
    - `data.playbackHighlightEnabled is bool`
    - `isValidPlaybackScrollSpeed(data.playbackScrollSpeed)` (`speed is number && speed in [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10]`)
  - Keep `allow list: if false;` and `allow delete: if false;`, achieving **5/5 (Secure)** against `firebase-security-rules-auditor`.
  - **Legacy 8-field backfill (`preferences.service.ts` + `initPreferencesSync.ts`):** Because `initPreferencesSync` waits for `initialSnapshotSettled === true` before issuing any partial `updateDoc`, `subscribeUserPreferences` computes `needsSchemaBackfill: !SYNCED_PREFERENCE_KEYS.every((key) => key in rawData)` on existing remote documents; when `needsSchemaBackfill === true`, `initPreferencesSync` upgrades the next write (including pending pre-snapshot or reload-persisted `pendingFields`) to a full 11-field `setDoc` and clears `needsSchemaBackfill = false` once persisted—without masking genuine `403 permission-denied` errors.

### FR-10 — Polite Live Status Announcements & Engineering Invariants
- `ChordSheetPlaybackPage` mounts a single visually hidden `<p role="status" aria-atomic="true" className="sr-only">` updated strictly from user actions and engine end-of-sheet notifications (zero `useEffect`).
- Strictly `app → features → shared`; **zero cross-feature imports**; **zero `useEffect` / `useLayoutEffect` / `useInsertionEffect` / `useEffectEvent`**; **zero new npm dependencies**.

## 4. Non-Functional Requirements

- **Accessibility (WCAG 2.2 AA — including Level A SC 2.1.4):**
  - Top-level landmarks owned strictly by `RootLayout` (`<main id="main-content">` + skip link); single `<h1>` song title; scrollable canvas carries `role="region"`, `tabIndex={0}`, and descriptive Spanish `aria-label`; control dock uses semantic `<div role="region">` with `role="group"` clusters, native `<button type="button">`, and Radix `<Slider>` with accessible label and `aria-valuetext` bound directly to the `[role="slider"]` thumb.
  - Zero global single-character shortcuts (`SC 2.1.4` compliant); static accessible name on `aria-pressed` toggle (`"Mostrar acordes"`); action-only labels without `aria-pressed` on Play/Pause/Restart, Fullscreen, and Hide/Show controls; deterministic focus handoff when hiding/restoring controls (WCAG 2.4.3).
  - Color is never the sole indicator of active state (WCAG 1.4.1): active highlighted block combines a `3px` left border, tinted backdrop, and `aria-current="location"`; chord toggle combines `aria-pressed`, icon change, and active surface.
  - Touch targets ≥ `40–44px` on coarse/mobile screens inside the playback viewer (including `ReaderFontScaleControls size="stage"`).
  - WCAG 2.2 AA contrast verified in light & dark themes across all 5 OKLCH accent palettes (`≥ 4.5:1` for dimmed inactive lines and tinted chords, `≥ 3:1` for slider track and `:focus-visible` outlines).
  - Full compliance with `prefers-reduced-motion: reduce` (disables decorative transitions and smooth jump animations without blocking user-triggered auto-scroll), `prefers-reduced-transparency: reduce` (opaque fallbacks on playback bars and floating pill), `prefers-contrast: more`, and OS `<meta name="text-scale" content="scale" />`.
  - Zero `jest-axe` violations across `Slider`, `SettingsPage`, `ChordSheetPlaybackPage`, `ChordSheetDetailPage`, and `ChordSheetsTable`.
- **Performance & Frame Smoothness (`Constitution §6` + `apple-design`):**
  - `ChordSheetPlaybackPage` is route-lazy-loaded (`React.lazy`); initial entry JS chunk stays `< 200 kB` gzipped.
  - `scrollTop` compensation on top-bar hide/show prevents visual jumps and preserves `CLS < 0.1`.
  - Auto-scroll rAF loop emits zero React state updates between highlight block boundaries (only notifying `useSyncExternalStore` when snapshot fields change), maintaining 60–120fps scrolling with `INP < 200ms`.
  - `scroll`, `wheel`, and `touch*` listeners are registered `{ passive: true }`.
- **Security (`Constitution §7`):**
  - `firestore.rules` audited **5/5 (Secure)** via `firebase-security-rules-auditor` and verified by red-team emulator unit tests (`pnpm test:rules`).
  - Router `returnTo` path strictly validated (`^\/(?!\/)`) to prevent open redirects.
- **Quality Gates (`Constitution §4–§5` & `§8`):**
  - All user-facing copy, labels, tooltips, badges, and ARIA announcements in Spanish; all code, identifiers, comments, commits, tests, and specs in English.
  - `pnpm typecheck`, `pnpm lint`, `pnpm test:coverage` (`≥ 90%` lines, functions, branches, statements), `pnpm test:rules`, `pnpm build`, and `pnpm e2e` must all pass 100%.

## 5. UI/UX & Canonical Spanish Copy Specification

### Visual Layout — Stage Prompter (3-Part Flex Column, Unobstructed Horizontal Scroll)
```text
┌────────────────────────────────────────────────────────────────────────────┐
│ ← Salir │ Song Title   [Em → F#m] [Capo 2]       [⛶ Pantalla] [Ocultar 👁] │  ← PlaybackTopBar (shrink-0)
├────────────────────────────────────────────────────────────────────────────┤
│   [Verso]                                                                  │
│ ┃ [Em]      [Bm]                                                           │  ← active block (starts at top,
│ ┃ Me quieren agitar  (100% opacity, left primary bar + primary/10 tint)    │     transitions smoothly to 32% band;
│                                                                            │     no-wrap, w-max min-w-full)
│   [Am]      [Em]                                                           │  ← inactive block (opacity-55,
│   Me incitan a gritar                                                      │     same 3px transparent left border)
│                                                                            │
│                      (exact 32% lead-out only if scrollable)               │
│ ═══════════════════ (native horizontal scrollbar 100% free) ══════════════ │
├────────────────────────────────────────────────────────────────────────────┤
│ [▶ Iniciar] [↺]   Lento ──●────────── Rápido 3   [Acordes] [A− 100% A+]   │  ← PlaybackControlBar (shrink-0)
└────────────────────────────────────────────────────────────────────────────┘
```

### Canonical Spanish Copy Catalog
- **Entry actions (`chordSheetConstants.ts`):**
  - Button / tooltip: `"Reproducir"`
  - List row accessible name: `"Reproducir <nombre>"`
- **Playback Viewer (`chordSheetConstants.ts`):**
  - Loading aria-label: `"Cargando visor de reproducción…"`
  - Exit link: `"Salir"` (`aria-label="Salir del visor de reproducción"`)
  - Canvas region aria-label: `"Visor de reproducción de la hoja de acordes"`
  - Control dock region aria-label: `"Controles de reproducción"`
  - Transport (action buttons, no `aria-pressed`): `"Iniciar"` (tooltip `"Iniciar (Espacio)"`), `"Pausar"` (tooltip `"Pausar (Espacio)"`), `"Reiniciar"` (tooltip `"Reiniciar (Espacio)"`), `"Volver al inicio"`
  - Speed slider: label `"Velocidad de desplazamiento"`, slow cue `"Lento"`, fast cue `"Rápido"`, `aria-valuetext`: `"Velocidad <v> de 10"` (e.g., `"Velocidad 3 de 10"`, `"Velocidad 3.5 de 10"`)
  - Chords toggle (static accessible name + `aria-pressed`): visible label `"Acordes"`, `aria-label="Mostrar acordes"`, disabled hint: `"Esta hoja no tiene acordes"`
  - Fullscreen toggle (action button, no `aria-pressed`): `"Pantalla completa"` / `"Salir de pantalla completa"`
  - Controls visibility (action buttons, no `aria-pressed`): `"Ocultar controles"` / `"Mostrar controles"`
  - Chords-only hidden state: `"Esta hoja solo contiene acordes y actualmente están ocultos."` + CTA `"Mostrar acordes"`
  - Live-region announcements (`role="status"`):
    - `"Desplazamiento automático iniciado"`
    - `"Desplazamiento automático pausado"`
    - `"Fin de la hoja de acordes"`
    - `"De vuelta al inicio de la hoja"`
    - `"Acordes visibles en esta sesión"` / `"Acordes ocultos en esta sesión"`
    - `"Tamaño del texto ajustado al <N>%"`
    - `"Pantalla completa activada"` / `"Pantalla completa desactivada"`
    - `"Controles ocultos"` / `"Controles visibles"`
- **Settings (`/settings`, `settingsConstants.ts`):**
  - Subsection heading (`h3`): `"Visor de reproducción"`
  - Subsection helper: `"Define cómo se abre el visor a pantalla completa. Los cambios de acordes, velocidad y texto durante una sesión no alteran estos valores."`
  - Show chords switch: `"Mostrar acordes al iniciar"` · `"Muestra los acordes sobre la letra al abrir el visor de reproducción."`
  - Highlight switch: `"Resaltar línea actual"` · `"Destaca visualmente la línea que corresponde a la posición actual del desplazamiento."`
  - Speed slider: `"Velocidad predeterminada de desplazamiento"` · `"Velocidad inicial del desplazamiento automático (1 a 10)."` · pace descriptors (`1–2.5`: `"Lento"`, `3–6.5`: `"Moderado"`, `7–10`: `"Rápido"`), `aria-valuetext`: `"Velocidad <v> de 10 (<ritmo>)"`
  - Dedicated preview card title: `"Vista previa del visor"`
  - Updated Reset description & dialog description: include playback viewer defaults (`acordes visibles, velocidad 3, resaltado activo`).
  - Live-region announcements:
    - `"Mostrar acordes al iniciar activado"` / `"Mostrar acordes al iniciar desactivado"`
    - `"Resaltado de línea actual activado"` / `"Resaltado de línea actual desactivado"`
    - `"Velocidad predeterminada ajustada a <v> de 10"`

## 6. Architecture & Shared Promotion Gate (`react-architecture` + `react-shared`)

### Feature Graph (Unchanged — Zero Cross-Feature Imports)
```text
app / routes → features (auth, home, chord-sheets, settings, chord-library)
features → shared
all layers → shared
```

### Shared Additions & Promotion Gate Record
1. **`shadcn/ui` `Slider` (`app/src/shared/components/shadcn/ui/slider.tsx`):**
   - Added via `shadcn` CLI (`radix-maia`, backed by already-installed `radix-ui`; zero new npm dependencies; complies strictly with `Constitution §3`, `react-stack`, and `react-shared`), forwarding thumb ARIA props (`aria-label` / `aria-labelledby` / `aria-valuetext`) cleanly onto `[role="slider"]`.
   - **Consumers (2 features):** `features/settings/components/ReadingStudioSection.tsx` and `features/chord-sheets/components/playback/PlaybackControlBar.tsx`.
2. **Playback preference constants & store slices (`app/src/shared/constants/preferences.ts`, `app/src/shared/stores/preferences.store.ts`):**
   - **Consumers (2 features):** `features/settings/*` and `features/chord-sheets/*`.
   - **Why domain-agnostic:** Scalar boolean/numeric display preferences (`playbackShowChords`, `playbackScrollSpeed`, `playbackHighlightEnabled`) with pure validators/formatters and zero domain or feature imports.

## 7. Acceptance Criteria

- **AC-1 (`CA-01` Fullscreen, Flex Stage Shell & Entry Points):** Authenticated users can launch `/chord-sheets/:id/play` from both `ChordSheetDetailHeader` (`"Reproducir"`, forwarding active temporary transposition, viewing instrument, `returnOrigin: 'detail'`, and `fromSearch`) and `ChordSheetsTable` (desktop & mobile `"Reproducir"` quick action, forwarding `fromSearch`). The viewer renders edge-to-edge (`100dvh × 100vw`) with no sidebar, no global header, and no footer in a 3-part flex column keeping horizontal scrollbars unobstructed and `320px` mobile lyrics uncovered, starts line 1 at the top without wasted vertical void, displays an optional browser Fullscreen toggle when supported (exiting fullscreen automatically on route leave), and exits back to origin cleanly—restoring temporary transposition and viewing instrument once via ephemeral in-memory handoff on `"Salir"` or browser Back while still resetting to `0 st` on reload (`F5`). Unauthenticated visits redirect to `/login`.
- **AC-2 (`CA-02` Show/Hide Chords — System Default, Cold Hydration & Session Override):** Toggling `"Mostrar acordes al iniciar"` in `/settings` persists to `localStorage` + Firestore `userPreferences/{uid}` and sets the default when opening the viewer (including cold-load hydration before user interaction). Toggling `"Acordes"` (`aria-label="Mostrar acordes"`, `aria-pressed`) inside the playback viewer immediately shows/hides chords (omitting `chords-only` lines while preserving user-authored `blank` lines verbatim and stripping inline chords without losing lyric whitespace) for the **current session only**, leaving `/settings` and `usePreferencesStore.playbackShowChords` untouched.
- **AC-3 (`CA-03` Auto-Scroll Speed — System Default & Progressive `shadcn/ui` Slider):** Configuring `"Velocidad predeterminada de desplazamiento"` (`1–10`, step `0.5`, default `3` `"Moderado"`) in `/settings` persists via `onValueCommit` to `localStorage` + Firestore and initializes the viewer's speed (including cold-load sync to `playbackEngine`). Dragging or keying the viewer's `<Slider>` left decreases speed and right increases speed progressively and continuously during playback (without auto-starting when paused) without altering `/settings` or `usePreferencesStore.playbackScrollSpeed`.
- **AC-4 (`CA-04` Playback Control & Inertia-Safe Manual Scroll):** The viewer opens paused, allows starting/pausing at any time (button or `Space` with `preventDefault()` on canvas), auto-pauses cleanly at the end of the sheet (with `"Reiniciar"` / `"Volver al inicio"` resetting both `scrollTop` and `scrollLeft` to `0`, and clearing `isAtEnd` when scrolling back up), and supports manual vertical and horizontal scrolling at all times. Manually scrolling vertically while auto-scroll is active lets native touch/trackpad momentum settle (`scrollend` + `180ms` inactivity fallback), re-anchors at the new position, and continues playback smoothly forward—never snapping back or restarting—while updating the highlighted line immediately and leaving horizontal `scrollLeft` untouched.
- **AC-5 (`CA-05` Current-Line Highlight):** Enabled/disabled exclusively from `/settings` (`"Resaltar línea actual"`, default `true`, no toggle inside the viewer). When enabled, highlights the current musical block (pairing `chords-only` + `lyric` lines when chords are visible, skipping blank lines and section headers) starting at line 1 and progressing into the upper-third focal anchor (`32%`) with left accent bar, primary tint, and WCAG-AA-legible dimming of inactive lines, staying continuously synchronized during auto-scroll, pause, manual scroll, resize, chord toggle, and font scaling. Exact conditional bottom lead-out appears only when the song overflows the viewport (short songs gain zero fake scrollbars). When disabled, applies zero visual highlight or dimming effects.
- **AC-6 (`CA-06` Original Format Preservation / Zero Wrapping):** Inside the playback viewer, all lines preserve exact original line breaks, leading/internal spaces, and horizontal alignment with **zero text wrapping** (`whitespace-pre`, `flex-nowrap`, `w-max min-w-full`). Long lines scroll horizontally inside `PlaybackCanvas` with an unobstructed native horizontal scrollbar without overflowing the page or chrome, while Detail and Editor Read views retain their existing wrapping behavior.
- **AC-7 (`CA-07` Reused Font Scale Controls):** The playback viewer reuses `ReaderFontScaleControls` (`size="stage"`, `A− / % / A+`) using override-or-store derivation from `usePreferencesStore.readerFontScale` (synced to `playbackEngine` on cold hydration), scaling content cleanly with `rem`/`em` typography for the **current session only** without mutating global Settings/Firestore.
- **AC-8 (Immersive Controls, Focus Handoff, Wake Lock & Stage Purity):** `"Ocultar controles"` hides top/bottom bars into a minimal floating Play/Pause + `"Mostrar controles"` corner pill with `scrollTop` compensation and deterministic focus handoff (`Escape` restores); zero single-letter global shortcuts (`WCAG 2.1.4` compliant); Screen Wake Lock activates during playback and releases on pause/end/hidden-chords-only/non-scrollable/exit (degrading silently if unsupported); chords render non-interactively (no hover cards, no modals, zero audio).
- **AC-9 (Settings Dedicated Preview, Reset, Backfill & `5/5` Security Rules):** `/settings` displays all 3 playback controls inside **Lectura y estudio musical** alongside a dedicated `PlaybackSettingsPreview` (keeping `SettingsMusicalPreview` focused strictly on Reading/Studio), resets all 10 preferences via `ResetPreferencesDialog`, upgrades legacy 8-field Firestore documents safely via `needsSchemaBackfill` full `setDoc` without masking `403` errors, and passes `firestore.rules` red-team tests (`pnpm test:rules`) at **5/5 (Secure)**.
- **AC-10 (Quality Gates):** Zero `useEffect` / `useLayoutEffect` / `useInsertionEffect` / `useEffectEvent`, zero cross-feature imports, zero new npm dependencies, zero `jest-axe` violations, `320×640` mobile reflow with zero page-level horizontal overflow (across Playback Viewer, Detail header, and List rows), initial entry bundle `< 200 kB` gzipped, and `pnpm typecheck`, `pnpm lint`, `pnpm test:coverage` (`≥ 90%`), `pnpm test:rules`, `pnpm build`, and `pnpm e2e` passing 100%.

## 8. Edge Cases

- **EC-1 (Short song fitting completely inside viewport):** Natural content (`[data-slot="playback-lines"]` + compact canvas padding) fits within `clientHeight` → `leadOutHeightPx === 0`, `maxScrollTop <= 1`, no artificial scrollbar renders, line 1 highlights cleanly when highlight is enabled, and pressing Play handles zero scrollable distance cleanly without infinite looping or NaN.
- **EC-2 (Slowest speed `1` on high-refresh 120Hz displays):** Sub-pixel `virtualScrollTop` float accumulator advances `scrollTop` smoothly instead of stalling at `0px/frame` integer truncation.
- **EC-3 (Manual scroll up/down with touch/trackpad inertia during active auto-scroll):** User flicks, wheels, drags scrollbar (even releasing pointer outside canvas), or keys vertically while playing → engine yields until native momentum ends (`scrollend` or `180ms` inactivity fallback), re-anchors `virtualScrollTop = el.scrollTop`, continues moving downward from the new offset without snapping back, and updates `activeHighlightIndex` immediately.
- **EC-4 (Simultaneous horizontal manual scroll & touch hold during active vertical auto-scroll):** Desktop wheel/scrollbar horizontal scroll (`scrollLeft > 0`) runs concurrently without interrupting vertical auto-scroll or resetting `scrollLeft`; mobile touch horizontal hold pauses vertical auto-scroll while the finger is down and resumes smoothly on release. `"Volver al inicio"` resets both `scrollTop = 0` and `scrollLeft = 0`.
- **EC-5 (Reaching end of sheet, scrolling back up, or pressing Play again):** Auto-scroll or manual scroll reaching `maxScrollTop` sets `isAtEnd = true`, pauses cleanly, and releases Wake Lock; manually scrolling back UP clears `isAtEnd = false` (`"Iniciar"`); pressing `"Reiniciar"` while `isAtEnd === true` jumps to `scrollTop = 0` and plays from the top.
- **EC-6 (Instrumental chords-only sheet with chords hidden — including mid-playback toggle):** Opening a chords-only sheet with `showChords === false`, OR toggling chords off **while playing** an instrumental chords-only sheet, immediately pauses `playbackEngine`, releases Wake Lock, disables transport buttons, and displays `"Esta hoja solo contiene acordes y actualmente están ocultos."` + `"Mostrar acordes"` button.
- **EC-7 (Sheet with `0` chords):** `"Acordes"` toggle is natively `disabled` with hint `"Esta hoja no tiene acordes"`; highlighting and auto-scroll work normally across plain lyric lines.
- **EC-8 (Very wide unbreakable chord/lyric lines at `320px` + `138%` font scale):** Zero wrapping (`whitespace-pre` / `flex-nowrap`), full-width highlight background (`w-max min-w-full`), unobstructed native horizontal scrollbar inside `PlaybackCanvas`, and zero page-level horizontal overflow or clipped controls.
- **EC-9 (Toggling chords or scaling font mid-song, scrollable→non-scrollable transition & cold-load Firestore hydration):** `ResizeObserver` on `[data-slot="playback-lines"]` and `[data-slot="playback-canvas"]` recalculates `isVerticallyScrollable`, `leadOutHeightPx`, `activeHighlightIndex`, and `maxScrollTop` without oscillating; if shrinking content causes `isVerticallyScrollable` to drop `true → false` while playing, playback pauses cleanly and releases Wake Lock. Late Firestore hydration updates both React UI and `playbackEngine` (via store subscription) for any control not yet overridden in session without altering user-overridden session controls.
- **EC-10 (Direct URL load / reload / invalid router state & ephemeral Detail round-trip):** Missing or tampered `location.state` (`returnTo: 'https://evil.com'`, `returnTo: '//evil.com'`, `transposeSemitones: 99`, `viewInstrument: 'banjo'`) falls back safely to Detail route, `0 st`, and `sheet.instrument`. Returning to Detail from `/play` (via `"Salir"` or browser Back) consumes the one-shot in-memory `playbackDetailHandoff` to restore transposition and viewing instrument, while reloading Detail (`F5`), entering `"Editar"`, or opening another song strictly resets to `0 st` and `sheet.instrument` (`Spec 006 AC-5`).
- **EC-11 (Unsupported Fullscreen API or Screen Wake Lock, & automatic Fullscreen exit on route leave):** Fullscreen button is omitted when `!document.fullscreenEnabled`; Wake Lock absence or rejection degrades silently; navigating away (`"Salir"`, browser Back `POP`, or auth redirect) automatically invokes `document.exitFullscreen()` if active.
- **EC-12 (Legacy 8-field `userPreferences/{uid}` Firestore document & legacy 7-field `localStorage`):** `localStorage` sanitizes missing playback fields to defaults (`true`, `3`, `true`); `subscribeUserPreferences` flags `needsSchemaBackfill: true` so the next write (after `initialSnapshotSettled`) executes full 11-field `setDoc` without masking genuine `403 permission-denied` errors.
- **EC-13 (Dual `Escape` with Fullscreen + hidden controls, focus handoff, `Space` repeat guard, slider while paused & cancelled Settings drag):** Moving slider while paused updates speed without auto-starting; holding `Space` (`event.repeat === true`) or pressing modified `Space` never rapid-toggles playback; hiding controls applies `engine.adjustScrollTopBy(-topBarHeight)` and focuses `"Mostrar controles"`, restoring applies `engine.adjustScrollTopBy(+topBarHeight)` and focuses `"Ocultar controles"`; when both Fullscreen and hidden controls are active, first `Escape` exits Fullscreen via browser (`fullscreenchange`) and second `Escape` restores controls; in `/settings`, cancelling a slider drag (`onPointerCancel`), `signingOut`, Reset, or remote snapshot cleanly clears `draftSpeed`.
- **EC-14 (`prefers-reduced-motion`, `prefers-reduced-transparency` & `prefers-contrast: more`):** Decorative transitions disable without blocking user-initiated auto-scroll; playback bars fall back to opaque surfaces; high-contrast mode raises inactive line opacity to `0.85` and draws crisp active borders and slider outlines.
- **EC-15 (Sheet containing ONLY section headers & blanks, `0` chords, `0` highlightable lines — e.g. `"[Intro]\n\n[Verso]"`):** `resolveActiveBlockIndex` returns `-1` cleanly, section headers render intact, `"Acordes"` toggle is disabled, and Play handles zero scrollable distance safely.
- **EC-16 (Mobile `320px` ergonomics on Detail header, List rows & Playback control dock):** Compact `"Reproducir"` button in `ChordSheetDetailHeader`, 3-icon mobile row in `ChordSheetsTable`, and flex-column `PlaybackControlBar` with `ReaderFontScaleControls size="stage"` reflow cleanly with zero horizontal page overflow and zero obscured lyrics.
- **EC-17 (Auth expiry / sign-out & background refetch during active playback):** Sign-out redirect unmounts cleanly (cancelling rAF, releasing Wake Lock, disconnecting `ResizeObserver`, exiting Fullscreen, clearing `playbackDetailHandoff`); background `useChordSheet` content updates recalculate cleanly, and remote deletion (`404`) transitions to `ChordSheetNotFound` with full engine teardown.

## 9. Test Plan

- **Unit & Component Tests (Vitest + RTL + `jest-axe`, `≥ 90%` coverage across lines, functions, branches, statements):**
  - `app/tests/shared/preferences.store.test.ts`: 10 synced preferences defaults, `isPlaybackScrollSpeed` / `sanitizePlaybackScrollSpeed` / `formatPlaybackSpeed`, `isDefaultPreferences` across all 10 fields, setters, `pendingFields`, `hydrateFromRemote`, `resetPreferences`, logout isolation, legacy 7-field `localStorage` rehydration.
  - `app/tests/features/settings/preferences.service.test.ts` & `initPreferencesSync.test.ts`: `needsSchemaBackfill` detection on legacy 8-field docs, automatic 11-field `setDoc` upgrade on next write (including pre-snapshot & reload-persisted `pendingFields`), genuine `403` error propagation (not masked), and partial `updateDoc` for 11-field docs.
  - `app/tests/features/settings/SettingsPage.test.tsx`: 3 new playback controls (`Switch` show chords, `Switch` highlight, `shadcn` `Slider` speed with `[role="slider"]` accessible name/`aria-valuetext`, `onValueCommit`, `"Moderado"` at `3`, and `draftSpeed` reset on `onPointerCancel`/`signingOut`/Reset), dedicated `PlaybackSettingsPreview` reactivity, `SettingsMusicalPreview` staying strictly focused on Reading/Studio, 10-field reset dialog, `signingOut` disabled states, polite live region, `jest-axe`.
  - `app/tests/app/RootLayout.test.tsx`: `layoutMode: 'playback'` (`hideSidebar: true, hideHeader: true`) full-viewport shell omitting sidebar/header/footer while preserving `<ScrollRestoration />`, skip link, and `<main id="main-content">`.
  - `app/tests/features/chord-sheets/playbackContent.test.ts`: `buildPlaybackBlocks` (pairing `chords-only + lyric`, non-pairing `chords-only + chord-lyric` / consecutive `chords-only`, hiding chords while preserving original `blank` lines verbatim, instrumental `hiddenChordsOnlySheet`, sections-only `0`-highlightable sheets), `playbackSpeedToPixelsPerSecond`, `resolveActiveBlockIndex` (empty, top, progressive ramp, upper-third band, gap tie-break, bottom clamp), and `playbackDetailHandoff.ts` `<StrictMode>`-safe `peek` + `clear` lifecycle.
  - `app/tests/features/chord-sheets/playbackEngine.test.ts`: rAF sub-pixel accumulation, cold-load `usePreferencesStore.subscribe` velocity sync vs locked session override, play/pause/auto-pause at end/`isAtEnd` reset on manual scroll up/restart, `scrollToTop` resetting both `scrollTop` and `scrollLeft`, `adjustScrollTopBy` atomic `virtualScrollTop`/`lastAppliedScrollTop` compensation without false drift, inertia-safe manual scroll handoff (`scrollend` + `180ms` inactivity fallback, `window` `pointerup`), horizontal `scrollLeft` independence, conditional `isVerticallyScrollable` + exact `leadOutHeightPx` calculation + auto-pause on `true → false` transition, `ResizeObserver` highlight sync, Fullscreen API toggle/unsupported/unmount exit, Screen Wake Lock acquire/release/`visibilitychange` re-acquire/fallback, teardown cleanup.
  - `app/tests/features/chord-sheets/ChordSheetPlaybackPage.test.tsx`: full CA-01..CA-07 integration, cold-load Firestore hydration vs locked session overrides (`usePreferencesStore` untouched), non-interactive chords, zero text wrapping (`whitespace-pre` / `flex-nowrap` / `w-max min-w-full`), highlight enabled vs completely disabled, short song (`EC-1`) vs scrollable song, instrumental chords-hidden mid-playback pause & CTA, `0`-chord disabled toggle, sections-only sheet (`EC-15`), flex hide/show `adjustScrollTopBy(-/+topBarHeight)` + floating pill parity (`Reiniciar` / disabled) + focus handoff, WCAG-safe `Space` (ignoring `event.repeat` & modifiers)/`Escape` shortcuts (verifying zero single-letter global shortcuts), inherited transposition & piano capo adaptation + ephemeral Detail round-trip handoff on `"Salir"` and Back, loading/404/503 retry, `jest-axe`.
  - `app/tests/features/chord-sheets/ChordSheetDetailPage.test.tsx` & `ChordSheetsListPage.test.tsx`: `"Reproducir"` entry links, forwarded state, one-shot ephemeral restoration on return from `/play`, and clean reset on reload/Edit/song-change.
- **Firestore Security Rules Red-Team Tests (`pnpm test:rules` — `app/tests/rules/firestore.rules.test.ts`):**
  - 11-field `userPreferences/{userId}` create, partial `updateDoc`, and full `setDoc` with integer (`1`, `3`, `10`) and half-step float (`1.5`, `3.5`, `9.5`) speeds.
  - Reject out-of-range (`0.5`, `10.5`), non-half-step (`3.25`), string (`"3"`), non-boolean `playbackShowChords`/`playbackHighlightEnabled`, missing fields (including 8-field partial payloads), extra fields, cross-user access, list, and delete (`5/5` audit score).
- **End-to-End Tests (`pnpm e2e` — `app/tests/e2e/playback-viewer.spec.ts` + regression checks on `settings.spec.ts`, `chord-sheets.spec.ts`, `portal-navigation.spec.ts`):**
  - Configure playback defaults in `/settings`, verify dedicated `PlaybackSettingsPreview` and `"Moderado"` pace at `3`, reload persistence from Firestore, and Reset restoring all 10 preferences.
  - Launch `/chord-sheets/:id/play` from Detail (with active transposition, verifying restoration on `"Salir"` AND reset on subsequent `F5` reload) and from List (preserving search/filter params on `"Salir"`).
  - Verify fullscreen flex shell (no sidebar/header/footer, unobstructed horizontal scrollbar), zero text wrapping + contained horizontal scroll on long lines, auto-scroll Play/Pause, speed slider progressive control, manual vertical scroll continuing forward without snap-back, highlight moving with scroll & zero visual effect when disabled in `/settings`, session-only isolation (`showChords`, `speed`, `A−/A+` leaving `/settings` unchanged), controls hide/show + focus restoration, and `320×640` mobile ergonomics.

## 10. Out of Scope (v1)

- Audio synthesis, backing track playback, or metronome sound inside the playback viewer (strictly visual playback per HU).
- BPM-driven automatic scroll speed calculation or per-song persisted scroll speed overrides in Firestore.
- Toggling current-line highlight inside the playback viewer (managed exclusively in `/settings` per HU) or adding a manual Wake Lock toggle in `/settings`.
- Single-letter global keyboard shortcuts (intentionally excluded per WCAG 2.2 Level A SC 2.1.4).
- Transposition stepper, viewing-instrument switcher, or interactive chord diagram hovers/modals inside the playback viewer (performed in Detail prior to launching playback).
- Click-to-jump-to-line navigation or external Bluetooth foot-pedal / MIDI page-turner integration (may be evaluated in a future spec).
- Setlist sequential multi-song playback queue (awaits future Setlists module).
