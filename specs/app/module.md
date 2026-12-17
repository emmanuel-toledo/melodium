# Module — `app` (Application Shell & Composition Root)

## 1. Overview & Purpose

The `app` module represents Melodium's top-level composition root (`app/src/app/` and `app/src/routes/`). It wires global providers, imperative startup/teardown bootstrap orchestration, router composition, route protection, global query retry policy, and top-level application shells (`public`, `portal`, `studio`, and `playback` layout modes).

## 2. Boundaries & Dependencies

- **Layer:** `app` (top of `app → features → shared`, per `docs/constitution.md` §3 and `react-architecture`).
- **Allowed imports:**
  - Feature public APIs strictly through `@/features/<feature>` (never internal feature paths):
    - `@/features/auth` (`authRoutes`, `initAuthSession`)
    - `@/features/home` (`homeRoutes`)
    - `@/features/chord-sheets` (`chordSheetsRoutes`)
    - `@/features/chord-library` (`chordLibraryRoutes`)
    - `@/features/settings` (`settingsRoutes`, `initPreferencesSync`)
  - Shared layer `@/shared/...`.
  - External composition libraries (`react-router-dom`, `@tanstack/react-query`, `nuqs/adapters/react-router/v7`, `sonner`, `lucide-react`).
- **Forbidden:**
  - Never contains domain business logic or reaches into feature internals.
  - Zero React effects (`useEffect`, `useLayoutEffect`, `useInsertionEffect`, `useEffectEvent`) in layout or shell orchestration.

## 3. Composition Contracts

### 3.1 Root Providers (`app/src/app/App.tsx`)
Mounts a single global composition stack:
- `<QueryClientProvider client={queryClient}>`
- `<TooltipProvider delayDuration={200}>`
- `<RouterProvider router={router} />` (`router` exported from `app/src/routes/app.router.tsx`)
- `<AppToaster />` (mounted at root level so toasts survive route errors and layout transitions)

### 3.2 Imperative Bootstrap (`app/src/app/bootstrap.ts`)
Initializes cross-cutting listeners outside React (zero `useEffect`) via idempotent `bootstrapApp(): void` (storing an internal teardown handle across all subscriptions):
1. `initPreferencesDom()` + `router.subscribe((state) => syncPreferencesDom(state.location.pathname))` — synchronizes `<html class="dark">`, `colorScheme`, dynamic `<meta name="theme-color">`, auth- and route-gated `data-accent`, OS `prefers-color-scheme`, and cross-tab `window.storage` events across SPA route transitions.
2. `initAuthSession({ onSignOut })` — subscribes to Firebase Auth state; on sign-out or external session expiry, invokes `queryClient.clear()` and `toast.dismiss()`.
3. `initPreferencesSync()` — subscribes to `useSessionStore` and lazily attaches Firestore `userPreferences/{uid}` real-time synchronization when authenticated.

### 3.3 React Query Policy (`app/src/app/queryClient.ts`)
- Skips automatic retries for `4xx` normalized `ApiError` responses (except `429`), avoiding delayed `403`/`404` error screens.
- Retries transient errors (`status === 0`, `429`, `>= 500`) up to 1 time.

### 3.4 Routing & Route Handle Contracts (`app/src/routes/`)
- `app.router.tsx` wraps `<RootLayout />` inside `<NuqsAdapter>` (`nuqs/adapters/react-router/v7`) so URL search-param hooks operate within React Router v7 context.
- Public routes: `...authRoutes` (`/login`).
- Protected routes (`protected.router.tsx` under `<RequireAuth />`):
  - `...homeRoutes` (`/`)
  - `...chordSheetsRoutes` (`/chord-sheets/*`)
  - `...chordLibraryRoutes` (`/chord-library`)
  - `...settingsRoutes` (`/settings`)
- Fallback route: `*` renders `shared/pages/NotFound.tsx` (linking `"Volver al inicio"` to `/` when authenticated and `/login` when unauthenticated).
- **Route `handle` contract consumed by `RootLayout`:**
  ```ts
  interface RouteShellHandle {
    hideSidebar?: boolean
    hideHeader?: boolean
    layoutMode?: 'default' | 'studio' | 'playback'
  }
  ```
  - `default` (authenticated): Full-height left `PortalSidebar` + compact `h-14` sticky header + `<main>` + global `<footer>`.
  - `studio` (`/chord-sheets/new`, `/chord-sheets/:id`, `/chord-sheets/:id/edit`): Locks desktop viewport height (`lg:h-dvh lg:overflow-hidden`), omits global `<footer>`, and auto-collapses desktop `PortalSidebar` to mini-rail per studio visit (`location.pathname`, resetting whenever leaving studio or switching studio pathnames) without overwriting the user's persisted sidebar preference.
  - `playback` (`/chord-sheets/:id/play`, with `hideSidebar: true, hideHeader: true`): Full-viewport (`h-dvh overflow-hidden`) stage shell omitting `PortalSidebar`, global `app-header`, and `<footer>` while retaining `<ScrollRestoration />`, skip link, and `<main id="main-content">`.
  - Public (`!isAuthenticated || hideSidebar`): Minimal full-width `h-14` header (Melodium brand + `ThemeToggle`), `<main>`, and global `<footer>` with no sidebar.

### 3.5 Scroll Restoration Contract (`RootLayout.tsx`)
- `<ScrollRestoration getKey={getScrollRestorationKey} />` keys entries by `${pathnameVisitId}:${location.key}` (incrementing `pathnameVisitId` only when `location.pathname` changes).
- Same-pathname `POP` transitions (e.g., closing `?chord=` on `/chord-library` via browser Back) preserve exact scroll position, while cross-pathname navigations reset scroll to `(0, 0)` and move focus to `<main id="main-content">`.

## 4. Features Index

| Feature | Summary | Status |
| :--- | :--- | :--- |
| [`portal-shell`](./features/portal-shell/spec.md) | Conditional shells (`RootLayout`), animated `PortalSidebar` mini-rail & mobile drawer, primary/bottom navigation, studio auto-collapse, playback fullscreen shell, and auth-aware `NotFound`. | Implemented |
