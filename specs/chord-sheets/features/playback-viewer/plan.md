# Plan — Chord Sheet Live Stage Playback Viewer

**Module:** [`chord-sheets`](../../module.md)
**Feature:** `playback-viewer`
**Spec:** [`spec.md`](./spec.md)

---

## 1. Architecture & Boundaries

- Strictly inside `app/src/features/chord-sheets/` (`app → features/chord-sheets → shared`), zero cross-feature imports, zero React effects (`useEffect`), zero new npm dependencies.
- Consumes shared `shadcn/ui` `Slider` (`slider.tsx`), `usePreferencesStore` (11 synced preferences), `useMediaQuery`, and `RootLayout`'s declarative `layoutMode: 'playback'` shell (`hideSidebar: true, hideHeader: true`).
- Imperative browser APIs (`requestAnimationFrame`, `ResizeObserver`, `scrollend`, `Fullscreen API`, `Screen Wake Lock API`, `usePreferencesStore.subscribe`) live in pure TypeScript `utils/playbackEngine.ts` bridged into React via `hooks/usePlaybackController.ts` (`useSyncExternalStore` + React 19 ref-callback cleanups).

## 2. File Layout

### Playback Engine, Hooks, Components & Page (`app/src/features/chord-sheets/`)
- `utils/playbackContent.ts` — Pure `buildPlaybackBlocks`, `playbackSpeedToPixelsPerSecond`, `resolveFocalY`, `resolveActiveBlockIndex`, `PLAYBACK_FOCAL_RATIO`.
- `utils/playbackDetailHandoff.ts` — `<StrictMode>`-safe ephemeral in-memory Detail return state (`set`, `peek`, `clear`, `prunePlaybackDetailReturnState`).
- `utils/playbackEngine.ts` — Imperative rAF sub-pixel engine (`getScrollMetrics`, `adjustScrollTopBy`, `recalculateLayout`, unified `maxScrollTop <= 1` scrollability threshold, smooth-scroll `isScrollingToTop` guard, unmount `isDisposed` isolation, cold-load store velocity subscription, inertia-safe `scrollend`/`180ms` handoff, `window` `pointerup`, independent `[data-slot="playback-lines"]` `isVerticallyScrollable` + `leadOutHeightPx`, Fullscreen API + unmount exit, Screen Wake Lock, snapshot diffing).
- `hooks/usePlaybackController.ts` — Thin `useSyncExternalStore` + React 19 ref-callback wrapper (zero `useEffect`).
- `components/playback/PlaybackTopBar.tsx` — Translucent flex top bar (`Salir`, truncated `<h1>`, single-DOM `playback-context-badges` with conditional mobile `< 640px` adaptation sub-row, Fullscreen toggle, `Ocultar controles`).
- `components/playback/PlaybackChordsPanel.tsx` — Collapsible desktop left pane (persisting on hide controls) and mobile `< lg` left `Sheet` wrapping `<UsedChordsPanel disableAudio />`.
- `components/playback/PlaybackCanvas.tsx` — Flex-1 `overflow-auto` zero-wrap stage (`whitespace-pre`, `flex-nowrap`, `w-max min-w-full`), independent `[data-slot="playback-lines"]`, conditional `leadOutHeightPx` spacer, non-interactive chords, highlight/dimming, instrumental chords-hidden notice.
- `components/playback/PlaybackControlBar.tsx` — Translucent flex bottom dock (`role="region"`, `role="group"` clusters: transport, `Slider`, `ReadingInstrumentSwitcher size="stage"`, `Transposición`, `Acordes`, `Diagramas`, `ReaderFontScaleControls size="stage"`) + floating corner pill when hidden.
- `pages/ChordSheetPlaybackPage.tsx` — Lazy-loaded `/chord-sheets/:chordSheetId/play` orchestrating keyed `ChordSheetPlaybackSession`, override-or-store derivations, `hasChords`-gated `effectiveViewInstrument`, boundary-safe rAF-debounced `deltaHeight` & rotation-safe `topBarElRef` compensation, WCAG 2.1.4 keyboard handlers, and `playbackDetailHandoff` sync + unmount pruning.

