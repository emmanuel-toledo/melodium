# Plan — 010 Chord Sheet Playback Viewer (`Visor de reproducción de hojas de acordes`)

## 1. Architecture & Boundaries

- Strictly `app → features → shared`; **zero cross-feature imports**; **zero React effects** (`useEffect`, `useLayoutEffect`, `useInsertionEffect`, `useEffectEvent`); **zero new npm dependencies** (`shadcn/ui` `Slider` uses already-installed `radix-ui`; Fullscreen API, Screen Wake Lock API, `scrollend`, `ResizeObserver`, and `requestAnimationFrame` are native browser standards).
- Playback viewer lives cleanly inside `app/src/features/chord-sheets/` (keeping its public API `export { chordSheetsRoutes }` completely unchanged):
  ```text
  shared/constants/preferences.ts           (+3 scalar playback preference keys, bounds, sanitizers & formatPlaybackSpeed)
        ▲
  shared/stores/preferences.store.ts        (10 synced preferences persisted + pendingFields + logout reset)
        ▲
  shared/components/shadcn/ui/slider.tsx    (official shadcn/ui Radix Slider with Thumb ARIA forwarding, shared by settings & chord-sheets)
        ▲
        ├── features/settings/              (Visor de reproducción subsection, PlaybackSettingsPreview, needsSchemaBackfill sync)
        └── features/chord-sheets/
              ├── utils/playbackContent.ts       (pure block pairing, chord hiding, speed curve, progressive focal resolver)
              ├── utils/playbackDetailHandoff.ts (ephemeral one-shot in-memory Detail round-trip state — never survives F5)
              ├── utils/playbackEngine.ts        (pure TS rAF auto-scroll, store subscription, inertia-safe handoff, exact 32% lead-out, Fullscreen, WakeLock)
              ├── hooks/usePlaybackController.ts (useSyncExternalStore + React 19 ref-callback cleanup — zero useEffect)
              ├── components/playback/{PlaybackTopBar, PlaybackCanvas, PlaybackControlBar}.tsx
              └── pages/ChordSheetPlaybackPage.tsx (/chord-sheets/:chordSheetId/play)
  ```
- `app/src/app/layouts/RootLayout.tsx` extends its declarative route-handle support with `layoutMode: 'playback'` (`hideSidebar: true, hideHeader: true`), omitting `PortalSidebar`, global `<header>`, and `<footer>` while remaining the sole owner of `<ScrollRestoration />`, the skip link, and `<main id="main-content">`.
- `firestore.rules` updates `userPreferences/{userId}` validation from 8 fields to **11 fields** (`hasAll` + `hasOnly`, identical on `create` and `update`, `5/5` audited), paired with `needsSchemaBackfill` full-`setDoc` upgrade in `features/settings`.

## 2. Shared Additions & Promotion Gate Record (`react-shared`)

Every addition under `app/src/shared/` satisfies `Constitution §3`, `react-stack`, and all 3 `react-shared` promotion gate criteria: (1) actively consumed by **2 features** (`settings` and `chord-sheets`), (2) strictly domain-agnostic, and (3) zero imports from `app` or any feature.

| Shared Path (`app/src/shared/`) | Consumers | Notes |
| :--- | :--- | :--- |
| `components/shadcn/ui/slider.tsx` | `settings`, `chord-sheets` | Official `shadcn/ui` `Slider` added via CLI (`radix-maia`, backed by already-installed `radix-ui`; zero new npm dependencies), forwarding accessible thumb props (`aria-label` / `aria-labelledby` / `aria-valuetext`) onto `[role="slider"]`. Exposes `onValueChange` (1:1 live adjustment) and `onValueCommit` (single Firestore write & announcement on release in `/settings`). |
| `constants/preferences.ts` (extended) | `settings`, `chord-sheets`, `shared/stores` | Adds `PLAYBACK_SCROLL_SPEED_{MIN,MAX,STEP}`, `DEFAULT_PLAYBACK_SCROLL_SPEED`, `isPlaybackScrollSpeed`, `sanitizePlaybackScrollSpeed`, `formatPlaybackSpeed`, and extends `SyncedUserPreferences` / `DEFAULT_PREFERENCES` / `sanitizePreferences` / `isDefaultPreferences`. |
| `stores/preferences.store.ts` (extended) | `settings`, `chord-sheets`, `app/bootstrap` | Adds `playbackShowChords`, `playbackScrollSpeed`, `playbackHighlightEnabled`, their setters, `pendingFields` tracking, `hydrateFromRemote`, `resetPreferences`, and `clearAuthenticatedPreferences`. |

