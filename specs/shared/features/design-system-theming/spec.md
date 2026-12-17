# Spec — Design System, Theming & Preferences Store

**Module:** [`shared`](../../module.md)
**Feature:** `design-system-theming`
**Status:** Implemented
**Legacy Origin:** `001-login-mvp` (`FR-8`, `FR-9`), `002-home-mvp` (`FR-8`, `FR-12`), `004-portal-sidebar` (`FR-10`), `006-chord-sheet-detail` (`FR-7`), `007-configuration` (`FR-3`..`FR-6`, `FR-12`), `010-chord-sheet-playback-viewer` (`FR-5`, `FR-8`, `FR-9`)

---

## 1. Overview & Goal

Provide Melodium's unified visual foundation, anti-FOUC theming pipeline, global toast notification surface, and consolidated client preferences store (`usePreferencesStore`):

1. **Dual theme & 5 curated OKLCH accent palettes:** Verified WCAG 2.2 AA contrast across `light` and `dark` themes for **Violeta Estudio** *(default)*, **Índigo Eléctrico**, **Esmeralda Acústica**, **Ámbar Vintage**, and **Coral Escenario**, with pre-paint anti-FOUC execution in `app/index.html`, dynamic mobile `<meta name="theme-color">`, and official violet preservation on `/login`.
2. **Consolidated preferences store (`usePreferencesStore`):** Single domain-agnostic Zustand store persisted under `localStorage['melodium:preferences']` storing all **11 synced user preferences** (`theme`, `accentColor`, `readerFontScale`, `leftHandedChords`, `detailChordsPanelMode`, `editorLeftPanelMode`, `editorRightPanelMode`, `playbackShowChords`, `playbackShowChordDiagrams`, `playbackScrollSpeed`, `playbackHighlightEnabled`) plus sync queue metadata (`ownerUid`, `pendingFields`, `needsSeed`), safe `try/catch` storage with one-time legacy key migration/cleanup, cross-tab `window.storage` synchronization, and imperative DOM syncing (`initPreferencesDom()`).
3. **Global UI controls & feedback:** Top-bar `ThemeToggle` quick shortcut synchronized bidirectionally with `/settings`, single root Sonner `<AppToaster />`, OS text scaling (`<meta name="text-scale" content="scale" />`), mobile-native touch defaults, and reduced-motion / reduced-transparency / high-contrast CSS baselines.

## 2. User Stories

- As a musician on any screen (including `/login`), I can switch themes (`Sistema`, `Modo día`, `Modo noche`) from the top bar without page reload flicker and have my preference persist locally and across devices.
- As a musician customizing Melodium's accent color, every authenticated screen and brand gradient harmonizes seamlessly with accessible contrast while `/login` retains Melodium's official violet identity.
- As a user receiving feedback from any feature, I see accessible, theme-synchronized Sonner toasts positioned cleanly for desktop and mobile with a manual close button.

## 3. Functional Requirements

