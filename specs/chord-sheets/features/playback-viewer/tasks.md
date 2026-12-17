# Tasks — Chord Sheet Live Stage Playback Viewer

**Module:** [`chord-sheets`](../../module.md)
**Feature:** `playback-viewer`
**Spec:** [`spec.md`](./spec.md)
**Plan:** [`plan.md`](./plan.md)

---

## Phase 1 — Playback Content Engine, Handoff & Imperative Scroll Controller
- [x] **T1.1** Extend `interfaces/chordSheet.interface.ts` (`ChordSheetPlaybackNavState`), `utils/chordSheetConstants.ts` (`CHORD_SHEETS_ROUTES.play`, Spanish Playback Viewer copy, symmetrical `viewInstrumentCapoAdaptedStatus` & `viewInstrumentCapoRelativeStatus`), `components/chords/ReaderFontScaleControls.tsx` (`size?: 'default' | 'stage'`), `components/chords/ReadingInstrumentSwitcher.tsx` (`size?: 'default' | 'stage'`, compact `< sm` icon mode with non-nested per-button tooltips when enabled, `pointer-coarse:min-h-10`, omitting `"Original"` in `'stage'`), and `components/chords/UsedChordsPanel.tsx` (`disableAudio?: boolean`).  
  Refs: FR-1, FR-2, FR-8 (D6). Done when: all extensions compile with zero visual regression to Detail/Editor `'default'` mode.
- [x] **T1.2** Create pure `utils/playbackContent.ts` (`buildPlaybackBlocks` preserving original `blank` lines verbatim, `playbackSpeedToPixelsPerSecond`, `resolveFocalY`, `resolveActiveBlockIndex`, `PLAYBACK_FOCAL_RATIO`) and `utils/playbackDetailHandoff.ts` (`set`, `peek`, `clear`, `prunePlaybackDetailReturnState`), and wire mount-ref pruning in `layouts/ChordSheetsLayout.tsx`.  
  Refs: FR-1, FR-3, FR-5, FR-7 (D4, D8). Done when: `playbackContent.test.ts` passes 100%.
- [x] **T1.3** Create zero-React `utils/playbackEngine.ts` (rAF sub-pixel accumulator, `getScrollMetrics`, cold-load `usePreferencesStore.subscribe` inside `attachRoot`, atomic `adjustScrollTopBy`, inertia-safe `scrollend` + `180ms` fallback with `window` `pointerup`, horizontal `scrollLeft` independence, dual-axis `scrollToTop`, independent `[data-slot="playback-lines"]` `isVerticallyScrollable` + `leadOutHeightPx` + auto-pause on `true → false`, `isAtEnd` clear on scroll up, Fullscreen API + unmount exit, Screen Wake Lock, snapshot diffing) and thin `hooks/usePlaybackController.ts` (`useSyncExternalStore` + React 19 ref callbacks).  
  Refs: FR-5..FR-7, EC-1..EC-4 (D2..D4). Done when: `playbackEngine.test.ts` passes ≥ 90% coverage.

## Phase 2 — Stage UI Components, Route & Session Orchestration
- [x] **T2.1** Build `components/playback/PlaybackTopBar.tsx` (single-DOM `playback-context-badges` with conditional mobile `< 640px` adaptation sub-row inside `<header ref={barRef}>`, Fullscreen button, `Ocultar controles`), `components/playback/PlaybackChordsPanel.tsx` (desktop collapsible left aside persisting on hide + mobile left `Sheet` wrapping `<UsedChordsPanel disableAudio />`), `components/playback/PlaybackCanvas.tsx` (zero-wrap `whitespace-pre` / `flex-nowrap` / `w-max min-w-full`, non-interactive chords, progressive highlight/dimming, instrumental chords-hidden notice), and `components/playback/PlaybackControlBar.tsx` (`role="region"`, `Slider`, `ReadingInstrumentSwitcher size="stage"`, `Transposición`, `Acordes`, `Diagramas`, `ReaderFontScaleControls size="stage"`, and floating corner pill).  
  Refs: FR-2..FR-8 (D1, D6, D7). Done when: all 4 components pass unit and `jest-axe` checks with zero audio controls rendered.
- [x] **T2.2** Build `pages/ChordSheetPlaybackPage.tsx` (keyed session, override-or-store derivations, `hasChords`-gated `effectiveViewInstrument`, unbounded in-memory transposition, boundary-safe rAF-debounced `deltaHeight` & rotation-safe `topBarElRef` compensation, symmetrical capo announcements, WCAG 2.1.4 `Space`/`Escape` handlers yielding to mobile `Sheet`, `playbackDetailHandoff` sync + browser-synced unmount pruning, loading/404/retry states) and register lazy `:chordSheetId/play` in `routes/chordSheets.routes.tsx`.  
  Refs: FR-1..FR-8, AC-1..AC-7 (D5..D8). Done when: `ChordSheetPlaybackPage.test.tsx` passes 100% with zero `useEffect`.

## Phase 3 — Automated Tests, Quality Gates & Sign-Off
- [x] **T3.1** Complete unit, integration, `jest-axe`, and Playwright E2E coverage across `tests/features/chord-sheets/{playbackContent,playbackEngine,ChordSheetPlaybackPage}.test.ts(x)` and `tests/e2e/playback-viewer.spec.ts` (including Guitar Capo 2 `[F]` → Piano `[G]` + `+1 st` + `320×640` mobile adaptation, fullscreen `Escape`, `Shift+Space`, boundary-safe `Ocultar/Mostrar controles`, remote `403`/`404` teardown, and Detail handoff + `F5` reset).  
  Refs: AC-1..AC-7, EC-1..EC-11. Done when: `pnpm test:coverage` (≥ 90%), `pnpm e2e tests/e2e/playback-viewer.spec.ts`, `pnpm typecheck`, `pnpm lint`, and `pnpm build` (`< 200 kB` entry chunk) pass 100%.
- [ ] **T3.2** Record explicit user sign-off on `chord-sheets/playback-viewer` to promote status from `Implemented` to `Done`.  
  Refs: Constitution §4. Done when: user signs off and status is updated in `spec.md` and `specs/README.md`.
