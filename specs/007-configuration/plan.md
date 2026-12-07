# Plan — 007 Platform Configuration

## 1. Architecture & Boundaries

- Strictly `app → features → shared`; **zero cross-feature imports**; **zero React effects** (`useEffect`, `useLayoutEffect`, `useInsertionEffect`, `useEffectEvent`).
- Follows the proven Melodium bootstrap pattern (`initAuthSession` in `features/auth` → `shared/stores/session.store.ts` ← `app/bootstrap.ts`):
  - **`app/src/shared/constants/preferences.ts`** owns scalar preference constants and types (`ThemePreference`, `ResolvedTheme`, `AccentColor`, `ReaderFontScale`, `StudioPanelMode`, `READER_FONT_SCALES`, `DEFAULT_READER_FONT_SCALE`, `DEFAULT_PREFERENCES`, `PREFERENCES_STORAGE_KEY`) as the single source of truth shared across `shared`, `features/settings`, and `features/chord-sheets`.
  - **`app/src/shared/stores/preferences.store.ts`** is the single domain-agnostic store for all 7 synced preferences, safe `localStorage` caching (`createMigratingPreferencesStorage()` with `try/catch` and legacy key cleanup), `systemTheme` vs `resolvedTheme`, `pendingFields`/`needsSeed` reload recovery, `lastAnnouncement` live-region state, and imperative DOM/cross-tab sync (`initPreferencesDom()`).
  - **`app/src/features/settings/`** owns the `/settings` UI, Firestore persistence service (`preferences.service.ts` with `setDoc` + field-level `updateDoc` + `onSnapshot`), and imperative zero-`useEffect` sync orchestrator (`initPreferencesSync.ts`).
  - **`app/src/app/bootstrap.ts`** composes `initPreferencesDom()`, `initAuthSession(...)`, and `initPreferencesSync()` with unified teardown.
  - **`firebase/firestore` code-splitting preserved:** `initPreferencesSync()` dynamically imports `preferences.service.ts` only when `useSessionStore` is authenticated, guarded by a `sessionGeneration` cancellation token.
- Adds `shadcn/ui` `Switch` (`switch.tsx`) and `RadioGroup` (`radio-group.tsx`) in `app/src/shared/components/shadcn/ui/` (backed by already-installed `radix-ui`; **zero new npm dependencies**).
- Retires duplicated preference stores (`shared/stores/theme.store.ts`, `features/chord-sheets/stores/chordSheetDetail.store.ts`, `features/chord-sheets/stores/chordSheetEditor.store.ts`) after migrating all consumer call sites to `usePreferencesStore`.

## 2. File Layout

### Security Rules & HTML/CSS Foundation
- `firestore.rules` — [MODIFY] add `isOwner`, `isValidUserPreferences` (8 fields), and `match /userPreferences/{userId}` with `allow list: if false` and `allow delete: if false` (`5/5` audited).
- `app/index.html` — [MODIFY] replace dual `theme-color` meta tags with single dynamic `<meta name="theme-color" content="#ffffff" />`; update pre-paint inline anti-FOUC script to read `melodium:preferences` (fallback to legacy `theme`), apply `.dark`/`colorScheme`/`theme-color`, and apply non-violet `data-accent` only when `pathname !== '/login'` and `ownerUid !== null`.
- `app/src/index.css` — [MODIFY] add complete 14-token light & dark `[data-accent="..."]` OKLCH blocks (`violet`, `indigo`, `emerald`, `amber`, `coral`) and place `@media (prefers-contrast: more)` afterward matching `:root, :root[data-accent]` and `.dark, .dark[data-accent]`.