- **FR-1 (14-token OKLCH accent matrix & accessibility media queries in `app/src/index.css`):**
  - Define light and dark CSS custom properties for all 5 palettes (`violet` on base `:root` / `.dark`, plus `:root[data-accent="..."]` / `.dark[data-accent="..."]` for `indigo`, `emerald`, `amber`, `coral`) covering all 14 accent-dependent tokens: `--primary`, `--primary-foreground`, `--accent`, `--accent-foreground`, `--ring`, `--sidebar`, `--sidebar-primary`, `--sidebar-primary-foreground`, `--sidebar-accent`, `--sidebar-border`, `--sidebar-ring`, `--page-ambient-glow`, `--brand-gradient`, and `--brand-gradient-ink`.
  - Guarantee sRGB WCAG 2.2 AA contrast across all 10 combinations: `≥ 4.5:1` for primary/sidebar foregrounds, primary text on card/background, primary text on tinted chord/section pills (`bg-primary/14`, `dark:bg-primary/22`), solid-backed pills inside active highlighted playback rows, and light/dark destructive badges; `≥ 7:1` for white text on `--brand-gradient` and `--brand-gradient-ink` on white; `≥ 3:1` for focus rings and slider tracks (WCAG 1.4.11).
  - Place `@media (prefers-contrast: more)` **after** all `[data-accent]` blocks targeting `:root, :root[data-accent]` and `.dark, .dark[data-accent]` so `--page-ambient-glow: none` and playback high-contrast overrides always win.
  - Define `@media (prefers-reduced-transparency: reduce)` solid surface fallbacks for `[data-slot='app-header']`, `[data-slot='portal-sidebar']`, `[data-slot='detail-studio-bar']`, `[data-slot='editor-studio-bar']`, `[data-slot='chord-library-toolbar']`, `[data-slot='playback-top-bar']`, `[data-slot='playback-control-bar']`, and `[data-slot='playback-floating-pill']`.
  - Define `.studio-scroll` (`overscroll-behavior: contain`, `scrollbar-gutter: stable`, accessible scrollbar tokens) and mobile-native baseline (`-webkit-tap-highlight-color: transparent`, `touch-action: manipulation`).
- **FR-2 (Anti-FOUC pre-paint script & mobile metadata in `app/index.html`):**
  - Include `viewport-fit=cover`, `<meta name="color-scheme" content="light dark" />`, `<meta name="text-scale" content="scale" />`, and a single dynamic `<meta name="theme-color" content="#ffffff" />`.
  - Pre-paint inline script reads `localStorage['melodium:preferences']` (wrapping `JSON.parse` in its own `try/catch` so corrupt JSON falls back cleanly to legacy `localStorage['theme']`), applies `.dark`, `documentElement.style.colorScheme`, `<meta name="color-scheme">` (`'light dark'` when `system`, else `'light'`/`'dark'`), and `<meta name="theme-color">` (`#ffffff` light / `#171717` dark) before first paint, and applies non-violet `data-accent` strictly when `!/^\/login\/?$/.test(window.location.pathname)` and `ownerUid !== null`.
- **FR-3 (Shared preference constants & formatting in `shared/constants/preferences.ts`):**
  - Single source of truth for `THEME_PREFERENCES`, `ACCENT_COLORS`, `READER_FONT_SCALES` (`sm: 88%`, `md: 100%`, `lg: 119%`, `xl: 138%`), `DEFAULT_READER_FONT_SCALE` (`'md'`), `STUDIO_PANEL_MODES` (`'auto' | 'open' | 'closed'`), `PLAYBACK_SCROLL_SPEED_MIN` (`1`), `PLAYBACK_SCROLL_SPEED_MAX` (`10`), `PLAYBACK_SCROLL_SPEED_STEP` (`0.5`), `DEFAULT_PLAYBACK_SCROLL_SPEED` (`3`), `DEFAULT_PREFERENCES` (11 synced fields), `PREFERENCES_STORAGE_KEY` (`'melodium:preferences'`), and `formatPlaybackSpeed(speed)` (`"3"`, `"3.5"`, `"10"`).
