# Tasks — 007 Platform Configuration

## Phase 1 — Specs & SDD Traceability
- [x] **T1.1** Create `specs/007-configuration/{spec.md, plan.md, task.md}` and register `007-configuration` in `specs/README.md`.
- [x] **T1.2** Amend `specs/004-portal-sidebar/spec.md`, `specs/001-login-mvp/spec.md`, `specs/002-home-mvp/spec.md`, `specs/003-chord-sheets-mvp/spec.md`, `specs/005-chord-sheets-list/spec.md`, and `specs/006-chord-sheet-detail/spec.md` in lockstep (Constitution §4).

## Phase 2 — Firestore Security Rules & Design Tokens
- [x] **T2.1** Add `isOwner`, `isValidUserPreferences` (8 fields), and `match /userPreferences/{userId}` (`allow list: if false`, `allow delete: if false`) to `firestore.rules` and run a full `firebase-security-rules-auditor` check (`5/5`).
- [x] **T2.2** Add `userPreferences/{userId}` red-team unit tests (including `delete` deny and partial `updateDoc`) in `app/tests/rules/firestore.rules.test.ts` and verify `pnpm test:rules`.
- [x] **T2.3** Consult `modern-web-guidance` for dark mode / theme switching, radio cards, switch controls, and dialogs; update `app/src/index.css` with all 5 light/dark 14-token OKLCH accent blocks (`violet`, `indigo`, `emerald`, `amber`, `coral`) and place `@media (prefers-contrast: more)` afterward matching `:root, :root[data-accent]` and `.dark, .dark[data-accent]`.
- [x] **T2.4** Update `app/index.html` with single dynamic `<meta name="theme-color" content="#ffffff" />` and update the pre-paint anti-FOUC inline script to apply `.dark`/`colorScheme`/`theme-color` plus authenticated non-violet `data-accent` (skipping `/login` and unowned cache).
- [x] **T2.5** Tokenize brand gradient surfaces in `HomeModuleCard.tsx` and `ChordSheetCreateBanner.tsx` using `var(--brand-gradient)` / `var(--brand-gradient-ink)` (preserving `LoginPage.tsx` official violet branding).

## Phase 3 — Shared Preferences Constants, Store & `shadcn/ui` Primitives
- [x] **T3.1** Add `shadcn/ui` `switch.tsx` and `radio-group.tsx` in `app/src/shared/components/shadcn/ui/` (zero new npm dependencies).
- [x] **T3.2** Create `app/src/shared/constants/preferences.ts` (promoting `ReaderFontScale`, `READER_FONT_SCALES`, `DEFAULT_READER_FONT_SCALE`, `DEFAULT_PREFERENCES`, `StudioPanelMode`) and `app/src/shared/stores/preferences.store.ts` (`usePreferencesStore`, `createMigratingPreferencesStorage()` with `try/catch` + legacy key removal, `systemTheme` vs `resolvedTheme`, `pendingFields`, `lastAnnouncement`, `initPreferencesDom()` with `<meta name="theme-color">` and `window.storage` cross-tab sync, `isDefaultPreferences`).
- [x] **T3.3** Migrate `ThemeToggle.tsx` (unifying labels to `"sistema"`, `"modo día"`, `"modo noche"` + announcement) and `AppToaster.tsx` to `usePreferencesStore`, and delete `shared/stores/theme.store.ts`.

