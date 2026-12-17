# Spec — Portal Shell & Navigation

**Module:** [`app`](../../module.md)
**Feature:** `portal-shell`
**Status:** Implemented
**Legacy Origin:** `004-portal-sidebar` (consolidated with amendments from `003`, `006`, `007`, `009`, `010`)

---

## 1. Overview & Goal

Provide Melodium's adaptive top-level shell (`RootLayout`) and persistent authenticated navigation (`PortalSidebar`) across all desktop, tablet, and mobile viewports:

1. **Conditional shell modes:**
   - **Public shell** (`/login`, initial auth loading, unauthenticated `404`): minimal full-width `h-14` sticky translucent header (`Melodium` brand + `ThemeToggle`), `<main>`, and global `<footer>` with no sidebar.
   - **Authenticated portal shell** (`/`, `/chord-sheets`, `/chord-library`, `/settings`, authenticated `404`): full-height left `PortalSidebar` alongside a right content column (`min-w-0 flex-1`) with a compact `h-14` sticky translucent top bar, `<main>`, and global `<footer>`.
   - **Studio shell** (`handle: { layoutMode: 'studio' }` on `/chord-sheets/new`, `/chord-sheets/:id`, `/chord-sheets/:id/edit`): locks desktop viewport height (`lg:h-dvh lg:overflow-hidden`), omits global `<footer>`, and automatically collapses desktop `PortalSidebar` to its mini-rail on entry without mutating the user's persisted preference.
   - **Playback fullscreen shell** (`handle: { layoutMode: 'playback', hideSidebar: true, hideHeader: true }` on `/chord-sheets/:id/play`): full-viewport `h-dvh overflow-hidden` shell omitting `PortalSidebar`, global `app-header`, and `<footer>`, while keeping `<ScrollRestoration />`, skip link, and `<main id="main-content">` owned by `RootLayout`.
2. **Persistent left navigation (`PortalSidebar`):**
   - On desktop (`lg+`, `>= 1024px`), animates smoothly between an expanded panel (`w-64`, `256px`) and a compact icon mini-rail (`w-[5.1rem]`, `~82px`) with accessible right-side tooltips, persisted locally in `localStorage['melodium:sidebar-ui']`.
   - On mobile and tablet (`< lg`), renders as a left slide-over `Sheet` drawer triggered from the compact top bar and auto-closing cleanly on route navigation or viewport resize.

## 2. User Stories

- As an authenticated musician, I have a persistent left sidebar with the **Melodium** brand, primary navigation (**Inicio**, **Hojas de acordes**, **Biblioteca de acordes**, **Repertorios**), bottom-anchored **Configuración**, and a compact account/sign-out footer so I can move across the portal from any screen.
- As a desktop musician, I can collapse and expand the sidebar into a compact icon mini-rail (with tooltips and local persistence) whenever I want extra horizontal space.
- As a musician opening a chord-sheet studio screen (Create, Detail, or Edit), the sidebar collapses automatically to its mini-rail so it never competes with studio panels, while letting me expand it manually for that visit without losing my saved preference elsewhere.
- As a musician opening the live playback viewer (`/chord-sheets/:id/play`), the shell yields 100% of the viewport with zero sidebar, top bar, or footer chrome.
- As an unauthenticated visitor on `/login`, I see a clean login screen with no portal sidebar.
- As a musician on a phone or tablet, I can open the navigation drawer from the top bar, navigate to any section, and have the drawer close automatically without blocking content.

## 3. Functional Requirements