## 3. File Layout

### Specs & Traceability (`specs/`)
- `specs/010-chord-sheet-playback-viewer/{spec.md, plan.md, task.md}` — [NEW / UPDATED `v1.2.1`] formal specification (with `§9 Test Plan`), technical plan, and task breakdown.
- `specs/README.md` — [MODIFY] register `010-chord-sheet-playback-viewer`.
- `specs/004-portal-sidebar/spec.md`, `specs/005-chord-sheets-list/spec.md`, `specs/006-chord-sheet-detail/spec.md`, `specs/007-configuration/spec.md` — [MODIFY] complete lockstep amendment notes referencing Spec `010-chord-sheet-playback-viewer` (`Constitution §4`).

### Security Rules (`firestore.rules`)
- `firestore.rules` — [MODIFY] add `isValidPlaybackScrollSpeed(speed)` and expand `isValidUserPreferences(data)` `hasAll`/`hasOnly` to the exact 11 fields on both `create` and `update` (audited `5/5`).

### Shared Layer & Global CSS (`app/src/shared/`, `app/src/index.css`)
- `app/src/shared/components/shadcn/ui/slider.tsx` — [NEW] added via `shadcn` CLI (`radix-maia`) with accessible thumb ARIA forwarding.
- `app/src/shared/constants/preferences.ts` — [MODIFY] playback speed bounds/validators/formatter and 10-field `SyncedUserPreferences`.
- `app/src/shared/stores/preferences.store.ts` — [MODIFY] 3 new persisted/synced fields + setters + logout reset.
- `app/src/index.css` — [MODIFY] `@media (prefers-reduced-transparency: reduce)` for `[data-slot='playback-top-bar']`, `[data-slot='playback-control-bar']`, `[data-slot='playback-floating-pill']`, and `@media (prefers-contrast: more)` for active/inactive playback highlight blocks.

### Settings Feature (`app/src/features/settings/`)
- `apis/services/preferences.service.ts` — [MODIFY] compute `needsSchemaBackfill: boolean` on `RemotePreferencesSnapshot` when a remote doc is missing any key in `SYNCED_PREFERENCE_KEYS`.
- `utils/initPreferencesSync.ts` — [MODIFY] track `needsSchemaBackfill` and force full 11-field `setDoc` on next write when upgrading a legacy 8-field doc (preserving genuine `403` error reporting).
- `utils/settingsConstants.ts` — [MODIFY] canonical Spanish copy, pace descriptors (`1–2.5 Lento`, `3–6.5 Moderado`, `7–10 Rápido`), reset dialog copy, and live-region announcements for the 3 playback settings.
- `components/PlaybackSettingsPreview.tsx` — [NEW] self-contained mini stage preview (`"Vista previa del visor"`, zero imports from `features/chord-sheets`) reacting live to `playbackShowChords`, `playbackHighlightEnabled`, `readerFontScale`, `theme`, and `accentColor` (keeping `SettingsMusicalPreview.tsx` strictly focused on Reading/Studio).
- `components/ReadingStudioSection.tsx` — [MODIFY] add **Visor de reproducción** subsection (`Switch` show chords, `Switch` highlight, `shadcn` `Slider` default speed using base-keyed `draftSpeed` on `onValueChange` + `onValueCommit`, paired with `PlaybackSettingsPreview`).
- `pages/SettingsPage.tsx` — [MODIFY] wire new preference selectors/setters into `ReadingStudioSection` and `isDefaultPreferences`.

### App Composition (`app/src/app/`)
- `app/src/app/layouts/RootLayout.tsx` — [MODIFY] add `layoutMode: 'playback'` (`hideSidebar: true, hideHeader: true`) full-viewport shell branch preserving `<ScrollRestoration />`, skip link, and `<main id="main-content">`.