### Shared Layer (`app/src/shared/`)
- `app/src/shared/components/shadcn/ui/switch.tsx` — [NEW] `shadcn` `Switch` primitive.
- `app/src/shared/components/shadcn/ui/radio-group.tsx` — [NEW] `shadcn` `RadioGroup` primitive.
- `app/src/shared/constants/preferences.ts` — [NEW] promoted scalar preference types, `READER_FONT_SCALES`, `DEFAULT_READER_FONT_SCALE`, `DEFAULT_PREFERENCES`, and storage keys.
- `app/src/shared/stores/preferences.store.ts` — [NEW] consolidated persisted preferences store, `createMigratingPreferencesStorage()` (with `try/catch` + legacy key removal), `initPreferencesDom()` (`.dark`, `colorScheme`, `<meta name="theme-color">`, auth-gated `data-accent`, `matchMedia`, `window.storage` cross-tab sync), and `isDefaultPreferences`.
- `app/src/shared/stores/theme.store.ts` — [DELETE] superseded by `preferences.store.ts`.
- `app/src/shared/components/ui/ThemeToggle.tsx` — [MODIFY] read/write `theme` via `usePreferencesStore`, unify accessible labels to `"sistema"`, `"modo día"`, `"modo noche"`, and emit polite announcement.
- `app/src/shared/components/feedback/AppToaster.tsx` — [MODIFY] read `resolvedTheme` from `usePreferencesStore`.

### App Shell & Routing (`app/src/app/` & `app/src/routes/`)
- `app/src/app/bootstrap.ts` — [MODIFY] wire `initPreferencesDom()`, `initAuthSession()`, and `initPreferencesSync()` with unified teardown.
- `app/src/app/constants/navigation.ts` — [MODIFY] move `settings` (`Configuración`) to `PORTAL_BOTTOM_NAV_LINKS` (`/settings`) and remove empty `PORTAL_BOTTOM_UPCOMING_ITEMS`.
- `app/src/app/layouts/PortalSidebar.tsx` — [MODIFY] render `PORTAL_BOTTOM_NAV_LINKS` via `SidebarNavLinkRow` in `portal-sidebar-bottom-list` and remove obsolete upcoming bottom loop.
- `app/src/routes/protected.router.tsx` — [MODIFY] compose `...settingsRoutes` under `RequireAuth`.

### Settings Feature (`app/src/features/settings/`)
- `app/src/features/settings/index.ts` — [NEW] minimal public API exporting `{ settingsRoutes, initPreferencesSync }`.
- `app/src/features/settings/interfaces/settings.interface.ts` — [NEW] option descriptor interfaces (`ThemeCardOption`, `AccentColorOption`, `FontScaleOption`, `StudioPanelOption`).
- `app/src/features/settings/apis/services/preferences.service.ts` — [NEW] Firestore `userPreferences/{uid}` read, full `setDoc` (seed/reset), partial field-level `updateDoc`, real-time `onSnapshot` subscriber, field sanitizer, and `mapFirestoreError` normalization.
- `app/src/features/settings/utils/settingsConstants.ts` — [NEW] canonical Spanish UI copy, live preview lyrics, toast IDs, announcement templates, and option descriptors.
- `app/src/features/settings/utils/initPreferencesSync.ts` — [NEW] zero-`useEffect` auth-aware real-time sync engine (immediate `getState()` startup check, `sessionGeneration` import guard, `pendingFields` non-dirty merge & reload flush, field-level `updateDoc` single-writer queue, route-scoped error toast, sign-out non-theme reset, and `resetAndSyncPreferences()`).
- `app/src/features/settings/layouts/SettingsLayout.tsx` — [NEW] feature layout owning `<Suspense>` and `<Outlet />`.
- `app/src/features/settings/routes/settings.routes.tsx` — [NEW] lazy-loaded `/settings` route with `errorElement: <RouteErrorBoundary />`.
- `app/src/features/settings/components/SettingsSyncBadge.tsx` — [NEW] compact header sync pill supporting all 5 `syncStatus` states (`idle` hidden, `loading`, `saving`, `synced`, `error` + `Reintentar`).
- `app/src/features/settings/components/ThemePreferenceCards.tsx` — [NEW] accessible `RadioGroup` (`RadioGroupItem` as full `<button role="radio">` card, zero `nested-interactive`) with 3 visual Melodium mini-mockup preview cards (`Sistema` reading `systemTheme`, `Modo día`, `Modo noche`).
- `app/src/features/settings/components/AccentColorPicker.tsx` — [NEW] accessible `RadioGroup` with 5 curated OKLCH accent swatches and non-color-only check indicators.
- `app/src/features/settings/components/SettingsMusicalPreview.tsx` — [NEW] self-contained live ChordPro verse snippet (`[Coro]`, non-interactive `<span>` chord chips, `rem`/`em` scaling) + live `C` major (`x32010`) accessible `<svg role="img">` fretboard diagram flipping cleanly between right-handed and left-handed modes.
- `app/src/features/settings/components/ReadingStudioSection.tsx` — [NEW] font scale `RadioGroup`, left-handed `Switch`, `SettingsMusicalPreview`, and 3 independent tri-state (`Automático` · `Abierto` · `Cerrado`) desktop studio panel `RadioGroup` rows (visible on all viewports).
- `app/src/features/settings/components/AccountResetSection.tsx` — [NEW] connected Google account card (`AccountAvatar`, `resolveAccountName`, `"Cerrar sesión"`) and `"Restablecer preferencias"` action card with section heading ref (`tabIndex={-1}`) for post-reset focus handoff.
- `app/src/features/settings/components/ResetPreferencesDialog.tsx` — [NEW] accessible confirmation `AlertDialog` with `onCloseAutoFocus` routing focus to section heading on confirm and back to trigger on cancel.
- `app/src/features/settings/pages/SettingsPage.tsx` — [NEW] editorial stacked-sections page composing Appearance, Reading & Musical Studio, Account & Reset, and store-driven polite `role="status"` announcements.

