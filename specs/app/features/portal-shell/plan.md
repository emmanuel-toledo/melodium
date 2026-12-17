# Plan — Portal Shell & Navigation

**Module:** [`app`](../../module.md)
**Feature:** `portal-shell`
**Spec:** [`spec.md`](./spec.md)

---

## 1. Architecture & Boundaries

- Strictly `app → features → shared`; zero cross-feature imports; zero React effects (`useEffect`, `useLayoutEffect`, `useInsertionEffect`, `useEffectEvent`).
- `PortalSidebar`, `RootLayout`, `navigation.ts`, `App.tsx`, `bootstrap.ts`, and `queryClient.ts` reside in `app/src/app/` and `app/src/routes/`, importing only feature public barrels (`@/features/<feature>`) and `@/shared/*`.
- `AccountAvatar`, `accountFormat.ts`, `useSidebarStore`, `NotFound.tsx`, and `shadcn/ui` primitives (`tooltip.tsx`, `separator.tsx`, `sheet.tsx`) live in `app/src/shared/`.

## 2. File Layout

### App Composition & Shell (`app/src/app/` & `app/src/routes/`)
- `app/src/main.tsx` — Entry point mounting `<App />`.
- `app/src/app/App.tsx` — Composes `QueryClientProvider`, `TooltipProvider`, `RouterProvider`, and global `<AppToaster />`.
- `app/src/app/bootstrap.ts` — Imperatively wires `initPreferencesDom()`, `router.subscribe((state) => syncPreferencesDom(state.location.pathname))`, `initAuthSession({ onSignOut })` (`queryClient.clear()` + `toast.dismiss()`), and `initPreferencesSync()`.
- `app/src/app/queryClient.ts` — Configures TanStack Query retry policy (no retries on `4xx` `ApiError` except `429`).
- `app/src/app/constants/navigation.ts` — Typed primary (`PORTAL_PRIMARY_NAV_LINKS`, `PORTAL_PRIMARY_UPCOMING_ITEMS`) and bottom (`PORTAL_BOTTOM_NAV_LINKS`) sidebar navigation entries, Spanish labels, and shared toast ID (`upcoming-module-setlists`).
- `app/src/app/layouts/PortalSidebar.tsx` — Desktop animated mini-rail (`w-64` ↔ `w-[5.1rem]`), accessible collapsed brand `aria-label`, collapsed tooltips, active indicators, `< lg` mobile `Sheet` drawer (auto-closing before firing Repertorios toast), and compact account/sign-out footer.
- `app/src/app/layouts/RootLayout.tsx` — Conditional `public` / `portal` / `studio` / `playback` shell, independent `hideHeader` support, global polite `lastAnnouncement` live region (`GlobalStatusAnnouncer` off exact `/settings` / `/settings/`, clearing stale announcements on pathname transitions), `React.lazy` `PortalSidebar` with reserved-width `<Suspense>` skeleton, zero-`useEffect` visit-scoped (`studioVisitId`) studio auto-collapse & desktop-resize-safe mobile drawer state, uniform `h-14` header (`44×44px` triggers), and `${pathnameVisitId}:${location.key}` `<ScrollRestoration />`.
- `app/src/routes/app.router.tsx` — Wraps `<RootLayout />` in `<NuqsAdapter>`, exports `router`, and composes public `authRoutes`, `protectedRoutes`, and `*` `NotFound`.
- `app/src/routes/protected.router.tsx` — Composes `homeRoutes`, `chordSheetsRoutes`, `chordLibraryRoutes`, and `settingsRoutes` under `<RequireAuth />`.