### Chord Sheets Feature (`app/src/features/chord-sheets/`)
- `interfaces/chordSheet.interface.ts` — [MODIFY] add `ChordSheetPlaybackNavState` (`returnTo`, `returnOrigin: 'detail' | 'list'`, `transposeSemitones`, `viewInstrument`).
- `utils/chordSheetConstants.ts` — [MODIFY] add `CHORD_SHEETS_ROUTES.play(id)` and Spanish Playback Viewer copy/announcements/tooltips.
- `components/chords/ReaderFontScaleControls.tsx` — [MODIFY] add optional `size?: 'default' | 'stage'` prop (`'stage'` provides mobile `44px`-ergonomic targets in `PlaybackControlBar` without altering Detail/Editor density).
- `utils/playbackContent.ts` — [NEW] pure `buildPlaybackBlocks` (preserving original `blank` lines verbatim when hiding chords), `playbackSpeedToPixelsPerSecond`, `resolveFocalY`, `resolveActiveBlockIndex` (deterministic edge/gap tie-breaking), `PLAYBACK_FOCAL_RATIO`.
- `utils/playbackDetailHandoff.ts` — [NEW] tiny ephemeral in-memory `<StrictMode>`-safe handoff (`setPlaybackDetailReturnState`, `peekPlaybackDetailReturnState`, `clearPlaybackDetailReturnState`) restoring Detail transposition/instrument on `"Salir"` or browser Back while naturally clearing on mount commit, `F5` reload, Edit, or sign-out.
- `utils/playbackEngine.ts` — [NEW] pure TypeScript imperative playback engine (rAF float accumulator, `usePreferencesStore.subscribe` inside `attachRoot` for cold-load speed/font-scale sync, atomic `adjustScrollTopBy(delta)` for drift-free bar hide/show compensation, inertia-safe `scrollend` + `180ms` inactivity fallback handoff with `window` `pointerup`, horizontal `scrollLeft` independence, `scrollToTop` resetting both `scrollTop` & `scrollLeft`, independent `[data-slot="playback-lines"]` `isVerticallyScrollable` + exact `leadOutHeightPx` calculation + auto-pause on `true → false` transition, `isAtEnd` clear on manual scroll up, Fullscreen API toggle/listener/unmount exit, Screen Wake Lock lifecycle, snapshot diffing, deterministic cleanup).
- `hooks/usePlaybackController.ts` — [NEW] thin `useSyncExternalStore` + React 19 ref-callback hook wrapping `playbackEngine.ts` (zero `useEffect`).
- `components/playback/PlaybackTopBar.tsx` — [NEW] translucent flex top bar (`shrink-0`, `Salir`, truncated `<h1>`, stage key/capo badges, conditional browser Fullscreen action button, `Ocultar controles` with focus ref).
- `components/playback/PlaybackCanvas.tsx` — [NEW] flex-1 `overflow-auto` canvas starting line 1 cleanly at the top (unobstructed native horizontal scrollbar), independent `[data-slot="playback-lines"]` wrapper + conditional trailing `leadOutHeightPx` spacer (only when `highlightEnabled && isVerticallyScrollable`), strict `whitespace-pre` / `flex-nowrap` / `w-max min-w-full` no-wrap blocks, non-interactive chord pills, conditional highlight/dimming, and instrumental chords-hidden recovery banner.
- `components/playback/PlaybackControlBar.tsx` — [NEW] compact translucent flex bottom bar (`shrink-0`, `role="region"`, `role="group"` clusters: Play/Pause/Restart action button, `Volver al inicio`, `shadcn` `<Slider />` + formatted speed readout, static-label `aria-pressed` `Acordes` toggle, reused `<ReaderFontScaleControls size="stage" />`) + minimal floating corner pill (`right-4 bottom-5`, mirroring `Reiniciar`/disabled state + focus handoff ref) when controls are hidden.
- `pages/ChordSheetPlaybackPage.tsx` — [NEW] lazy route screen with loading/404/retry states, keyed `ChordSheetPlaybackSession`, override-or-store session derivation, inherited transposition/instrument state + ephemeral `playbackDetailHandoff` save on unmount when `returnOrigin === 'detail'`, atomic `adjustScrollTopBy(-/+topBarHeight)` on top-bar hide/show + deterministic focus handoff, WCAG 2.1.4-compliant `Space` (ignoring `event.repeat` & modifiers)/`Escape` keyboard handlers, mid-playback instrumental chords-hidden pause, and single polite `role="status"` live region.
- `routes/chordSheets.routes.tsx` — [MODIFY] lazy-load `ChordSheetPlaybackPage` at `:chordSheetId/play` with `handle: { layoutMode: 'playback', hideSidebar: true, hideHeader: true }`.
- `components/detail/ChordSheetDetailHeader.tsx` & `pages/ChordSheetDetailPage.tsx` — [MODIFY] add compact responsive `"Reproducir"` CTA forwarding `{ fromSearch, returnTo, returnOrigin: 'detail', transposeSemitones, viewInstrument }`, and read `peekPlaybackDetailReturnState(sheet.id)` inside `ChordSheetDetailContent` `useState` initializers + clear via mount ref callback (`<StrictMode>`-safe, zero `useEffect`, resets cleanly on `F5` reload).
- `components/list/ChordSheetsTable.tsx` — [MODIFY] add quick `"Reproducir"` icon link in desktop table and mobile stacked rows forwarding `{ fromSearch, returnTo, returnOrigin: 'list' }` while keeping `320px` mobile reflow clean.

