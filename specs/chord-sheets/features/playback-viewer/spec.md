# Spec — Chord Sheet Live Stage Playback Viewer

**Module:** [`chord-sheets`](../../module.md)
**Feature:** `playback-viewer`
**Status:** Implemented
**Legacy Origin:** `010-chord-sheet-playback-viewer` (`v1.4.2`)

---

## 1. Overview & Goal

Deliver Melodium's stage-ready, full-viewport **Visor de reproducción de hojas de acordes** at `/chord-sheets/:chordSheetId/play`, built for live performances and rehearsals (visual-only teleprompter producing zero audio), paired with cross-device defaults in [`settings/reading-studio`](../../../settings/features/reading-studio/spec.md):

1. **True full-viewport stage shell (`handle: { layoutMode: 'playback', hideSidebar: true, hideHeader: true }`):** 3-part flex column (`PlaybackTopBar` → stage body `[PlaybackChordsPanel | PlaybackCanvas]` `flex-1` → `PlaybackControlBar`) keeping native horizontal scrollbars unobstructed on desktop and lyrics uncovered on `320px` phones, plus optional browser Fullscreen API toggle (exiting automatically on route leave) and automatic Screen Wake Lock during active playback.
2. **Smooth continuous auto-scroll & inertia-safe manual handoff:** Sub-pixel `requestAnimationFrame` engine mapped via a musically tuned progressive speed curve (`12–180 px/s`, scaled proportionally to reading font size), opening paused (`Iniciar` / `Pausar` / `Reiniciar` / `Space`) and allowing manual vertical/horizontal scroll at any moment—waiting for native touch/trackpad momentum (`scrollend` + `180ms` fallback) before re-anchoring and continuing forward without snapping back.
3. **Strict zero-wrap format preservation & progressive upper-third highlighting:** Preserves exact original line breaks, spaces, and alignment (`whitespace-pre`, `flex-nowrap`, `w-max min-w-full`), starts line 1 at the top without wasted vertical void, progresses into the `32%` upper-third focal band (pairing `chords-only + lyric` lines), applies exact conditional bottom lead-out strictly when scrollable, and applies zero highlight/dimming effects when disabled in `/settings`.
4. **Silent visual chord diagrams & session-only live controls:** Override-or-store derivation for chords visibility, desktop chord diagrams auto-open (mobile drawer on demand), auto-scroll speed (`shadcn/ui` `Slider`), and reused `A−/A+` font scale (`size="stage"`), plus session-only live transposition (`-11..+11`) and live viewing-instrument switcher (`ReadingInstrumentSwitcher size="stage"`) with automatic Guitar-capo → Piano real-pitch adaptation, mobile `< 640px` adaptation badge, and ephemeral Detail round-trip restoration (`playbackDetailHandoff`).

## 2. User Stories

- As a performing musician, I launch `/chord-sheets/:id/play` from Detail (inheriting and restoring my temporary transposition and viewing instrument on return, while resetting on `F5`) or from List to use 100% of the screen.
- As a musician following hands-free, I start/pause auto-scroll, tune speed progressively with a slider, manually scroll mid-song with natural momentum without snap-back, hide controls while keeping an open desktop diagrams pane visible, and rely on automatic Screen Wake Lock.
- As a guitarist or pianist on stage, I toggle chords or silent visual chord diagrams, transpose live (`-11..+11`), switch between Guitarra and Piano (auto-adapting Guitar capo sheets to real sounding pitch with clear desktop and mobile indicators), and adjust session text size without modifying Firestore or `/settings`.

## 3. Functional Requirements