### Shared Shell Primitives (`app/src/shared/`)
- `app/src/shared/stores/sidebar.store.ts` — Persisted `desktopExpanded` Zustand store (`localStorage['melodium:sidebar-ui']`, safe `try/catch` storage adapter + corrupt-JSON fallback).
- `app/src/shared/pages/NotFound.tsx` — Auth-aware `"Volver al inicio"` fallback (`/` vs `/login`) with WCAG `≥ 3:1` `outline-ring` focus ring.
- `app/src/shared/components/feedback/RouteErrorBoundary.tsx` — Per-route `errorElement` reading `useRouteError()`, showing safe Spanish copy (never leaking raw `error.message`), offering `"Recargar página"` on chunk-load/CSS-preload/Safari errors or when already on the fallback route, and auth-aware `"Volver al inicio"` (`/` vs `/login`, hidden when already on that target route). Mounted on root (standalone fallback) and every lazy feature route (`auth`, `home`, `chord-sheets`, `chord-library`, `settings`, rendered inside `RootLayout`).
- `app/src/shared/components/shadcn/ui/{tooltip,separator,sheet}.tsx` — Radix-backed UI primitives (`44×44px` close trigger in `sheet.tsx`).

### Tests (`app/tests/`)
- `app/tests/app/{App,PortalSidebar,RootLayout,router}.test.tsx`
- `app/tests/app/{bootstrap,queryClient}.test.ts`
- `app/tests/shared/{sidebar.store,pages}.test.ts(x)`
- `app/tests/e2e/portal-navigation.spec.ts`

## 3. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | Single `RootLayout` switching declaratively via `useMatches()` handles (`layoutMode`, `hideSidebar`, `hideHeader`) | Centralizes top-level landmarks, skip link, `<ScrollRestoration />`, and focus-to-`<main>` in one composition root (`react-a11y`, `react-routing`), preventing sidebar flash while auth loads. | FR-1, AC-1, AC-6, EC-2 |
| D2 | Desktop mini-rail (`256px` ↔ `~82px`) with fixed `size-14` (`56px`) icon rail | Keeps every nav icon horizontally anchored with zero jitter during width animation while exceeding `44×44px` touch target guidelines. | FR-2, FR-4 |
| D3 | Studio auto-collapse keyed on render-time `studioVisitId` (clearing on `!isStudio` or studio pathname change) | Derives collapsed state on every fresh entry into `layoutMode: 'studio'` (including re-entering the same studio route) without `useEffect`, without overwriting persisted `useSidebarStore.desktopExpanded`, and without collapsing mid-visit on in-page query-param changes. | FR-5, AC-5 |
| D4 | Mobile drawer state keyed on `location.key` + `onNavigate` callback + render-time `isDesktop` transition clear | Auto-closes mobile `<Sheet>` on route navigation (including active route) and clears drawer state permanently on resize `< lg → >= lg` so rotating back to `< lg` never spontaneously re-opens it (zero `useEffect`). | FR-6, AC-7, EC-4, EC-5 |
| D5 | Sticky full-height desktop `<aside className="sticky top-0 h-dvh">` on standard routes | Preserves native window scrolling on non-studio routes while `lg:h-dvh lg:overflow-hidden` enables independent studio pane scroll on studio routes. | FR-1, FR-4 |
| D6 | `${pathnameVisitId}:${location.key}` key for `<ScrollRestoration />` | Preserves grid scroll position on same-pathname `POP` transitions (e.g., closing `?chord=` on `/chord-library`) while keeping cross-pathname scroll-to-top intact. | FR-1, AC-9 |
| D7 | Mount `<NuqsAdapter>` wrapping `<RootLayout />` in `app.router.tsx` and skip `4xx` `ApiError` retries in `queryClient.ts` | Enables type-safe URL search params across all routes and prevents delayed `403`/`404` states. | Module §3.3–§3.4 |

## 4. Verification Strategy

- `cd app && pnpm typecheck`
- `cd app && pnpm lint`
- `cd app && pnpm test:coverage` (≥ 90% coverage across `tests/app/**` and `tests/shared/{sidebar.store,pages}.test.*`)
- `cd app && pnpm build && pnpm check:bundle`
- `cd app && pnpm e2e tests/e2e/portal-navigation.spec.ts`