### Tests (`app/tests/`)
- `tests/shared/preferences.store.test.ts` — [MODIFY] 10 synced preferences, speed validation/formatting, `isDefaultPreferences`, logout isolation, legacy 7-field `localStorage` rehydration.
- `tests/features/settings/{preferences.service,initPreferencesSync,SettingsPage}.test.ts(x)` — [MODIFY] `needsSchemaBackfill` 11-field `setDoc` upgrade, genuine `403` error reporting, new playback settings UI + `Slider` thumb ARIA/`onValueCommit`/`draftSpeed` reset + `"Moderado"` at `3`, `PlaybackSettingsPreview` reactivity, `SettingsMusicalPreview` isolation, 10-field reset, `jest-axe`.
- `tests/rules/firestore.rules.test.ts` — [MODIFY] 11-field `userPreferences/{userId}` red-team audit (valid int/half-step floats, rejected out-of-range/non-half-step/string speeds, non-boolean flags, missing/extra keys, cross-user & delete denials).
- `tests/app/RootLayout.test.tsx` — [MODIFY] verify `layoutMode: 'playback'` omits sidebar/header/footer while retaining skip link & `<main>`.
- `tests/features/chord-sheets/{playbackContent,playbackEngine}.test.ts` — [NEW] exhaustive unit coverage of block pairing/chord hiding/blank preservation, speed curve, progressive focal resolver, `playbackDetailHandoff` one-shot consume, rAF sub-pixel accumulation, cold-load `usePreferencesStore.subscribe` velocity sync, inertia-safe `scrollend` + fallback manual scroll handoff, horizontal scroll independence, `scrollToTop` dual-axis reset, conditional `isVerticallyScrollable` + exact `leadOutHeightPx` + auto-pause on `true → false`, `isAtEnd` transitions, Fullscreen API + unmount exit, Wake Lock, and teardown.
- `tests/features/chord-sheets/ChordSheetPlaybackPage.test.tsx` — [NEW] full CA-01..CA-07 integration, cold-load hydration vs session-override lock, non-interactive chords, zero text wrapping, short-song no-fake-scroll (`EC-1`), instrumental chords-hidden mid-playback pause & recovery, sections-only sheet (`EC-15`), flex hide/show `scrollTop` compensation + focus handoff, WCAG 2.1.4-compliant `Space`/`Escape` shortcuts (asserting zero single-letter global shortcuts), loading/404/retry, `jest-axe`.
- `tests/features/chord-sheets/{ChordSheetDetailPage,ChordSheetsListPage}.test.tsx` — [MODIFY] verify `"Reproducir"` entry links, forwarded state, ephemeral Detail restoration on return from `/play`, and clean reset on reload (`F5`)/Edit.
- `tests/e2e/playback-viewer.spec.ts` — [NEW] end-to-end Playwright + Firebase Emulators suite covering Settings defaults + dedicated preview + `"Moderado"` at `3` + reload persistence + reset, Detail round-trip restoration + `F5` reset + List entry points, fullscreen flex shell (unobstructed horizontal scrollbar), zero wrapping + horizontal scroll, auto-scroll play/pause + speed slider, manual scroll handoff, highlight enabled vs disabled, session-only isolation, and `320×640` mobile reflow.