- **FR-1 (Protected route, entry points, Fullscreen API & ephemeral Detail handoff):**
  - Lazy-loaded `/chord-sheets/:chordSheetId/play` under `RequireAuth` declaring `handle: { layoutMode: 'playback', hideSidebar: true, hideHeader: true }`.
  - Accessible from Detail (`ChordSheetDetailHeader`, forwarding `{ fromSearch, returnTo, returnOrigin: 'detail', transposeSemitones, viewInstrument }`) and List (`ChordSheetsTable`, forwarding `{ fromSearch, returnTo, returnOrigin: 'list' }`).
  - `"Salir"` navigates to regex-validated internal `returnTo` (`^\/(?!\/)`, fallback Detail), forwarding `{ fromSearch }`.
  - Syncs `{ sheetId, transposeSemitones, viewInstrument }` into ephemeral `playbackDetailHandoff.ts` strictly when `returnOrigin === 'detail'`, `hasChords === true`, and `(transposeSemitones !== 0 || effectiveViewInstrument !== sheet.instrument)`, pruning automatically on unmount when leaving `/play` to non-Detail routes (`handoffRef` + `ChordSheetsLayout` `prunePlaybackDetailReturnState`) and never surviving `F5` reload.
  - Renders optional `"Pantalla completa"` / `"Salir de pantalla completa"` button when `document.fullscreenEnabled`, tracking `fullscreenchange` via ref callback and auto-calling `document.exitFullscreen()` on route leave/unmount.
  - Shares `useChordSheet` cache; handles accessible loading skeleton (`"Cargando visor de reproducción…"`), neutral `ChordSheetNotFound` (`403`/`404`, evaluated **before** cached `sheet` so concurrent remote deletion tears down rAF/Wake Lock/Fullscreen and explicitly clears `playbackDetailHandoff` via mount ref immediately, with `backTo` pointing to `/chord-sheets` + preserved `fromSearch` rather than the deleted Detail URL), and retryable `Alert` (with `AlertTitle` `"No pudimos cargar esta hoja de acordes."`, `AlertDescription` surfacing `error.message` or `"Revisa tu conexión e intenta de nuevo."`, and exit `<Link>` preserving `fromSearch`).
  - Note on reload (`F5`) semantics: browser `history.state` persists `location.state` on `/play` reload, while `playbackDetailHandoff` lives strictly in memory so returning to Detail after `F5` (or reloading Detail directly) never restores stale handoff state and always resets Detail to `0 st` and `sheet.instrument`.
- **FR-2 (Session-scoped live viewing-instrument switcher, live transposition & silent `PlaybackChordsPanel`):**
  - **Viewing-instrument switcher (`ReadingInstrumentSwitcher size="stage"`):**
    - `hasChords`-gated `sessionViewInstrumentOverride` (`effectiveViewInstrument = hasChords ? (sessionViewInstrumentOverride ?? sheet.instrument) : sheet.instrument`); compact icon-only `< sm` (`sr-only sm:not-sr-only`, `pointer-coarse:min-h-10`, omitting `"Original"` for uniform `"Guitarra"`/`"Piano"` accessible names across all viewports, non-nested per-button tooltips when enabled vs single group disabled tooltip `"Esta hoja no tiene acordes"` when `!hasChords`); stays enabled when `showChords === false` on sheets with chords.
    - Drives `computeReadingInstrumentState` with canonical `#` output and unbounded in-memory `transposeChordSheetContent(..., Number.POSITIVE_INFINITY)` (matching Detail parity), adapting Guitar `1 <= capo <= 11` → Piano (`+capo`) while preserving manual `transposeSemitones` on top and suppressing `0 mod 12` key arrows.
    - Boundary-safe, rAF-debounced mobile `< 640px` `topBarHeight` delta compensation (`shouldCompensate = scrollTop > 1 && !isAtEnd && !(maxScrollTop > 1 && scrollTop >= maxScrollTop - 1)`) so opening/closing the mobile adaptation sub-row preserves line 1 at top, preserves `isAtEnd` at bottom, and keeps mid-song lyrics anchored without pausing auto-scroll.
    - Single page-owned symmetrical polite live announcements: `"Mostrando acordes para Piano. Acordes adaptados al tono real (capo N)"`, `"Mostrando acordes para Guitarra. Posiciones relativas al capo N"`, or `"Mostrando acordes para <Guitarra|Piano>"`.
  - **Live transposition stepper (`role="group" aria-label="Transposición"`):** `−`, clickable offset/reset button (`0 st`, `+2 st`, `-3 st`, wrapped in `<span className="inline-flex">` beneath `<TooltipTrigger asChild>` so `"Sin acordes para transponer"` is reachable on hover on `0`-chord sheets while `"Restablecer transposición al tono original"` binds strictly to the enabled center reset button), `+`, clamped `-11..+11`, `hasChords`-gated on initial mount (`EC-5`); updates canvas, top bar (with `<span className="sr-only"> a </span>` between original and transposed keys), silent diagrams, and `playbackDetailHandoff` at `0ms` without mutating Firestore or `/settings`.
  - **Silent `PlaybackChordsPanel` (`disableAudio: true`):** Desktop (`lg+`) derives `sessionDesktopDiagrams ?? defaultPlaybackShowChordDiagrams` (`false` default), sets `aria-controls={hasChords && isDesktop ? chordsPanelId : undefined}` on the `"Diagramas"` toggle so mobile never references an unmounted aside ID, stays open even when `"Ocultar controles"` is active, and stays independent from `"Acordes"`; mobile `< lg` left `Sheet` drawer always starts closed and opens on tap via `"Diagramas"`. Zero audio buttons render anywhere in `/play`.
  - **Stage-context badges (`PlaybackTopBar`):** Single-DOM container showing key (`<Key>` / `<Key> → <TransposedKey>`), Guitar `Capo N`, and `"Adaptado (capo N)"` inline on `sm+` and wrapping into a compact full-width sub-row inside `<header ref={barRef}>` on `< 640px` strictly when `adaptedFromCapo !== null`.
  - Inline chord tokens inside `PlaybackCanvas` render strictly as non-interactive visual `<span>` badges (zero hovercards, zero modals, zero audio).
