# Module — `settings` (Platform Configuration & Cross-Device Sync)

## 1. Overview & Purpose

The `settings` module (`app/src/features/settings/`) delivers Melodium's dedicated **Configuración** (`/settings`) workspace and cross-device preference synchronization engine. Authenticated musicians personalize platform appearance, musical reading/studio/playback defaults, inspect their connected Google account, and reset preferences—with all **11 synced preferences** persisted locally (`localStorage['melodium:preferences']`) and synchronized in real time via Cloud Firestore (`userPreferences/{userId}`).

## 2. Boundaries & Dependencies

- **Layer:** `features` (`app → features → shared`).
- **Public API (`app/src/features/settings/index.ts`):**
  - `settingsRoutes` — consumed by `app/src/routes/protected.router.tsx`.
  - `initPreferencesSync` — consumed by `app/src/app/bootstrap.ts`.
  - All internal components, Firestore services, constants, and interfaces remain strictly private.
- **Allowed imports:** `@/shared/*` (`preferences.store`, `constants/preferences`, `session.store`, `AccountAvatar`, `accountFormat`, `firebase/firestore`, `firestoreErrors`, `ApiError`, `shadcn/ui`) and external libraries (`react-router-dom`, `firebase/firestore` exclusively inside `apis/services/preferences.service.ts`, `lucide-react`, `sonner`).
- **Forbidden:** Zero cross-feature imports (musical previews `SettingsMusicalPreview` and `PlaybackSettingsPreview` are intentionally self-contained with zero imports from `features/chord-sheets`); zero React effects (`useEffect`, `useLayoutEffect`, `useInsertionEffect`, `useEffectEvent`).

## 3. Route & Page Layout Contract

- **`/settings`** (protected under `RequireAuth`, lazy-loaded via `settings.routes.tsx` mounting `RouteErrorBoundary` and `SettingsLayout` owning `<Suspense>` + `<Outlet />`):
  - Renders inside `RootLayout`'s standard authenticated portal shell (`PortalSidebar` bottom-anchored active `<NavLink to="/settings">`, compact `h-14` top bar retaining `ThemeToggle`, global `<footer>`). Does **not** declare `layoutMode: 'studio'`.
  - Editorial stacked-sections container (`mx-auto flex w-full max-w-4xl flex-col gap-10 px-4 py-8 sm:py-10`) structured into 3 semantic `<section>` blocks:
    1. **Apariencia** (`h2`: `"Apariencia"`)
    2. **Lectura y estudio musical** (`h2`: `"Lectura y estudio musical"`)
    3. **Cuenta y restablecimiento** (`h2` `tabIndex={-1}`: `"Cuenta y restablecimiento"`)
  - Single visually hidden `<p role="status" aria-atomic="true" className="sr-only">` (`data-slot="settings-live-status"`, keyed by `lastAnnouncement.id` so repeated identical messages re-announce cleanly) announces every preference change, `ThemeToggle` click, reset, and async retry outcome in Spanish while `/settings` is active (`RootLayout`'s `GlobalStatusAnnouncer` covers all other routes and skips `/settings`, guaranteeing strictly one polite live region per route; zero `useEffect`).

## 4. Firestore Data Contract & Audited `5/5` Security Rules

### 4.1 Collection Path: `userPreferences/{userId}`
Deterministic `1:1` per-user document (`userId == request.auth.uid`, O(1) direct `getDoc`/`setDoc`/`updateDoc`, zero composite indexes) with exact **12 fields** (`11` synced user preferences + `updatedAt`):

| Field | Allowed Values / Type | Default |
| :--- | :--- | :--- |
| `theme` | `'system' \| 'light' \| 'dark'` | `'system'` |
| `accentColor` | `'violet' \| 'indigo' \| 'emerald' \| 'amber' \| 'coral'` | `'violet'` |
| `readerFontScale` | `'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` |
| `leftHandedChords` | `boolean` | `false` |
| `detailChordsPanelMode` | `'auto' \| 'open' \| 'closed'` | `'auto'` |
| `editorLeftPanelMode` | `'auto' \| 'open' \| 'closed'` | `'auto'` |
| `editorRightPanelMode` | `'auto' \| 'open' \| 'closed'` | `'auto'` |
| `playbackShowChords` | `boolean` | `true` |
| `playbackShowChordDiagrams` | `boolean` | `false` |
| `playbackScrollSpeed` | `number` in `1..10` (`0.5` increments, 19 discrete values) | `3` |
| `playbackHighlightEnabled` | `boolean` | `true` |
| `updatedAt` | Firestore `Timestamp` (`serverTimestamp() == request.time`) | `serverTimestamp()` |

### 4.2 Least-Privilege Security Rules (`firestore.rules`, audited `5/5`)
- `allow get: if isOwner(userId);` (allows first-time non-existent check cleanly).
- `allow list: if false;` (blocks collection listing and UID enumeration).
- `allow delete: if false;` (strict least privilege; Reset writes defaults via `setDoc`, preventing deletion/localStorage resurrection loops).
- Identical `isValidUserPreferences(request.resource.data)` validator enforced on **both** `create` and `update` checking `hasAll` + `hasOnly` of the exact 12 fields, closed enum membership, strict `is bool` checks, 19-value `isValidPlaybackScrollSpeed`, and `updatedAt == request.time`.

## 5. Features Index

| Feature | Summary | Status |
| :--- | :--- | :--- |
| [`appearance`](./features/appearance/spec.md) | Visual theme preview cards (`Sistema`, `Modo día`, `Modo noche`) synced with `ThemeToggle` + 5 curated OKLCH accent palettes (`AccentColorPicker`). | Implemented |
| [`reading-studio`](./features/reading-studio/spec.md) | Reading font scale, left-handed guitar diagram switch, live `SettingsMusicalPreview`, tri-state desktop studio panel selectors, and **Visor de reproducción** defaults + `PlaybackSettingsPreview`. | Implemented |
| [`account-reset`](./features/account-reset/spec.md) | Connected Google account summary card with sign-out disabled propagation + confirmation-guarded 11-field `ResetPreferencesDialog` with WCAG 2.4.3 focus handoff. | Implemented |
| [`preferences-sync`](./features/preferences-sync/spec.md) | Zero-`useEffect` real-time Firestore `onSnapshot` sync (`initPreferencesSync`), lazy Firestore code-split, field-level `updateDoc` queue, `pendingFields` reload recovery, `needsSchemaBackfill`, `SettingsSyncBadge`, and multi-account isolation. | Implemented |