## 4. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | Dedicated `/chord-sheets/:chordSheetId/play` route (symmetric with `/edit`) with `handle: { layoutMode: 'playback', hideSidebar: true, hideHeader: true }`, 3-part flex layout with `scrollTop` compensation on bar hide/show, optional browser Fullscreen API button, and automatic `exitFullscreen()` on unmount | Yields true `100dvh × 100vw` canvas on every platform (including iOS Safari), keeps desktop native horizontal scrollbars 100% unobstructed and `320px` mobile lyrics uncovered, prevents visual jumps when hiding/showing controls, keeps top-level landmarks owned by `RootLayout`, and never leaves other pages trapped in browser fullscreen. | FR-1, FR-6, AC-1, EC-11, EC-16 |
| D2 | Official `shadcn/ui` `Slider` (`slider.tsx`, Radix-based, forwarding ARIA props to `[role="slider"]` thumb) consumed by `settings` and `chord-sheets`, with base-keyed `draftSpeed` + `onValueCommit` in `/settings` | Strictly honors `Constitution §3` (`shadcn/ui` first) and `react-stack` with zero new npm dependencies, guarantees `axe-core` compliance on `[role="slider"]`, and commits a single Firestore write + announcement on drag release without risking stale draft state on Reset/cancel/sign-out. | FR-5, FR-9, §6, AC-3, EC-13 |
| D3 | Imperative external `playbackEngine.ts` + `useSyncExternalStore` + React 19 ref-callback cleanup + `usePreferencesStore.subscribe` inside `attachRoot` (zero `useEffect`) | Satisfies Melodium's strict zero-`useEffect` policy (`Constitution §3`, `react-effects`), keeps live engine velocity synchronized on cold Firestore hydration without `useEffect`, and enables 100% deterministic unit testing of rAF ticks, manual handoff, `ResizeObserver`, Fullscreen, and Wake Lock cleanup. | FR-5, FR-6, FR-10, AC-10, EC-9 |
| D4 | Sub-pixel `virtualScrollTop` float accumulator + inertia-safe `scrollend` / `180ms` inactivity handoff + `window` `pointerup` + dual-axis `scrollToTop` | Prevents slow speeds (`12 px/s` at 120Hz = `0.1 px/frame`) from stalling under integer truncation, lets native iOS/macOS touch/trackpad momentum coast smoothly to rest before auto-scroll re-anchors and resumes forward without snapping back, and cleanly resets both `scrollTop` and `scrollLeft` on `"Volver al inicio"`. | FR-5, FR-6, AC-4, EC-2, EC-3, EC-4 |
| D5 | Zero top void on open + progressive upper-third focal anchor (`32%`) + exact `leadOutHeightPx` (`clientHeight * 0.68 - bottomPadding`) measured on independent `[data-slot="playback-lines"]` | Maximizes usable screen space on open (`CA-01`), keeps short songs strictly non-scrollable (`EC-1`), lands the last block accurately at `32%` on every screen height, prevents ResizeObserver feedback loops, and auto-pauses cleanly if shrinking content makes a sheet non-scrollable. | FR-7, AC-5, EC-1, EC-9 |
| D6 | Override-or-store session derivation (`override ?? storeDefault`) for `showChords`, `speed`, and `fontScale` (reusing `ReaderFontScaleControls size="stage"`) keyed by `sheet.id` | Solves cold-load Firestore hydration races automatically before user interaction while locking every viewer change strictly to the session once touched (never mutating `/settings` or Firestore). | FR-3, FR-5, FR-8, AC-2, AC-3, AC-7, EC-9 |
| D7 | Semantic `<div role="region">` + `role="group"` clusters in `PlaybackControlBar`, static `aria-label="Mostrar acordes"` + `aria-pressed`, action-only Play/Fullscreen/Hide labels, WCAG 2.1.4-compliant `Space`/`Escape`-only shortcuts, and deterministic focus handoff | Avoids `role="toolbar"` arrow-key conflict with `<Slider>` and native `disabled` buttons, complies strictly with WCAG 2.2 Level A SC 2.1.4 (zero single-letter global shortcuts), obeys APG toggle naming rules, and satisfies WCAG 2.4.3 focus management when chrome hides/restores. | FR-3, FR-6, §4, EC-13 |
| D8 | Ephemeral `<StrictMode>`-safe in-memory `playbackDetailHandoff.ts` (`peek` in `useState` + `clear` on mount ref callback) for Detail round-trip restoration (`"Salir"` & browser Back) | Restores active temporary transposition and viewing instrument reliably under React 19 `<StrictMode>` double-invoked initializers while guaranteeing `F5` reload, direct URL visit, and `"Editar"` round-trips still reset cleanly to `0 st` (`Spec 006 AC-5` preserved intact). | FR-1, AC-1, EC-10 |
| D9 | Dedicated self-contained `PlaybackSettingsPreview.tsx` + `"Moderado"` pace at default `3` + explicit 19-value speed rules in `firestore.rules` + `needsSchemaBackfill` full-`setDoc` upgrade (no `403` masking) | Clarifies playback-only preference scope in `/settings`, labels default speed accurately, achieves `5/5` audited security validation across both `int` and `float` speeds, and upgrades legacy 8-field docs cleanly after `initialSnapshotSettled` without hiding genuine permission errors. | FR-9, AC-9, EC-12 |
| D10 | Strict no-wrap (`whitespace-pre`, `flex-nowrap`, `w-max min-w-full`) + preserved original `blank` lines + mid-playback instrumental chords-hidden pause + automatic Screen Wake Lock | Fulfills `CA-06` faithfully without altering Detail/Editor wrapping, handles instrumental hide cleanly during active playback, and prevents screen dimming during hands-free live performance. | FR-2, FR-3, FR-4, FR-6, AC-6, AC-8, EC-6 |