- **FR-3 (Show/hide chords, override-or-store derivation & hybrid blocks):**
  - `showChords = sessionShowChords ?? defaultPlaybackShowChords` (static `aria-label="Mostrar acordes"` + `aria-pressed`, disabled on `0` chords).
  - Pure `buildPlaybackBlocks(lines, showChords)`: pairs `chords-only` + immediately following `lyric` into `'chord-lyric-pair'` when visible; omits `'chords-only'` lines and renders `'chord-lyric'` as pure lyrics while **preserving all original `'blank'` lines verbatim** when hidden.
  - **Instrumental chords-only fallback (`hiddenChordsOnlySheet === true`):** Auto-pauses engine, releases Wake Lock, disables transport, and displays `"Esta hoja solo contiene acordes y actualmente están ocultos."` + 1-click `"Mostrar acordes"` button (session-only).
- **FR-4 (Strict original format preservation — zero text wrapping):**
  - `whitespace-pre` on all lyric/chord lines, `flex-nowrap` on inline `chord-lyric` rows, and `w-max min-w-full` inside `overflow-auto` `PlaybackCanvas` with unobstructed native horizontal scrollbar above `PlaybackControlBar`.
- **FR-5 (Auto-scroll speed curve, `shadcn/ui` `Slider` & sub-pixel rAF engine):**
  - `speed = sessionSpeed ?? defaultPlaybackScrollSpeed` (`1..10`, step `0.5`, default `3`), synced via `usePreferencesStore.subscribe` inside `attachRoot` until overridden in session.
  - Progressive curve `playbackSpeedToPixelsPerSecond(speed, fontScalePercentage)`: `(12 + t * 68 + t * t * 100) * (fontScalePercentage / 100)` (`12` → `180 px/s`), floating-point `virtualScrollTop` accumulator (`dt <= 0.1s`), independent of sheet `tempo` BPM.
  - Adjusting `<Slider />` while paused updates velocity without auto-starting.