- **FR-1 (Conditional shell in `RootLayout`):**
  - `RootLayout` is the sole owner of top-level landmarks (skip link `"Saltar al contenido principal"`, `<aside>`/`<nav>`, `<header>`, `<main id="main-content">`, `<footer>`), `<ScrollRestoration getKey={getScrollRestorationKey} />`, `GlobalStatusAnnouncer` (polite `role="status"` live region mounted everywhere except exact `/settings` / `/settings/`, clearing stale `lastAnnouncement` on pathname transitions), independent `hideHeader` support, and zero-`useEffect` route-change focus/scroll/accent sync.
  - Evaluates route handles (`hideSidebar`, `hideHeader`, `layoutMode`) declaratively from `useMatches()`:
    - When `layoutMode === 'playback'` (or `hideSidebar && hideHeader`): renders `<div data-layout-mode="playback" data-shell="fullscreen" className="relative flex h-dvh w-full flex-col overflow-hidden">` omitting `PortalSidebar`, global `<header data-slot="app-header">`, and `<footer>`.
    - Otherwise computes `showPortalSidebar = isAuthenticated && !hideSidebar`.
    - When `!showPortalSidebar`: renders the minimal public shell (`w-full h-14 px-4 sm:px-5` uniform edge-to-edge header with Melodium brand + `ThemeToggle`, `<main>`, `<footer>`).
    - When `showPortalSidebar`: renders the Portal Shell with lazy-loaded (`React.lazy` + reserved-width `<Suspense>` skeleton `w-64` / `w-[5.1rem]` so `/login` does not bundle sidebar code) full-height left `PortalSidebar`, right content column (`min-w-0 flex-1`), compact `h-14` sticky translucent `<header>`, `<main>`, and global `<footer>` (omitted when `layoutMode === 'studio'`).
  - Uses `${pathnameVisitId}:${location.key}` as `<ScrollRestoration />`'s key so same-pathname `POP` transitions (e.g., closing `?chord=` on `/chord-library`) preserve scroll position while cross-pathname navigations reset scroll to `(0, 0)`.
- **FR-2 (Top brand lockup & compact top bar):**
  - The top header band of `PortalSidebar` (`h-14`, aligned with the right-column top bar) displays `<Music2 aria-hidden="true" className="size-5 text-primary" />` + `"Melodium"` (`font-heading text-lg font-semibold`), linking to `/`.
  - In collapsed desktop mini-rail mode, `"Melodium"` hides cleanly (`hidden`) while `<Music2 />` centers across the rail with `aria-label="Melodium"` on `<Link to="/">` and an accessible tooltip `"Melodium"`.
  - On desktop (`lg+`), the right-column `<header>` omits the duplicated Melodium logo, rendering the sidebar toggle button on the left and `ThemeToggle` on the right. On mobile (`< lg`), it displays the drawer trigger beside a compact Melodium brand link and `ThemeToggle` on the right.
- **FR-3 (Sidebar navigation items & placement):**
  - Semantic `<nav aria-label="Principal">` inside `<aside id="portal-sidebar" aria-label="Menú lateral">` renders two unordered lists (`<ul>`):
    - **Primary top list (`PORTAL_PRIMARY_NAV_LINKS` + `PORTAL_PRIMARY_UPCOMING_ITEMS`):**
      1. **Inicio** — `<NavLink to="/" end>` (`House` icon), active exclusively on `/`.
      2. **Hojas de acordes** — `<NavLink to="/chord-sheets">` (`SixteenthNotes` icon), active on `/chord-sheets` and nested subroutes.
      3. **Biblioteca de acordes** — `<NavLink to="/chord-library">` (`BookAudio` icon), active on `/chord-library`.
      4. **Repertorios** — `<button type="button">` (`ListMusic` icon, internal `id: 'setlists'`), compact `"Pronto"` badge when expanded, tooltip `"Repertorios · Próximamente"` when collapsed, closing the mobile drawer (if open) before firing non-stacking Spanish Sonner toast `toast.info('Repertorios estarán disponibles próximamente.', { id: 'upcoming-module-setlists' })` (shared with Home Bento Grid) without navigating.
    - **Bottom-anchored list (`PORTAL_BOTTOM_NAV_LINKS`, `mt-auto`):**
      5. **Configuración** — `<NavLink to="/settings">` (`Settings` icon), active on `/settings`, with mini-rail tooltip `"Configuración"` and mobile drawer auto-close.
- **FR-4 (Animated desktop mini-rail collapse & local persistence):**
  - Desktop (`lg+`) toggles smoothly between expanded (`w-64`, `256px`) and collapsed mini-rail (`w-[5.1rem]`, `~82px`) using `motion-safe:transition-[width] motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.32,0.72,0,1)]`.
  - Nav items provide `h-14 min-w-14` (`56×56px`) targets with a fixed `size-14` left icon rail (`size-[22.5px]` icons) so icons stay horizontally anchored with zero jitter during transitions.
  - Labels and badges animate via `opacity` and `translate-x` without wrapping (`motion-safe:transition-[opacity,transform]`); under `prefers-reduced-motion: reduce`, width/opacity/transform transitions are disabled while collapsed labels remain cleanly hidden (`opacity-0`).
  - Collapsed desktop navigation items and brand link expose accessible tooltips (`shadcn` `Tooltip`, `side="right"`, `delayDuration={200}`) on hover and keyboard focus (WCAG 1.4.13); expanded navigation links omit redundant tooltips while the icon-only expanded `LogOut` button retains its `"Cerrar sesión"` tooltip.
  - Desktop toggle button (`PanelLeftClose` / `PanelLeftOpen`) exposes `aria-expanded` and `aria-controls="portal-sidebar"`, updating persisted device-local store `useSidebarStore` (`localStorage['melodium:sidebar-ui']`, corrupt storage falling back cleanly to `desktopExpanded: true`).