## Phase 4 — Cross-App Chord Sheets & Sidebar Integration
- [x] **T4.1** Extend `GuitarChordDiagram.tsx` with `leftHanded` mirroring (string X, gauge taper, `Math.min`/`Math.max` barre clamping, upright text, `", vista para zurdos"` ARIA label, `data-left-handed`) and extend `ChordDiagramCard.tsx` with optional `leftHanded?: boolean` defaulting to `usePreferencesStore((s) => s.leftHandedChords)`.
- [x] **T4.2** Migrate `ChordSheetDetailPage.tsx`, `ChordSheetForm.tsx`, `chordSheet.type.ts`, and `chordSheetConstants.ts` to promoted font-scale constants and tri-state `usePreferencesStore` (`detailChordsPanelMode`, `editorLeftPanelMode`, `editorRightPanelMode`); delete `chordSheetDetail.store.ts` and `chordSheetEditor.store.ts`.
- [x] **T4.3** Graduate **Configuración** in `app/src/app/constants/navigation.ts` and `app/src/app/layouts/PortalSidebar.tsx` to an active bottom-anchored `<NavLink to="/settings">`, removing empty `PORTAL_BOTTOM_UPCOMING_ITEMS`.

## Phase 5 — Settings Feature & Zero-`useEffect` Firestore Sync
- [x] **T5.1** Create `features/settings/interfaces/settings.interface.ts`, `utils/settingsConstants.ts`, and `apis/services/preferences.service.ts` (Firestore `get`, full `setDoc`, partial `updateDoc`, `onSnapshot`, field sanitization, `mapFirestoreError`).
- [x] **T5.2** Create `features/settings/utils/initPreferencesSync.ts` (immediate `getState()` startup check, lazy Firestore import + `sessionGeneration` guard, non-dirty snapshot merge, persisted `pendingFields` reload recovery, field-level `updateDoc` single-writer queue, route-scoped `/settings` error toast, read/write retry recovery, sign-out non-theme reset, `resetAndSyncPreferences()`) and wire into `app/src/app/bootstrap.ts`.
- [x] **T5.3** Build `SettingsSyncBadge.tsx` (all 5 states), `ThemePreferenceCards.tsx` (full-card `RadioGroupItem`, `systemTheme` live subtext), `AccentColorPicker.tsx`, `SettingsMusicalPreview.tsx` (live snippet + accessible `C` major SVG), `ReadingStudioSection.tsx` (font scale, left-handed switch, 3 tri-state panel controls visible on all viewports), `AccountResetSection.tsx`, `ResetPreferencesDialog.tsx` (`onCloseAutoFocus` handoff to section heading), and `SettingsPage.tsx` (store-driven `role="status"`).
- [x] **T5.4** Create `SettingsLayout.tsx`, `settings.routes.tsx`, `features/settings/index.ts`, and register `settingsRoutes` in `app/src/routes/protected.router.tsx`.

## Phase 6 — Unit, Integration, a11y & E2E Tests
- [x] **T6.1** Create `preferences.store.test.ts`, `preferences.service.test.ts`, `initPreferencesSync.test.ts`, `SettingsPage.test.tsx`, and `GuitarChordDiagram.test.tsx`; remove obsolete store tests and update affected unit tests (`PortalSidebar`, `ThemeToggle`, `AppToaster`, `bootstrap`, `router`, `ChordSheetDetailPage`, `ChordSheetCreatePage`, `ChordSheetEditPage`, `ChordSheetForm`).
- [x] **T6.2** Create `app/tests/e2e/settings.spec.ts` and update `app/tests/e2e/{portal-navigation,chord-sheets,login}.spec.ts` covering `/settings` navigation, theme cards ↔ `ThemeToggle` sync, accent propagation + `/login` violet preservation, live preview, left-handed fretboard in Detail, independent tri-state panels, reset confirmation + focus handoff, Firestore reload hydration, `melodium:preferences` storage key, and `320px` mobile reflow.

## Phase 7 — Verification & Visual Walkthrough
- [x] **T7.1** Run `pnpm typecheck`, `pnpm lint`, zero-`useEffect` audit, zero cross-feature import audit, `pnpm test:coverage` (`≥ 90%`), `pnpm test:rules`, `pnpm build` (verify `< 200 kB` gzipped initial JS & Firestore code-split), and `pnpm e2e` (100% pass).
- [x] **T7.2** Capture real desktop (light, dark, alternate accent, left-handed preview, reset dialog) and mobile (`375px`) screenshots and update `walkthrough.md`.