- **FR-6 (Transport, inertia-safe manual scroll handoff, immersive hiding, WCAG 2.1.4 shortcuts & Wake Lock):**
  - Opens paused; `"Iniciar"` / `"Pausar"` / `"Reiniciar"` action button (`min-h-11`, no `aria-pressed`) + `"Volver al inicio"` (resets both `scrollTop = 0` and `scrollLeft = 0`, guarding smooth scroll against `isAtEnd` flicker via `isScrollingToTop`); on short sheets where `maxScrollTop <= 1` (`!isVerticallyScrollable`), pressing `"Iniciar"` or `Space` does not start an idle loop and politely announces `CHORD_SHEET_COPY.playbackStatus.alreadyFitsScreen` (`"La hoja ya cabe completa en pantalla."`); auto-pauses at bottom (`isAtEnd = true`, announces `"Fin de la hoja de acordes"`); manual scroll to bottom while paused syncs `isAtEnd = true`, and manual scroll up clears `isAtEnd = false`.
  - Programmatic scroll cancels any active smooth scroll on `play()`, writes `scrollTop` only (never `scrollLeft`), yields during wheel/touch/scrollbar drag (`window` `pointerup`) and coasting inertia until `scrollend` (or `180ms` inactivity fallback), then re-anchors `virtualScrollTop = el.scrollTop` and continues forward.
  - `"Ocultar controles"` hides `PlaybackTopBar` and `PlaybackControlBar` into a floating corner pill (`"Mostrar controles"` + Play/Pause/Restart) while keeping an open desktop `PlaybackChordsPanel` visible, applying boundary-safe `engine.adjustScrollTopBy(-/+barHeight)` (skipping jump when `scrollTop <= 1` or `isAtEnd` so line 1 stays anchored at top and `"Reiniciar"` stays intact at bottom, re-measuring mounted `topBarElRef` on restore for rotation safety) and deterministic keyboard focus handoff (WCAG 2.4.3).
  - **WCAG 2.1.4-compliant keyboard shortcuts (zero global single-letter shortcuts):** Yields completely while mobile `Sheet` is open; `Space` (`!event.repeat`, excluding `ctrlKey`/`metaKey`/`altKey`/`shiftKey` so `Shift+Space` page-up stays native, focus outside interactive controls) reads live `engine.getSnapshot().isPlaying` to toggle Play/Pause; `Escape` restores hidden controls.
  - Acquires `navigator.wakeLock.request('screen')` while playing, re-acquires on `visibilitychange`, and releases on pause/end/hidden-chords-only/non-scrollable/unmount (degrading silently where unsupported).
- **FR-7 (Progressive upper-third highlight & zero-void short-song behavior):**
  - Controlled exclusively from `/settings` (`playbackHighlightEnabled`, default `true`; no viewer toggle).
  - Compact top padding (line 1 starts at top); independent `[data-slot="playback-lines"]` measurement computes `isVerticallyScrollable` and conditional `leadOutHeightPx = Math.max(0, Math.round(clientHeight * 0.68 - bottomPadding))` rendered **only** when `highlightEnabled && isVerticallyScrollable` (zero fake scrollbars on short songs; auto-pauses if `isVerticallyScrollable` drops `true → false` while playing).
  - Focal anchor starts at line 1 (`scrollTop <= 1`), clamps to last block at bottom, and ramps smoothly to `32%` (`resolveActiveBlockIndex`). Active block applies `data-playback-active="true"`, `aria-current="location"`, `3px` primary left border, tinted backdrop (with solid-backed `bg-background/95 dark:bg-background` chord pills guaranteeing WCAG 2.2 AA contrast across all 5 palettes), and `opacity-100`; inactive blocks use `opacity-55` (`0.85` under `prefers-contrast: more`). When disabled: zero highlight or dimming effects.
- **FR-8 (Reused session-only `ReaderFontScaleControls size="stage"`):**
  - `fontScale = sessionFontScale ?? defaultReaderFontScale` (`sm`–`xl`), locking `engine.setSessionFontScale(nextScale, { recalculate: false })` synchronously on click and deferring post-commit DOM `recalculateLayout()` via a tracked, unmount-cancelled `requestAnimationFrame` for the current session only without mutating `/settings`.

## 4. Non-Functional Requirements

- **Accessibility (WCAG 2.2 AA + SC 2.1.4):** Semantic `<div role="region">` dock with `role="group"` clusters (no `role="toolbar"` conflict with `<Slider>`), static `aria-label` + `aria-pressed` toggles, action-only transport/fullscreen/hide labels, zero global single-character shortcuts, deterministic focus handoff (`2.4.3`), `≥ 40–44px` coarse-pointer targets, AA contrast across all 5 accents, `prefers-reduced-motion`, `prefers-reduced-transparency`, `prefers-contrast: more`, zero `jest-axe` violations.
- **Performance & Security (`Constitution §6`, `§7`):** Lazy route chunk keeping initial entry bundle `< 200 kB` gzipped; `LCP < 2.5s`, `INP < 200ms`, `CLS < 0.1`; `0` per-pixel React re-renders (snapshot diffing in `playbackEngine`), `{ passive: true }` scroll/wheel/touch listeners, `returnTo` validated via `^\/(?!\/)`, zero `useEffect`, zero new dependencies, coverage `≥ 90%`.