- **FR-5 (Zero-`useEffect` studio mode auto-collapse):**
  - Navigating into any route declaring `handle: { layoutMode: 'studio' }` (`/chord-sheets/new`, `/chord-sheets/:id`, `/chord-sheets/:id/edit`) defaults desktop sidebar state to collapsed (`false`) for that studio visit (tracked by a render-time `studioVisitId` that resets whenever leaving studio or switching studio pathnames).
  - Manually toggling the sidebar inside studio mode applies a visit-scoped local override without mutating persisted `useSidebarStore.desktopExpanded` and without collapsing mid-visit on in-page query-param changes. Leaving studio mode immediately restores the user's persisted preference, and re-entering the same or another studio route always starts collapsed again.
- **FR-6 (Responsive mobile/tablet drawer `< lg`):**
  - Below `lg` (`1024px`), renders as a left slide-over `Sheet` (`side="left"`, width `min(18.5rem, 82dvw)`), triggered by the top-bar menu button (`aria-expanded`).
  - Closes on backdrop tap, explicit close button, `Escape`, route navigation (including tapping the already-active route), and viewport resize to `>= lg` (`useMediaQuery` + `location.key`, zero `useEffect`), restoring focus to the trigger.
- **FR-7 (Bottom account & quick sign-out footer):**
  - Beneath `<Separator />` at the bottom of the sidebar, displays a compact account strip powered by `useSessionStore` (`profile`, `signingOut`, `requestLogout`) and shared `AccountAvatar` (`size="sm"`) + `resolveAccountName`:
    - Expanded / mobile drawer: avatar, truncated display name & optional email, and immediate sign-out button (`LogOut` icon / `Spinner`, accessible name `"Cerrar sesión"` / `"Cerrando sesión…"`, with tooltip in desktop expanded mode).
    - Collapsed mini-rail: static `AccountAvatar` stacked cleanly above the `LogOut` icon button (`size-11`, tooltip displaying `"Cerrar sesión"` / `"Cerrando sesión…"` plus `resolvedName`).
  - While `signingOut === true`, disables sidebar navigation links (`aria-disabled="true"`, `tabIndex={-1}`, click prevented) and buttons cleanly.
- **FR-8 (Active-state non-color-only visual indicator):**
  - Active `<NavLink>` items expose `aria-current="page"` and combine tinted accent surface (`bg-accent/90`), `font-semibold` typography, and primary-accented icon (`group-aria-[current=page]:text-primary`) in both expanded and mini-rail states (WCAG 1.4.1).
- **FR-9 (Authenticated `404`, route error boundary & unsaved-changes interoperability):**
  - `shared/pages/NotFound.tsx` links `"Volver al inicio"` to `/` when `isAuthenticated === true` and `/login` when unauthenticated.
  - `shared/components/feedback/RouteErrorBoundary.tsx` (mounted on root and lazy feature routes via `errorElement`) reads errors via `useRouteError()`, renders safe Spanish copy without exposing raw English/internal `error.message` strings (`Constitution §8`), detects lazy chunk-load failures (`ChunkLoadError` / failed dynamic imports) to display `"Recargar página"`, and links `"Volver al inicio"` to `/` when authenticated or `/login` when unauthenticated—hiding the no-op `"Volver al inicio"` link when the user is already on that fallback route (`/` or `/login`) so only `"Recargar página"` is shown. Feature-level `errorElement` boundaries render inside `RootLayout`, while root-level failures fall back standalone outside `RootLayout`.
  - Navigating via sidebar links or the sidebar brand lockup while on a dirty chord-sheet editor triggers `useBlocker` (`UnsavedChangesDialog`) cleanly.

## 4. Non-Functional Requirements