### Cross-App Integrations (Consumers of `usePreferencesStore` & Accent Tokens)
- `app/src/features/chord-sheets/types/chordSheet.type.ts` & `utils/chordSheetConstants.ts` — [MODIFY] re-export / consume promoted `ReaderFontScale`, `READER_FONT_SCALES`, and `DEFAULT_READER_FONT_SCALE` from `@/shared/constants/preferences`.
- `app/src/features/chord-sheets/components/chords/GuitarChordDiagram.tsx` — [MODIFY] add `leftHanded?: boolean`, mirror string X & gauge taper, clamp barre bounds (`Math.min`/`Math.max`), preserve upright text, add `", vista para zurdos"` `aria-label` + `data-left-handed`.
- `app/src/features/chord-sheets/components/chords/ChordDiagramCard.tsx` — [MODIFY] add optional `leftHanded?: boolean` prop defaulting to `usePreferencesStore((s) => s.leftHandedChords)` and forward to `GuitarChordDiagram`.
- `app/src/features/chord-sheets/pages/ChordSheetDetailPage.tsx` — [MODIFY] migrate `readerFontScale` and `detailChordsPanelMode` (`'auto' | 'open' | 'closed'`) to `usePreferencesStore`.
- `app/src/features/chord-sheets/components/editor/ChordSheetForm.tsx` — [MODIFY] migrate `readerFontScale`, `editorLeftPanelMode`, and `editorRightPanelMode` to `usePreferencesStore`.
- `app/src/features/chord-sheets/stores/chordSheetDetail.store.ts` — [DELETE] superseded by `preferences.store.ts`.
- `app/src/features/chord-sheets/stores/chordSheetEditor.store.ts` — [DELETE] superseded by `preferences.store.ts`.
- `app/src/features/home/components/HomeModuleCard.tsx` — [MODIFY] use `var(--brand-gradient)` on the Hero card surface.
- `app/src/features/chord-sheets/components/list/ChordSheetCreateBanner.tsx` — [MODIFY] use `var(--brand-gradient)` and `var(--brand-gradient-ink)`.
- *(Explicitly unchanged: `app/src/features/auth/pages/LoginPage.tsx` retains Melodium's official violet branding per Spec `001 §5`.)*

### Tests (`app/tests/`)
- `app/tests/rules/firestore.rules.test.ts` — [MODIFY] add full `userPreferences/{userId}` red-team audit suite (including `allow delete: if false` and partial `updateDoc`).
- `app/tests/shared/preferences.store.test.ts` — [NEW] replaces `theme.store.test.ts` with full coverage of all 7 preferences, `systemTheme`, safe storage & legacy migration/cleanup, `<meta name="theme-color">`, `window.storage`, and auth-gated `data-accent`.
- `app/tests/shared/theme.store.test.ts` — [DELETE] replaced by `preferences.store.test.ts`.
- `app/tests/features/chord-sheets/chordSheetDetail.store.test.ts` & `chordSheetEditor.store.test.ts` — [DELETE] replaced by `preferences.store.test.ts`.
- `app/tests/features/chord-sheets/components/chords/GuitarChordDiagram.test.tsx` — [NEW/MODIFY] test left-handed mirroring, full & partial barres, capo, upright text, ARIA labels, and `ChordDiagramCard` store + override.
- `app/tests/features/settings/preferences.service.test.ts` — [NEW] service `get`, `set`, partial `update`, `subscribe`, sanitization, and error mapping tests.
- `app/tests/features/settings/initPreferencesSync.test.ts` — [NEW] immediate startup check, lazy import + `sessionGeneration` cancellation, pre-snapshot & reload `pendingFields` protection, field-level `updateDoc` queue, route-scoped error toast, read/write retry recovery, and sign-out multi-account isolation.
- `app/tests/features/settings/SettingsPage.test.tsx` — [NEW] full UI, all 5 sync badge states, `systemTheme` accuracy, keyboard navigation, tri-state panels (desktop + mobile), reset focus handoff, offline unified reset toast, live announcements, and `jest-axe` tests.
- `app/tests/app/{PortalSidebar,bootstrap,router}.test.tsx`, `app/tests/shared/{ThemeToggle,AppToaster}.test.tsx`, `app/tests/features/chord-sheets/{ChordSheetDetailPage,ChordSheetCreatePage,ChordSheetEditPage}.test.tsx`, `app/tests/features/chord-sheets/components/editor/ChordSheetForm.test.tsx` — [MODIFY] align with `usePreferencesStore`, tri-state panels, active `/settings` link, and unified `ThemeToggle` labels.
- `app/tests/e2e/settings.spec.ts` — [NEW] Playwright E2E suite covering Settings, accent propagation, `/login` violet preservation, left-handed fretboard verification, tri-state panels, reset + focus, Firestore reload sync, and `320px` mobile reflow.
- `app/tests/e2e/{portal-navigation,chord-sheets,login}.spec.ts` — [MODIFY] align **Configuración** route navigation, `melodium:preferences` storage key (replacing `melodium:chord-sheet-editor-ui`), and unified `ThemeToggle` labels.

## 3. Complete Curated OKLCH Accent Token Matrix (`app/src/index.css`)

All 14 accent-dependent tokens are mathematically verified in sRGB for WCAG 2.2 AA compliance:
- `--primary-foreground` on `--primary` & `--sidebar-primary-foreground` on `--sidebar-primary`: **≥ 5.55:1** (light) / **≥ 6.26:1** (dark)
- `--primary` text on `--background` & tinted pills (`bg-primary/14` light, `dark:bg-primary/22` dark): **≥ 4.54:1** (light) / **≥ 5.08:1** (dark)
- `--accent-foreground` on `--accent`: **≥ 11.65:1** (light) / **≥ 14.17:1** (dark)
- White `#fff` on `--brand-gradient` & `--brand-gradient-ink` on `#fff`: **≥ 7.86:1** / **≥ 11.84:1**

### Core & Brand Gradient Tokens

| Accent (`data-accent`) | Mode | `--primary` / `--ring` / `--sidebar-primary` / `--sidebar-ring` | `--primary-foreground` / `--sidebar-primary-foreground` | `--accent` | `--accent-foreground` | `--brand-gradient` / `--brand-gradient-ink` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `violet` *(default)* | Light | `oklch(0.541 0.245 276.9)` | `oklch(1 0 0)` | `oklch(0.96 0.03 285)` | `oklch(0.32 0.12 285)` | `linear-gradient(155deg, oklch(0.46 0.2 292) 0%, oklch(0.34 0.16 302) 100%)` / `oklch(0.35 0.18 294)` |
| `violet` | Dark | `oklch(0.7 0.18 285)` | `oklch(0.21 0.06 285)` | `oklch(0.28 0.06 285)` | `oklch(0.985 0 0)` | *(same gradient & ink)* |
| `indigo` | Light | `oklch(0.49 0.21 258)` | `oklch(1 0 0)` | `oklch(0.955 0.03 258)` | `oklch(0.3 0.11 258)` | `linear-gradient(155deg, oklch(0.44 0.19 258) 0%, oklch(0.33 0.15 268) 100%)` / `oklch(0.34 0.16 258)` |
| `indigo` | Dark | `oklch(0.73 0.155 255)` | `oklch(0.19 0.05 258)` | `oklch(0.27 0.055 258)` | `oklch(0.985 0 0)` | *(same gradient & ink)* |
| `emerald` | Light | `oklch(0.45 0.135 162)` | `oklch(1 0 0)` | `oklch(0.955 0.03 162)` | `oklch(0.28 0.09 162)` | `linear-gradient(155deg, oklch(0.41 0.125 162) 0%, oklch(0.31 0.095 175) 100%)` / `oklch(0.31 0.1 162)` |
| `emerald` | Dark | `oklch(0.75 0.145 162)` | `oklch(0.18 0.04 162)` | `oklch(0.26 0.05 162)` | `oklch(0.985 0 0)` | *(same gradient & ink)* |
| `amber` | Light | `oklch(0.47 0.15 48)` | `oklch(1 0 0)` | `oklch(0.96 0.035 65)` | `oklch(0.31 0.1 48)` | `linear-gradient(155deg, oklch(0.43 0.14 48) 0%, oklch(0.33 0.11 38) 100%)` / `oklch(0.34 0.12 48)` |
| `amber` | Dark | `oklch(0.78 0.15 70)` | `oklch(0.2 0.05 55)` | `oklch(0.28 0.055 55)` | `oklch(0.985 0 0)` | *(same gradient & ink)* |
| `coral` | Light | `oklch(0.49 0.195 16)` | `oklch(1 0 0)` | `oklch(0.96 0.03 16)` | `oklch(0.32 0.12 16)` | `linear-gradient(155deg, oklch(0.44 0.175 16) 0%, oklch(0.33 0.135 8) 100%)` / `oklch(0.35 0.15 16)` |
| `coral` | Dark | `oklch(0.73 0.165 16)` | `oklch(0.2 0.05 16)` | `oklch(0.28 0.055 16)` | `oklch(0.985 0 0)` | *(same gradient & ink)* |

### Sidebar Surface & Ambient Glow Tokens

| Accent | Mode | `--sidebar` | `--sidebar-accent` | `--sidebar-border` | `--page-ambient-glow` (radial `ellipse 65% 90% at 50% 0%`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `violet` | Light | `oklch(0.985 0.004 285)` | `oklch(0.955 0.015 285)` | `oklch(0.915 0.008 285)` | `oklch(0.541 0.245 276.9 / 0.14)` → `0.05` → `transparent` |
| `violet` | Dark | `oklch(0.185 0.008 285)` | `oklch(0.255 0.018 285)` | `oklch(1 0 0 / 10%)` | `oklch(0.66 0.22 285 / 0.24)` → `oklch(0.54 0.2 292 / 0.09)` → `transparent` |
| `indigo` | Light | `oklch(0.985 0.004 258)` | `oklch(0.955 0.015 258)` | `oklch(0.915 0.008 258)` | `oklch(0.49 0.21 258 / 0.13)` → `0.05` → `transparent` |
| `indigo` | Dark | `oklch(0.185 0.008 258)` | `oklch(0.255 0.018 258)` | `oklch(1 0 0 / 10%)` | `oklch(0.68 0.18 255 / 0.22)` → `oklch(0.54 0.16 262 / 0.08)` → `transparent` |
| `emerald` | Light | `oklch(0.985 0.004 162)` | `oklch(0.955 0.015 162)` | `oklch(0.915 0.008 162)` | `oklch(0.45 0.135 162 / 0.13)` → `0.05` → `transparent` |
| `emerald` | Dark | `oklch(0.185 0.008 162)` | `oklch(0.255 0.018 162)` | `oklch(1 0 0 / 10%)` | `oklch(0.7 0.15 162 / 0.2)` → `oklch(0.54 0.13 170 / 0.08)` → `transparent` |
| `amber` | Light | `oklch(0.985 0.004 60)` | `oklch(0.955 0.016 60)` | `oklch(0.915 0.008 60)` | `oklch(0.47 0.15 48 / 0.13)` → `0.05` → `transparent` |
| `amber` | Dark | `oklch(0.185 0.008 55)` | `oklch(0.255 0.018 55)` | `oklch(1 0 0 / 10%)` | `oklch(0.74 0.15 65 / 0.2)` → `oklch(0.56 0.13 50 / 0.08)` → `transparent` |
| `coral` | Light | `oklch(0.985 0.004 16)` | `oklch(0.955 0.015 16)` | `oklch(0.915 0.008 16)` | `oklch(0.49 0.195 16 / 0.13)` → `0.05` → `transparent` |
| `coral` | Dark | `oklch(0.185 0.008 16)` | `oklch(0.255 0.018 16)` | `oklch(1 0 0 / 10%)` | `oklch(0.68 0.18 16 / 0.22)` → `oklch(0.54 0.15 10 / 0.08)` → `transparent` |

## 4. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | Single consolidated `shared/stores/preferences.store.ts` + `shared/constants/preferences.ts` replacing `theme.store.ts`, `chordSheetDetail.store.ts`, and `chordSheetEditor.store.ts` | Eliminates duplicated state, scale tables, and store-to-store sync loops across `ThemeToggle`, `SettingsPage`, `ChordSheetDetailPage`, and `ChordSheetForm`; passes `react-shared` promotion gate cleanly. | FR-5, FR-12, §6 |
| D2 | Custom `try/catch` `StateStorage` adapter (`createMigratingPreferencesStorage()`) for one-time legacy `localStorage` migration + key cleanup | Unlike Zustand `persist`'s `merge` (which is skipped when the new key returns `null`), a custom storage adapter reliably migrates `theme`, `melodium:chord-sheet-detail-ui`, and `melodium:chord-sheet-editor-ui`, deletes legacy keys to avoid stale resurrection, and safely handles `SecurityError`/`QuotaExceededError`. | FR-12, EC-1, EC-14 |
| D3 | Imperative `initPreferencesSync()` in `features/settings/utils/` wired into `app/bootstrap.ts` (zero `useEffect`) | Mirrors Melodium's approved `features/auth/utils/initAuthSession.ts` bootstrap precedent (explicit documented exception to `react-feature`'s pure-`utils/` default): keeps real-time Firestore sync active across every route without `useEffect`, runs initial `useSessionStore.getState()` check on startup, and uses `sessionGeneration` to cancel stale dynamic imports. | FR-12, EC-12, EC-13 |
| D4 | Lazy dynamic `import('../apis/services/preferences.service')` gated on `isAuthenticated` | Prevents `firebase/firestore` from entering the initial `/login` JS chunk, keeping entry bundle `< 200 kB` gzipped. | FR-12, AC-12 |
| D5 | Deterministic 8-field Firestore path `userPreferences/{userId}` with `allow list: if false` and `allow delete: if false` | Enables O(1) direct reads/writes (zero composite indexes), strict path-based ownership, least-privilege deletion ban (preventing `localStorage` resurrection loops), and `5/5` audited security rules supporting both full `setDoc` and partial `updateDoc`. | FR-11, EC-24 |
| D6 | Persisted `pendingFields` + non-dirty snapshot merging + field-level `updateDoc` single-writer queue | Prevents echo loops, protects pre-snapshot edits, in-flight optimistic edits, and reload-mid-save changes from being overwritten by stale remote snapshots, and prevents Device A's `theme` edit from clobbering Device B's `leftHandedChords` edit. | FR-12, EC-3..EC-8 |
| D7 | Sign-out resets non-theme preferences & clears `ownerUid`, preserving ONLY `theme` visually on `/login` | Keeps `/login` in official Melodium violet (`Spec 001 §5`), avoids harsh dark/light flash on logout, and eliminates cross-account leakage on shared browsers even when `ThemeToggle` is clicked on `/login`. | FR-4, FR-12, EC-2 |
| D8 | Route-scoped offline sync error toast (`/settings` only) + unified offline reset toast (`settings-reset-offline`) | Never disrupts live stage reading (`ChordSheetDetailPage`) or header theme clicks when offline; eliminates conflicting simultaneous success + error toasts on offline reset while keeping `"Sin sincronizar"` + `"Reintentar"` clear inside `/settings`. | FR-10, FR-12, EC-9, EC-10 |
| D9 | Three independent tri-state panel modes (`'auto' | 'open' | 'closed'`) replacing 5 booleans + hidden `hasCustom*` flags | Preserves Specs `003`/`006` responsive `lg`/`xl+` adaptation, removes hidden state desynchronization from `"Restablecer preferencias"`, eliminates cross-panel side effects in Editor, and remains visible/editable on mobile `< lg`. | FR-8, FR-10, EC-23 |
| D10 | Track `systemTheme` separately from `resolvedTheme` + dynamic `<meta name="theme-color">` + `window.storage` cross-tab sync | Ensures the **Sistema** preview card always displays the true OS preference even when overridden, keeps mobile status bars matched to forced themes, and synchronizes offline edits across open tabs. | FR-3, FR-4, FR-12, EC-15, EC-19, EC-20 |
| D11 | Keep `ThemeToggle` in `RootLayout` header with unified Spanish vocabulary (`"sistema"`, `"modo día"`, `"modo noche"`) | Gives one-click theme switching from any screen with 100% consistent interface vocabulary matching `/settings` cards. | FR-3, AC-3 |
| D12 | Complete 14-token OKLCH matrix + trailing `@media (prefers-contrast: more)` targeting `[data-accent]` | Guarantees verified sRGB WCAG 2.2 AA contrast across primary, tinted pills (`bg-primary/14`, `dark:bg-primary/22`), sidebar primary, and brand gradients (`HomeModuleCard`, `ChordSheetCreateBanner`), while preserving `prefers-contrast: more` override specificity. | FR-4, AC-4, EC-22 |
| D13 | Mathematical string-index mirroring + `Math.min`/`Math.max` barre clamping in `GuitarChordDiagram` + optional `leftHanded` prop on `ChordDiagramCard` | Mirrors frets, string gauges, open/muted markers, and full/partial barres accurately while keeping finger numerals, `"Tr. N"`, and `"Capo N"` upright and readable. | FR-6, AC-6, EC-16 |
| D14 | Self-contained `SettingsMusicalPreview` inside `features/settings` + `RadioGroupItem` full-card `<button role="radio">` | Delivers instant visual feedback for font scale + left-handed `C` major diagram with zero cross-feature imports and zero `nested-interactive` accessibility violations. | FR-3, FR-7, AC-5, AC-6 |
| D15 | `ResetPreferencesDialog` `onCloseAutoFocus` handoff to `<h2 id="settings-account-heading" tabIndex={-1}>` + store-backed `lastAnnouncement` | Prevents keyboard focus from dropping to `document.body` when `"Restablecer preferencias"` transitions to native `disabled`, and enables zero-`useEffect` live announcements from Settings, `ThemeToggle`, and async retry outcomes. | FR-10, FR-13, AC-9, EC-18 |