## 5. UI/UX & Canonical Spanish Copy

- **Top bar:** `"Salir"`, `"Adaptado (capo N)"`, `"Pantalla completa"` / `"Salir de pantalla completa"`, `"Ocultar controles"` / `"Mostrar controles"`
- **Control dock (`"Controles de reproducción"`):** `"Iniciar"` / `"Pausar"` / `"Reiniciar"`, `"Volver al inicio"`, `"Velocidad de desplazamiento"` (`"Lento"` / `"Rápido"` / `"Velocidad <v> de 10"`), `"Guitarra"` / `"Piano"`, `"Bajar un semitono"` / `"Subir un semitono"` / `"Restablecer transposición al tono original"`, `"Acordes"` (`"Mostrar acordes"`), `"Diagramas"` (`"Mostrar diagramas de acordes"`), `"Esta hoja no tiene acordes"`, `"Sin acordes para transponer"`
- **Empty/hidden stage:** `"Esta hoja solo contiene acordes y actualmente están ocultos."` + `"Mostrar acordes"`
- **Live announcements (`role="status"`):** `"Desplazamiento automático iniciado"`, `"Desplazamiento automático pausado"`, `"Fin de la hoja de acordes"`, `"De vuelta al inicio de la hoja"`, `"La hoja ya cabe completa en pantalla."`, `"Acordes visibles en esta sesión"`, `"Acordes ocultos en esta sesión"`, `"Diagramas de acordes visibles en esta sesión"`, `"Diagramas de acordes ocultos en esta sesión"`, `"Controles ocultos"`, `"Controles visibles"`, `"Pantalla completa activada"`, `"Pantalla completa desactivada"`, plus symmetrical viewing-instrument, transposition, and font-scale announcements.

## 6. Acceptance Criteria

- **AC-1:** Launches from Detail (preserving & restoring temporary transposition/instrument on `"Salir"` or Back while resetting on `F5`) and List (preserving filters), rendering edge-to-edge (`100dvh × 100vw`) with unobstructed horizontal scrollbar and optional Fullscreen auto-exiting on route leave.
- **AC-2:** `showChords`, desktop `diagrams`, `speed`, and `fontScale` inherit `/settings` defaults (including cold Firestore hydration) until touched in session, after which overrides remain strictly session-only; `PlaybackChordsPanel` renders zero audio buttons and persists on desktop when controls are hidden.
- **AC-3:** Auto-scroll advances smoothly via sub-pixel rAF across `1..10`, yields cleanly to manual vertical/horizontal scroll with native inertia (`scrollend` + `180ms`), resumes forward from the user's new offset without snapping back, and auto-pauses at end.
- **AC-4:** Current-line highlight (enabled/disabled strictly in `/settings`) starts at line 1, tracks the `32%` upper-third band, pairs chord+lyric lines, adds zero fake scrollbars on short songs, and applies zero visual effect when disabled.
- **AC-5:** Strict zero wrapping (`whitespace-pre`, `flex-nowrap`, `w-max min-w-full`) preserves exact original spacing and blank lines across all viewports (`320px`..`2560px`).
- **AC-6:** Live viewing-instrument switcher (`size="stage"`) and `-11..+11` transposition update canvas, top-bar badges (including mobile `< 640px` adaptation sub-row with boundary-safe `scrollTop` compensation), and silent diagrams at `0ms` with near-50k parity and zero Firestore/`/settings` mutations.
- **AC-7:** `"Ocultar controles"` compensates `scrollTop` and hands off focus cleanly; `Space`/`Escape` honor WCAG 2.1.4 and yield to open mobile `Sheet`; Screen Wake Lock manages active playback cleanly; zero `useEffect`, zero `jest-axe` violations, and ≥ 90% coverage.

## 7. Edge Cases