- **Performance (`Constitution §6`):** Lazy-loaded `PortalSidebar` keeps `/login` entry bundle `< 200 kB` gzipped; target `LCP < 2.5s`, `INP < 200ms`, and `CLS < 0.1` (reserved-width `<Suspense>` sidebar skeleton avoids horizontal layout shift).
- **Accessibility (WCAG 2.2 AA):** Semantic landmarks (`<aside aria-label="Menú lateral">`, `<nav aria-label="Principal">`, `<header>`, `<main>`, `<footer>`), native `<a>`/`<button>`, `:focus-visible` contrast `≥ 3:1`, `≥ 44×44px` touch/rail targets, `prefers-reduced-motion: reduce` and `prefers-reduced-transparency: reduce` (`[data-slot='portal-sidebar']`, `[data-slot='app-header']`) compliance, and zero `jest-axe` violations across expanded, collapsed, mobile drawer, public, studio, and playback modes.
- **Engineering (`Constitution §3`):** Strictly `app → features → shared`, zero cross-feature imports, zero `useEffect` hooks, strict TypeScript, coverage `≥ 90%`.
- **Language (`Constitution §8`):** All user-facing copy, labels, tooltips, badges, and toasts in Spanish; code and docs in English.

## 5. UI/UX & Canonical Spanish Copy

- **Skip link & loading:** `"Saltar al contenido principal"`, `"Cargando página…"`
- **Landmarks & drawer:** `<aside aria-label="Menú lateral">`, `<nav aria-label="Principal">`, `"Menú de navegación"`, `"Navegación principal de Melodium"`
- **Toggle controls:** `"Mostrar menú lateral"`, `"Ocultar menú lateral"`, `"Abrir menú de navegación"`
- **Navigation labels:** `"Inicio"`, `"Hojas de acordes"`, `"Biblioteca de acordes"`, `"Repertorios"` (badge `"Pronto"`, tooltip `"Repertorios · Próximamente"`), `"Configuración"`
- **Upcoming toast (`upcoming-module-setlists`):** `"Repertorios estarán disponibles próximamente."`
- **Account footer & global footer:** `"Cerrar sesión"` / `"Cerrando sesión…"`, `"Melodium — Composiciones musicales en un solo lugar"`
- **Fallback `404` & error boundary:** `"Página no encontrada"`, `"Algo salió mal"`, `"Ocurrió un error inesperado al cargar esta vista. Intenta de nuevo o vuelve al inicio."`, `"No pudimos cargar esta sección. Revisa tu conexión o recarga la página."`, `"Recargar página"`, `"Volver al inicio"`

## 6. Acceptance Criteria

- **AC-1:** `/login` and unauthenticated routes render without `PortalSidebar`, preserving the minimal header (`Melodium` + `ThemeToggle`) and footer.
- **AC-2:** Authenticated standard routes (`/`, `/chord-sheets`, `/chord-library`, `/settings`) render the full-height left `PortalSidebar` with **Melodium** lockup, **Inicio**, **Hojas de acordes**, **Biblioteca de acordes**, **Repertorios** (`"Pronto"`), bottom-anchored **Configuración**, and account/sign-out footer alongside the compact `h-14` top bar and global footer.
- **AC-3:** Clicking **Inicio**, **Hojas de acordes**, **Biblioteca de acordes**, or **Configuración** navigates to the respective route with `aria-current="page"`; clicking **Repertorios** stays on the current route (closing the mobile drawer if open) and shows a non-stacking Spanish toast (`upcoming-module-setlists`).
- **AC-4:** On desktop (`lg+`), toggling the sidebar animates between `256px` and mini-rail (`~82px`), exposes nav tooltips only when collapsed (while keeping the icon-only `LogOut` tooltip in both modes), and persists in `localStorage['melodium:sidebar-ui']`.
- **AC-5:** Entering `layoutMode: 'studio'` routes (`/chord-sheets/new`, `/chord-sheets/:id`, `/chord-sheets/:id/edit`) auto-collapses the desktop sidebar to mini-rail, omits the global footer, allows temporary per-visit manual expansion without mutating saved preference, and respects dirty editor blockers on sidebar clicks.
- **AC-6:** Entering `layoutMode: 'playback'` (`/chord-sheets/:id/play`) renders the full-viewport `h-dvh overflow-hidden` shell omitting `PortalSidebar`, global `app-header`, and `<footer>`.
- **AC-7:** On `< lg`, the top bar triggers the left slide-over `Sheet` drawer which closes cleanly on navigation, `Escape`, backdrop tap, or resize to `>= lg`.
- **AC-8:** Clicking `"Cerrar sesión"` in the sidebar footer invokes `requestLogout()`, disables sidebar links and buttons while `signingOut === true`, clears cache, dismisses toasts, and redirects to `/login`.
- **AC-9:** Same-pathname `POP` transitions preserve scroll position (e.g., closing `?chord=` on `/chord-library`), while cross-pathname navigations reset scroll to `(0, 0)`.
- **AC-10:** Authenticated `404` links `"Volver al inicio"` to `/`; unauthenticated `404` links to `/login`.