- **FR-4 (Consolidated `usePreferencesStore` & `initPreferencesDom` in `shared/stores/preferences.store.ts`):**
  - Persists all 11 synced preference fields plus `ownerUid: string | null`, `pendingFields: SyncedPreferenceKey[]`, `needsSeed: boolean`, and `explicitUnauthTheme: boolean` under `localStorage['melodium:preferences']`.
  - Keeps ephemeral runtime state out of storage: `systemTheme`, `resolvedTheme`, `syncStatus` (`'idle' | 'loading' | 'saving' | 'synced' | 'error'`), `syncError`, `failedPhase`, `localChangeId`, `retrySyncRequestId`, `lastAnnouncement`.
  - All preference mutators short-circuit no-op updates (value unchanged) to avoid redundant `localChangeId` increments and Firestore writes:
    - `setTheme` sets `explicitUnauthTheme: true` when unauthenticated (including on `/login` while `session.loading === true` even if a stale `ownerUid` was cached) and only short-circuits when `state.theme === theme && (isAuth || state.explicitUnauthTheme)`.
    - `resetPreferences()` clears `explicitUnauthTheme: false` and short-circuits when already at `isDefaultPreferences(state) && !state.explicitUnauthTheme && (!isAuth || state.pendingFields.length === 0)`.
  - `createMigratingPreferencesStorage()` wraps all storage calls in `try/catch` (degrading cleanly under `SecurityError`/`QuotaExceededError`), clears corrupt JSON before falling back to one-time migration and removal of legacy keys (`theme`, `melodium:chord-sheet-detail-ui`, `melodium:chord-sheet-editor-ui`), and validates every field with safe fallback defaults.
  - Exposes `isDefaultPreferences(state)` comparing strictly the 11 visible synced fields, plus `clearAnnouncement()` for pathname-transition cleanup.
  - `initPreferencesDom()` and exported `syncPreferencesDom(pathnameOverride?)` (wired to `router.subscribe(...)` in `bootstrap.ts` and `RootLayout`'s `<main>` mount ref) synchronize `.dark`, `colorScheme`, `<meta name="color-scheme">`, `<meta name="theme-color">`, `systemTheme`, `resolvedTheme`, auth- and route-gated `data-accent` (always `'violet'` on `/login/?`; preserves persisted `accentColor` while `session.loading && ownerUid !== null` to eliminate reload accent FOUC), `window.matchMedia('(prefers-color-scheme: dark)')` (guarded for environments without `matchMedia`), and `window.addEventListener('storage', ...)` cross-tab rehydration (including `event.key === null` from `localStorage.clear()`, zero `useEffect`).
- **FR-5 (Global `ThemeToggle` quick shortcut & global live region):**
  - Mounted in `RootLayout`'s top header on both public and authenticated routes (`44×44px` target).
  - Cycles `'system' → 'light' → 'dark'` via `usePreferencesStore`, uses unified Spanish vocabulary (`"sistema"`, `"modo día"`, `"modo noche"`, e.g. `aria-label="Cambiar tema. Actual: modo día. Siguiente: modo noche"`), and emits a polite store announcement (`lastAnnouncement`) rendered by `RootLayout`'s `GlobalStatusAnnouncer` on non-`/settings` routes and by `SettingsPage`'s `settings-live-status` on `/settings` (keyed by `lastAnnouncement.id` so consecutive identical messages re-announce).
- **FR-6 (Single global Sonner `<AppToaster />`):**
  - Mounted once at root in `App.tsx`, reading `resolvedTheme` from `usePreferencesStore` and responsive position via `useMediaQuery('(min-width: 640px)')` (`bottom-right` desktop, `top-center` mobile), with `closeButton` enabled and zero `useEffect`.

## 4. Non-Functional Requirements

- **Performance (`Constitution §6`):** Zero FOUC on load (`CLS < 0.1`); `LCP < 2.5s`, `INP < 200ms`; zero external theming libraries (initial entry bundle `< 200 kB` gzipped); zero React effects (`useEffect`).
- **Accessibility (WCAG 2.2 AA):** Verified sRGB AA contrast across all 10 accent/theme combinations, `prefers-reduced-motion`, `prefers-reduced-transparency`, `prefers-contrast: more`, OS text scaling without setting root `font-size`, and manual toast dismiss (`closeButton`).
- **Engineering:** Strictly inside `shared/` (`app/index.html`, `app/src/index.css`, `app/src/shared/`); zero feature imports; unit coverage `≥ 90%`.

## 5. UI/UX & Canonical Spanish Copy

- **Theme labels (`ThemeToggle`):** `"sistema"`, `"modo día"`, `"modo noche"`
- **`ThemeToggle` ARIA & announcement copy:** `"Cambiar tema. Actual: <actual>. Siguiente: <siguiente>"`; polite announcements `"Tema cambiado a Modo día"`, `"Tema cambiado a Modo noche"`, `"Tema cambiado a Sistema (actualmente Modo día|Modo noche)"`
- **`AppToaster` ARIA labels:** `"Notificaciones"` (`containerAriaLabel`), `"Cerrar notificación"` (`closeButtonAriaLabel`)
- **Accent IDs:** `violet`, `indigo`, `emerald`, `amber`, `coral` (Spanish display labels owned in `settings` UI)

## 6. Acceptance Criteria

- **AC-1:** Switching theme via `ThemeToggle` or `/settings` immediately updates `<html class="dark">`, `colorScheme`, `<meta name="theme-color">`, `resolvedTheme`, `AppToaster`, and persists in `localStorage['melodium:preferences']` with zero FOUC on reload.
- **AC-2:** `systemTheme` tracks OS `prefers-color-scheme` changes accurately even when a manual `light` or `dark` override is active.
- **AC-3:** Selecting any of the 5 accent palettes updates all 14 OKLCH tokens with AA contrast across authenticated routes, suppresses `--page-ambient-glow` under `prefers-contrast: more`, and keeps `/login` in official `violet` when unauthenticated.
- **AC-4:** Legacy keys (`theme`, `melodium:chord-sheet-detail-ui`, `melodium:chord-sheet-editor-ui`) migrate once into `melodium:preferences` and are deleted cleanly; corrupt JSON or disabled `localStorage` falls back to `DEFAULT_PREFERENCES` without throwing.
- **AC-5:** `<AppToaster />` renders a single root Sonner instance with `closeButton`, reactive theme, and responsive placement (`bottom-right` desktop / `top-center` mobile).

## 7. Edge Cases

- **EC-1:** Corrupt JSON, invalid enum values, or out-of-range `playbackScrollSpeed` in `localStorage` fall back per-field to `DEFAULT_PREFERENCES`.
- **EC-2:** `SecurityError` or `QuotaExceededError` on `localStorage` degrades silently to in-memory state.
- **EC-3:** Two offline tabs of the same browser synchronize `melodium:preferences` changes via `window.storage`.
- **EC-4:** Selecting `Modo noche` on a Light-OS phone updates `<meta name="theme-color">` to `#171717` immediately.
- **EC-5:** Reloading `/login` after signing out never flashes the previous user's accent color before paint.

## 8. Test Plan

- **Unit & integration (Vitest):** `tests/shared/preferences.store.test.ts` (all 11 fields, `explicitUnauthTheme`, no-op short-circuits, legacy key migration & removal, corrupt JSON / `SecurityError` / `localStorage.clear()` fallback, `initPreferencesDom` `.dark` / `color-scheme` / `theme-color` / zero-FOUC `data-accent` / cross-tab `storage`), `tests/shared/ThemeToggle.test.tsx`, `tests/shared/AppToaster.test.tsx`, `tests/shared/useMediaQuery.test.ts`, `tests/shared/designTokensContrast.test.ts` (automated sRGB WCAG AA math), plus shared infrastructure suites `tests/shared/{AccountAvatar,accountFormat,firestoreErrors}.test.ts(x)` (`≥ 90%` coverage).
- **Accessibility (`jest-axe`):** Zero violations on `ThemeToggle` and verified sRGB AA contrast across all 5 OKLCH palettes × 2 themes.
- **E2E (Playwright):** Covered in `tests/e2e/settings.spec.ts` and `tests/e2e/login.spec.ts` (zero-FOUC reload persistence, mobile `theme-color`, and `/login` violet identity preservation).

## 9. Out of Scope

- Settings page UI controls and Firestore synchronization logic (owned by `settings` module).
- Arbitrary user-supplied custom hex accent pickers.