- **EC-1:** Short song fitting within one viewport → `leadOutHeightPx === 0`, zero fake scrollbar, pressing `"Iniciar"` or `Space` politely announces `"La hoja ya cabe completa en pantalla."` without entering a spinning playback loop.
- **EC-2:** Speed `1` on 120Hz displays advances smoothly via float `virtualScrollTop`.
- **EC-3:** Manual vertical flick/wheel/scrollbar drag (releasing pointer outside canvas) during active playback yields until inertia ends and resumes forward without snapping back.
- **EC-4:** Instrumental chords-only sheet with chords hidden (including toggled off mid-playback) pauses engine, releases Wake Lock, disables transport, and shows 1-click `"Mostrar acordes"` recovery.
- **EC-5:** Sections-only or `0`-chord sheet disables `Acordes`, `Diagramas`, `ReadingInstrumentSwitcher`, and `Transposición`, locking `effectiveViewInstrument = sheet.instrument` even against tampered `location.state`.
- **EC-6:** Tampered `returnTo` (`https://evil.com`, `//evil.com`), out-of-range `transposeSemitones`, or invalid `viewInstrument` sanitize safely; leaving `/play` to any non-Detail route prunes `playbackDetailHandoff` automatically.
- **EC-7:** Mobile `< 640px` adaptation sub-row toggle preserves `scrollTop = 0` at top, preserves `isAtEnd` at bottom, cancels duplicate rAF on rapid toggles, and re-measures header height after rotation.
- **EC-8:** Auth expiry or concurrent remote deletion (`403`/`404`) transitions immediately to neutral `ChordSheetNotFound` (checked before cached `sheet`, linking back to `/chord-sheets` + preserved `fromSearch`) and tears down rAF, Wake Lock, `ResizeObserver`, Fullscreen, and handoff cleanly.
- **EC-9:** On mobile `< 640px`, live transposition without Guitar-capo → Piano adaptation (`adaptedFromCapo === null`) keeps top-bar context badges hidden (`hidden sm:flex`) to protect lyric height, while the transposition offset readout (`±N st`) stays visible in `PlaybackControlBar`.
- **EC-10:** Pressing `Escape` while both `controlsHidden === true` and browser native Fullscreen (`document.fullscreenElement`) are active yields to browser Fullscreen exit first, leaving controls hidden until a second `Escape` (or `"Mostrar controles"`) restores them.
- **EC-11:** Direct URL navigation to `/chord-sheets/:id/play` (without `location.state.returnOrigin`) defaults `"Salir"` to `/chord-sheets/:id` and never writes to `playbackDetailHandoff`.

## 8. Test Plan

- **Unit & integration (Vitest):** `tests/features/chord-sheets/{playbackContent,playbackEngine,ChordSheetPlaybackPage}.test.ts(x)` covering progressive speed curve (`12–180 px/s`), sub-pixel float rAF accumulation, inertia-safe manual scroll handoff (`scrollend` + `180ms`), short-song `leadOutHeightPx === 0`, instrumental chords-only auto-pause & recovery, live transposition & `ReadingInstrumentSwitcher size="stage"` + Guitar-capo→Piano adaptation, boundary-safe mobile `deltaHeight` compensation, `Ocultar controles` focus & rotation-safe restore, WCAG 2.1.4 `Space`/`Escape` (incl. mobile `Sheet` & Fullscreen yield), Wake Lock, `playbackDetailHandoff` pruning, and zero audio controls rendered (`≥ 90%` coverage).
- **Accessibility (`jest-axe`):** Zero violations across visible controls, hidden floating pill, open desktop diagrams pane, mobile `Sheet`, and `320×640` viewport.
- **E2E (Playwright):** `tests/e2e/playback-viewer.spec.ts` verifying Detail/List launch, auto-scroll transport, speed slider, Guitar Capo 2 → Piano adaptation + `+1 st` + `320×640` mobile sub-row, Detail round-trip restoration, and `F5` reset.

## 9. Out of Scope

- Audio synthesis, backing tracks, or metronomes inside `/play` (strictly visual).
- Persisted transposition or viewing-instrument settings in `/settings`, BPM-driven auto-scroll speed, manual Wake Lock toggle, or single-letter global shortcuts.
- Interactive chord hovercards/modals on inline lyrics, click-to-jump-to-line, foot-pedal/MIDI page turners, or multi-song setlist queues.