## 7. Edge Cases

- **EC-1:** Corrupt or non-boolean JSON or `QuotaExceededError`/`SecurityError` on `localStorage['melodium:sidebar-ui']` falls back safely to `desktopExpanded: true` via `createSafeSidebarStorage()` + Zustand `persist`'s custom `merge` without throwing.
- **EC-2:** Visiting `/` while `session.store.loading === true` never flashes `PortalSidebar` before redirecting to `/login`.
- **EC-3:** Rapid repeated clicks on **Repertorios** (including across both `PortalSidebar` and Home Bento Grid) update the single `upcoming-module-setlists` toast in place without stacking.
- **EC-4:** Tapping the already-active route inside the mobile drawer closes the drawer cleanly.
- **EC-5:** Resizing viewport from `< lg` (mobile drawer open) to `>= lg` clears the drawer state permanently (zero `useEffect`) so rotating back to `< lg` never spontaneously re-opens it.
- **EC-6:** Long display names or unbreakable emails in the sidebar footer truncate cleanly with zero horizontal overflow at `256px` and `320px`.
- **EC-7:** `prefers-reduced-motion: reduce` disables width/opacity/transform animations cleanly (without forcing collapsed labels visible); `prefers-reduced-transparency: reduce` renders opaque surfaces on `[data-slot='portal-sidebar']` and `[data-slot='app-header']`.
- **EC-8:** Visiting `/chord-sheets/:id/play` while unauthenticated or `session.loading === true` renders `data-shell="fullscreen"` (no header/sidebar/footer) while `<RequireAuth />` shows its loading spinner before redirecting to `/login`.
- **EC-9:** Visiting an unknown `404` route while `session.loading === true` renders `NotFound` linking to `/login` until `isAuthenticated` resolves to `true`, at which point `"Volver al inicio"` updates declaratively to `/`.
- **EC-10:** A lazy route failing offline (`ChunkLoadError`, Safari `Load failed`, Vite CSS preload error, or dynamic import rejection) or throwing a runtime error inside React Router renders `RouteErrorBoundary` (inside `RootLayout` for feature routes, or standalone for root-level crashes) with safe Spanish copy (never leaking raw `error.message`), offers `"Recargar página"` on chunk failures or when already on the fallback route (`/` or `/login`), and shows `"Volver al inicio"` (`/` when authenticated, `/login` when signed out) only when not already on that target route.

## 8. Test Plan

- **Unit & integration (Vitest):** `tests/app/{App,PortalSidebar,RootLayout,router,bootstrap,queryClient}.test.ts(x)` and `tests/shared/{sidebar.store,pages}.test.ts(x)` covering all 4 shell modes, desktop collapse + corrupt storage fallback, studio auto-collapse without mutating persisted state, mobile drawer close triggers, `Repertorios` toast deduplication, `signingOut` disabled states, scroll restoration keys, `NotFound` auth-aware link, and `RouteErrorBoundary` (`useRouteError`, chunk-load reload recovery, no raw `error.message` leak, auth-aware link; `≥ 90%` coverage).
- **Accessibility (`jest-axe`):** Zero violations in expanded, collapsed mini-rail, mobile drawer, public, studio, and playback shells.
- **E2E (Playwright):** `tests/e2e/portal-navigation.spec.ts` verifying `/login` shell isolation, desktop navigation + `Repertorios` toast, collapse persistence across reload, studio auto-collapse & restore, mobile `< lg` drawer auto-close, and sidebar sign-out.

## 9. Out of Scope

- Cross-device Firestore syncing of desktop sidebar expanded/collapsed state (intentionally device/viewport-local).
- Implementation of the upcoming **Repertorios** domain module.
