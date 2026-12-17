# Tasks — Design System, Theming & Preferences Store

**Module:** [`shared`](../../module.md)
**Feature:** `design-system-theming`
**Spec:** [`spec.md`](./spec.md)
**Plan:** [`plan.md`](./plan.md)

---

## Phase 1 — `shadcn/ui` Foundation & Core Shared Primitives
- [x] **T1.1** Initialize `shadcn/ui` and install all Radix-backed primitives under `app/src/shared/components/shadcn/ui/` (`alert`, `alert-dialog`, `badge`, `button`, `card`, `dialog`, `input`, `label`, `popover`, `radio-group`, `select`, `separator`, `sheet`, `skeleton`, `slider` with thumb ARIA forwarding, `spinner`, `switch`, `table`, `textarea`, `tooltip`) with zero extra third-party wrappers and coverage exclusions configured in `app/vite.config.ts`.  
  Refs: Module §3.4. Done when: all 20 primitives compile cleanly under `pnpm typecheck` and `pnpm lint`.
- [x] **T1.2** Promote `app/src/shared/hooks/useMediaQuery.ts` (`useSyncExternalStore` over `window.matchMedia`, zero `useEffect`).  
  Refs: Module §3.4, FR-6. Done when: `tests/shared/useMediaQuery.test.ts` passes with 100% coverage.

## Phase 2 — OKLCH Design Tokens, Anti-FOUC & Mobile/A11y Baselines
- [x] **T2.1** Configure `app/src/index.css` with Tailwind CSS v4 dual-theme tokens, all 5 curated 14-token OKLCH `[data-accent="..."]` light/dark palettes (`violet`, `indigo`, `emerald`, `amber`, `coral`), trailing `@media (prefers-contrast: more)` specificity overrides, `@media (prefers-reduced-transparency: reduce)` fallbacks (`portal-sidebar`, `detail-studio-bar`, `chord-library-toolbar`, playback bars), `.studio-scroll`, and mobile-native tap/touch defaults.  
  Refs: FR-1, AC-3 (D5). Done when: AA contrast ratios pass verification across all 10 theme/accent pairs.
- [x] **T2.2** Update `app/index.html` with `viewport-fit=cover`, `<meta name="text-scale" content="scale" />`, single dynamic `<meta name="theme-color" content="#ffffff" />`, and pre-paint anti-FOUC inline script applying `.dark`, `colorScheme`, `theme-color`, and auth-gated `data-accent` (skipping `/login` and unowned cache).  
  Refs: FR-2, AC-1, EC-4, EC-5 (D4). Done when: reload tests verify zero FOUC and `/login` violet preservation.

## Phase 3 — Consolidated Preferences Store, `ThemeToggle` & `AppToaster`
- [x] **T3.1** Create `app/src/shared/constants/preferences.ts` defining all 11 synced preference defaults (`DEFAULT_PREFERENCES`), `READER_FONT_SCALES`, `STUDIO_PANEL_MODES`, `ACCENT_COLORS`, `THEME_PREFERENCES`, playback speed bounds, `formatPlaybackSpeed`, and storage keys.  
  Refs: FR-3 (D1). Done when: constants compile cleanly and are consumed across `shared`, `settings`, `chord-sheets`, and `chord-library`.
- [x] **T3.2** Create `app/src/shared/stores/preferences.store.ts` (`usePreferencesStore`, `createMigratingPreferencesStorage()` with `try/catch` + legacy key cleanup, `systemTheme` vs `resolvedTheme`, `pendingFields`/`needsSeed`, `isDefaultPreferences` across all 11 fields, `initPreferencesDom()` with `<meta name="theme-color">` and cross-tab `window.storage` sync) and delete retired `theme.store.ts`, `chordSheetDetail.store.ts`, and `chordSheetEditor.store.ts`.  
  Refs: FR-4, AC-1..AC-4, EC-1..EC-4 (D1..D4). Done when: `tests/shared/preferences.store.test.ts` passes with ≥ 90% coverage.
- [x] **T3.3** Build `app/src/shared/components/ui/ThemeToggle.tsx` backed by `usePreferencesStore` with unified Spanish labels (`"sistema"`, `"modo día"`, `"modo noche"`) and polite store announcements.  
  Refs: FR-5, AC-1. Done when: `tests/shared/ThemeToggle.test.tsx` passes.
- [x] **T3.4** Create `app/src/shared/components/feedback/AppToaster.tsx` mounting a single root Sonner `<Toaster />` with `closeButton`, reactive `resolvedTheme`, and `useMediaQuery` responsive positioning (`bottom-right` / `top-center`, zero `useEffect`).  
  Refs: FR-6, AC-5 (D6). Done when: `tests/shared/AppToaster.test.tsx` passes.

## Phase 4 — Verification & Sign-Off
- [x] **T4.1** Run `pnpm typecheck`, `pnpm lint`, zero-`useEffect` audit, `pnpm build && pnpm check:bundle`, and `pnpm test:coverage` across `tests/shared/{preferences.store,ThemeToggle,AppToaster,useMediaQuery,designTokensContrast}.test.ts(x)`.  
  Refs: Constitution §3, §5. Done when: all automated gates pass with ≥ 90% coverage.
- [ ] **T4.2** Record explicit user sign-off on `design-system-theming` to promote status from `Implemented` to `Done`.  
  Refs: Constitution §4. Done when: user signs off and status is updated in `spec.md` and `specs/README.md`.