### Extended Module Files (`app/src/features/chord-sheets/`)
- `routes/chordSheets.routes.tsx` — Lazy `:chordSheetId/play` route (`layoutMode: 'playback', hideSidebar: true, hideHeader: true`).
- `layouts/ChordSheetsLayout.tsx` — Zero-`useEffect` mount ref invoking `prunePlaybackDetailReturnState(location.pathname)`.
- `components/chords/{ReaderFontScaleControls,ReadingInstrumentSwitcher,UsedChordsPanel}.tsx` — `size="stage"`, `groupSlot`, and `disableAudio` extensions.
- `interfaces/chordSheet.interface.ts` & `utils/chordSheetConstants.ts` — `ChordSheetPlaybackNavState`, `CHORD_SHEETS_ROUTES.play`, Spanish playback copy & symmetrical capo live announcements.

### Tests (`app/tests/`)
- `app/tests/features/chord-sheets/{playbackContent,playbackEngine}.test.ts`
- `app/tests/features/chord-sheets/ChordSheetPlaybackPage.test.tsx`
- `app/tests/e2e/playback-viewer.spec.ts`

## 3. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | 3-part flex column (`PlaybackTopBar` → stage body → `PlaybackControlBar`) + atomic `adjustScrollTopBy(-/+barHeight)` + optional Fullscreen API auto-exiting on unmount | Keeps native horizontal scrollbars unobstructed, prevents `320px` lyric overlap, avoids visual jump when hiding/showing controls, and never leaves other screens stuck in fullscreen. | FR-1, FR-6 |
| D2 | External imperative `playbackEngine.ts` + `useSyncExternalStore` + React 19 ref-callback cleanups + `usePreferencesStore.subscribe` | Enforces 100% zero-`useEffect` compliance, zero per-pixel React re-renders, cold-load velocity sync, and deterministic unit testing of rAF/observers/Wake Lock. | FR-5..FR-7 |
| D3 | Sub-pixel `virtualScrollTop` float accumulator + `scrollend` / `180ms` inactivity handoff + `window` `pointerup` | Prevents slow-speed stalls on 120Hz displays and lets native touch/trackpad momentum settle cleanly before continuing forward. | FR-5, FR-6, EC-2, EC-3 |
| D4 | Zero top void + progressive `32%` focal anchor + exact conditional `leadOutHeightPx` measured on independent `[data-slot="playback-lines"]` | Keeps line 1 visible on open, avoids fake scrollbars on short songs, prevents `ResizeObserver` loops, and auto-pauses if content shrinks non-scrollable. | FR-7, EC-1 |
| D5 | Override-or-store session derivation (`override ?? storeDefault`) + `hasChords`-gated `effectiveViewInstrument` | Handles late Firestore hydration cleanly before user interaction while strictly isolating session changes from `/settings` and preventing tampered `0`-chord flips. | FR-2, FR-3, FR-5, FR-8, EC-5 |
| D6 | `ReadingInstrumentSwitcher size="stage"` (compact `< sm` icons, non-nested per-button tooltips when enabled, uniform accessible names, `pointer-coarse:min-h-10`) + single-DOM mobile `< 640px` adaptation sub-row + boundary-safe rAF-debounced `deltaHeight` compensation | Prevents narrow mobile dock bloat, honors WCAG 4.1.2/4.1.3 & `mobile-native` touch targets, and keeps top/bottom/mid-song scroll positions rock-solid across instrument switches and rotations. | FR-2, EC-7 |
| D7 | Semantic `<div role="region">` dock + WCAG 2.1.4 `Space`/`Escape`-only shortcuts yielding to open mobile `Sheet` | Eliminates `role="toolbar"` conflict with Radix `<Slider>` and obeys WCAG 2.2 Level A SC 2.1.4 with zero single-letter global shortcuts. | FR-6, §4 |
| D8 | `<StrictMode>`-safe ephemeral `playbackDetailHandoff.ts` with `handoffRef` & `ChordSheetsLayout` pruning | Restores Detail session state on direct return from `/play` while guaranteeing `F5` reload and non-Detail exits never leak stale state. | FR-1, EC-6 |

## 4. Verification Strategy

- `cd app && pnpm typecheck && pnpm lint`
- `cd app && pnpm exec vitest run --coverage tests/features/chord-sheets/playbackContent.test.ts tests/features/chord-sheets/playbackEngine.test.ts tests/features/chord-sheets/ChordSheetPlaybackPage.test.tsx`
- `cd app && pnpm build && pnpm check:bundle` (verify complete `/login` static JS graph `< 200 kB` gzipped and lazy playback chunk)
- `cd app && pnpm e2e tests/e2e/playback-viewer.spec.ts`
