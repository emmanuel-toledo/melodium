# Spec 004 — Portal Sidebar & Shell

**Status:** Draft
**Version:** 1.0.1
**Amends:**
- `specs/002-home-mvp/spec.md` (`FR-1`, `§5 UI/UX`, `§10 Implementation Notes`) — authenticated portal routes adopt the full-height left `PortalSidebar` + compact `h-14` top bar shell while preserving Home's `max-w-5xl` layout, Bento Grid, `HomeAccountCard`, and global footer; `HomeAccountAvatar` and `formatAccount` are promoted to `src/shared`.
- `specs/003-chord-sheets-mvp/spec.md` (`FR-1`, `FR-5`, `§5 UI/UX`, `§6.3 Feature Graph`, `AC-2`, `AC-14`, `EC-19`) — authenticated Chord Sheets routes render inside the portal sidebar shell, studio routes auto-collapse the desktop sidebar to its mini-rail on entry, `ChordSheetsListPage` removes the redundant `"Volver al inicio"` link, and `EC-19` covers unsaved-changes blocking when navigating via sidebar links/brand.
- `specs/001-login-mvp/spec.md` — preserved intact (`/login` omits the sidebar and keeps the minimal global header, `ThemeToggle`, and footer).

## 1. Overview & Goal
Introduce Phase 1 of Melodium's overall UI/UX redesign: a persistent, animated left navigation sidebar for the authenticated portal shell while explicitly omitting it on `/login` and unauthenticated views.

On desktop (`lg+`, `>= 1024px`), the sidebar spans the full viewport height (`h-dvh`), anchors the official **Melodium** brand lockup (`Music2` icon + `"Melodium"`) at the top, presents primary navigation (**Inicio**, **Hojas de acordes**, **Setlists**) with **Configuración** anchored to the bottom of the navigation list above a compact account & sign-out footer, and animates smoothly between an expanded panel (`w-64`, `256px`) and a compact icon **mini-rail** (`w-[5.1rem]`, `~82px`) with accessible tooltips. On mobile and tablet (`< lg`), the same navigation opens as a left slide-over `Sheet` drawer triggered from the compact top bar.

## 2. User Stories
- As an authenticated musician, I have a persistent left sidebar showing the **Melodium** brand and quick navigation (**Inicio**, **Hojas de acordes**, **Setlists**, and **Configuración** at the bottom), so I can move around the portal effortlessly from any screen.
- As an authenticated musician on desktop, I can smoothly collapse and expand the left sidebar into a compact icon mini-rail (with tooltips and persisted preference), maximizing workspace width whenever I want.
- As an unauthenticated visitor on `/login`, I see a clean login screen with no portal sidebar, keeping the Melodium header and theme toggle intact.
- As a musician opening the 3-panel chord sheet studio editor (`/chord-sheets/new` or `/chord-sheets/:id/edit`), the portal sidebar automatically collapses to its mini-rail so it never competes with the editor's left chord panel, while still letting me expand it manually without losing my saved preference elsewhere.
- As an authenticated user on a phone or tablet, I can open the left navigation drawer smoothly from the top bar, jump to a destination, and have the drawer close automatically without blocking content.

## 3. Functional Requirements
- **FR-1 (Conditional portal shell in `RootLayout`):**
  - `RootLayout` remains the sole owner of top-level landmarks (skip link, `<aside>`/`<nav>`, `<header>`, `<main>`, `<footer>`), `<ScrollRestoration />`, and zero-`useEffect` route-change focus/scroll-to-top. *(Amended by Spec `009-chord-library` `FR-4`: refines `<ScrollRestoration />`'s `getKey` to `${pathnameVisitId}:${location.key}` so same-pathname `POP` transitions such as closing `?chord=` on `/chord-library` preserve the user's scroll position while cross-pathname navigations continue resetting scroll to `(0, 0)`.)*
  - Routes may declare `handle: { hideSidebar: true }` (`authRoutes` declares this on `/login`).
  - `showPortalSidebar = isAuthenticated && !hideSidebar`.
  - When `!showPortalSidebar` (`/login`, initial auth loading, or unauthenticated 404), render the existing minimal public shell (full-width `h-14` header with Melodium brand + `ThemeToggle`, `<main>`, `<footer>`) with **no** sidebar.
  - When `showPortalSidebar`, render the Portal Shell: full-height left `PortalSidebar` alongside the right content column (`min-w-0 flex-1`) containing a compact `h-14` sticky translucent `<header>`, `<main>`, and global `<footer>` (omitted on `handle: { layoutMode: 'studio' }` routes). *(Amended by Spec `010-chord-sheet-playback-viewer` `FR-1`: routes declaring `handle: { layoutMode: 'playback', hideSidebar: true, hideHeader: true }` render a full-viewport `h-dvh overflow-hidden` shell omitting `PortalSidebar`, the global `app-header`, and `footer` while keeping `<ScrollRestoration />`, the skip link, and `<main id="main-content">` in `RootLayout`.)*
- **FR-2 (Top brand lockup inside sidebar):**
  - The top header band of `PortalSidebar` (`h-14`, aligned seamlessly with the right-column top bar) renders the exact same Melodium lockup currently in the header: `<Music2 aria-hidden="true" className="size-5 text-primary" />` + `"Melodium"` (`font-heading text-lg font-semibold`), linking to `/`.
  - In collapsed desktop mini-rail mode, the `"Melodium"` wordmark hides cleanly (`hidden`) while the `<Music2 />` icon centers across the header rail (`w-full`), exposing an accessible tooltip `"Melodium"`.
  - On desktop (`lg+`), the right-column compact `<header>` omits the duplicated Melodium logo (showing the sidebar toggle button on the left and `ThemeToggle` on the right). On mobile (`< lg`), the compact `<header>` displays the menu trigger button beside a compact Melodium brand link and `ThemeToggle` on the right.
- **FR-3 (Sidebar navigation items & exact placement):**
  - Semantic `<nav aria-label="Principal">` inside `<aside id="portal-sidebar" aria-label="Menú lateral">` renders two unordered lists (`<ul>`):
    - **Primary top list:**
      1. **Inicio** — `<NavLink to="/" end>` with `House` icon. Active (`aria-current="page"`) exclusively on `/`.
      2. **Hojas de acordes** — `<NavLink to="/chord-sheets">` with `SixteenthNotes` icon. Active (`aria-current="page"`) on `/chord-sheets` and all nested subroutes (`/chord-sheets/new`, `/chord-sheets/:id`, `/chord-sheets/:id/edit`).
      *(Amended by Spec `009-chord-library` `FR-1`: adds **Biblioteca de acordes** as `<NavLink to="/chord-library">` with `BookAudio` icon immediately after **Hojas de acordes** inside `PORTAL_PRIMARY_NAV_LINKS`.)*
      3. **Setlists** — `<button type="button">` with `ListMusic` icon, compact `"Pronto"` badge when expanded, and Spanish Sonner toast on activation: `toast.info('Setlists estará disponible próximamente.', { id: 'portal-nav-setlists' })` (no navigation).
    - **Bottom-anchored list (`mt-auto`):**
      4. **Configuración** — `<button type="button">` with `Settings` icon, pinned to the bottom of the navigation area, compact `"Pronto"` badge when expanded, and Spanish Sonner toast on activation: `toast.info('Configuración estará disponible próximamente.', { id: 'portal-nav-settings' })` (no navigation). *(Amended by Spec `007-configuration` `FR-2`: graduates to an active `<NavLink to="/settings">` via `PORTAL_BOTTOM_NAV_LINKS` with `aria-current="page"`, removing the `"Pronto"` badge, upcoming toast, and empty `PORTAL_BOTTOM_UPCOMING_ITEMS` while keeping its bottom-anchored slot and mini-rail tooltip.)*
- **FR-4 (Animated desktop mini-rail collapse & persistence):**
  - Desktop (`lg+`) toggles smoothly between expanded (`w-64`, `256px`) and collapsed mini-rail (`w-[5.1rem]`, `~82px`) using `motion-safe:transition-[width] motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.32,0.72,0,1)]`.
  - Navigation items sit in generous `h-14 min-w-14` (`56×56px`) targets with a fixed `size-14` (`56px`) left icon rail (`size-[22.5px]` icons) so icons stay horizontally anchored with zero horizontal jitter during expand/collapse.
  - Labels and badges animate with `opacity` and `translate-x` without wrapping, and never stay hidden under `prefers-reduced-motion: reduce`.
  - Collapsed desktop controls expose accessible tooltips (`shadcn` `Tooltip`, `side="right"`, `delayDuration={200}`) on hover and keyboard focus (WCAG 1.4.13). Expanded desktop items do not spam tooltips.
  - Desktop toggle button (`PanelLeftClose` / `PanelLeftOpen`) exposes `aria-expanded` and `aria-controls="portal-sidebar"`, updating the persisted Zustand store `useSidebarStore` (`localStorage` key `'melodium:sidebar-ui'`, corrupt storage falls back cleanly to `desktopExpanded: true`).
- **FR-5 (Zero-`useEffect` studio mode auto-collapse):**
  - Entering any route declaring `handle: { layoutMode: 'studio' }` (`/chord-sheets/new`, `/chord-sheets/:id`, `/chord-sheets/:id/edit` — *Detail added per Spec `006-chord-sheet-detail`*) derives the desktop sidebar state as collapsed (`false`) by default on that navigation entry (`location.key`), avoiding horizontal competition with studio chord panels.
  - Clicking the desktop sidebar toggle inside studio mode toggles a local `location.key`-scoped override without mutating the user's persisted `desktopExpanded` preference. Leaving studio mode immediately restores the user's persisted preference. Zero `useEffect` hooks.
- **FR-6 (Responsive mobile/tablet drawer `< lg`):**
  - Below `lg` (`1024px`), the sidebar renders as a left slide-over `Sheet` (`side="left"`, width `min(18.5rem, 82dvw)` leaving ~18–20% dimmed backdrop peek), triggered by the top-bar menu button (`aria-expanded`).
  - Supports dismissal via backdrop tap, explicit close button, `Escape` key, and automatic close upon navigating to a route (derived via `location.key` + `onNavigate` callback, zero `useEffect`), restoring focus to the trigger on close.
- **FR-7 (Bottom account & quick sign-out footer):**
  - Beneath a `shadcn` `<Separator />` at the bottom of the sidebar, display a compact account strip powered by `useSessionStore` (`profile`, `signingOut`, `requestLogout`) and the promoted shared `AccountAvatar` (`size="sm"`) + `resolveAccountName`:
    - Expanded / mobile drawer: avatar, truncated display name & optional email, and immediate sign-out button (`LogOut` icon / `Spinner`, accessible name `"Cerrar sesión"` / `"Cerrando sesión…"`).
    - Collapsed mini-rail: avatar (with tooltip showing name/email) stacked cleanly above the `LogOut` icon button (`size-11`, tooltip `"Cerrar sesión"`).
  - While `signingOut === true`, disable sidebar navigation links (`aria-disabled="true"`, `tabIndex={-1}`, click prevented) and buttons safely.
- **FR-8 (Active-state non-color-only visual indicator):**
  - Active `<NavLink>` items expose `aria-current="page"` and display a combined non-color-only treatment: tinted accent surface (`bg-accent/90`), `font-semibold` typography, and primary-accented icon (`group-aria-[current=page]:text-primary`)—clearly distinguishable in both expanded and mini-rail states (WCAG 1.4.1).
- **FR-9 (Redundant navigation cleanup & authenticated 404 link):**
  - Remove the redundant `"Volver al inicio"` link from `ChordSheetsListPage` (now replaced by persistent `"Inicio"` in the sidebar); keep `"Volver a hojas de acordes"` on Detail, Create, and Edit subroutes.
  - Update `shared/pages/NotFound.tsx` so `"Volver al inicio"` links to `/` when authenticated and `/login` when unauthenticated.
- **FR-10 (Dual theme, reduced transparency & mobile-native baseline):**
  - Refine `--sidebar` tokens in `app/src/index.css` for light and dark themes with AA contrast, add `[data-slot='portal-sidebar']` under `@media (prefers-reduced-transparency: reduce)`, and add `viewport-fit=cover`, dual `theme-color` meta tags, `-webkit-tap-highlight-color: transparent`, and `touch-action: manipulation` for mobile feel.

## 4. Non-Functional Requirements
- **Accessibility (WCAG 2.2 AA):**
  - Semantic landmarks (`<aside aria-label="Menú lateral">`, `<nav aria-label="Principal">`, `<header>`, `<main>`, `<footer>`).
  - Native `<a>` (`NavLink`) for route links, `<button type="button">` for upcoming items and actions.
  - Visible `:focus-visible` outlines with ≥ 3:1 contrast; minimum `44×44px` targets in collapsed rail and mobile controls.
  - Respect `prefers-reduced-motion: reduce` and `prefers-reduced-transparency: reduce`.
  - Zero `jest-axe` violations across expanded, collapsed, mobile drawer, and public modes.
- **Engineering (Constitution §3):**
  - Strictly `app → features → shared`; zero cross-feature imports; zero new `useEffect` hooks.
  - TypeScript strict; `pnpm typecheck`, `pnpm lint`, `pnpm build`, and `pnpm test:coverage` (≥ 90%) pass 100%.
- **Language (Constitution §8):**
  - All user-facing text, labels, tooltips, badges, and toasts in Spanish; code, comments, and docs in English.

## 5. Architecture & Shared Promotion Gate (`react-shared`)
1. **`AccountAvatar` (`app/src/shared/components/ui/AccountAvatar.tsx`)** and **`accountFormat.ts` (`app/src/shared/utils/accountFormat.ts`)**:
   - **Promoted from:** `features/home/components/HomeAccountAvatar.tsx` and `features/home/utils/formatAccount.ts`.
   - **Consumers (2 layers):** `app/layouts/PortalSidebar.tsx` and `features/home/components/HomeAccountCard.tsx` (`HomeAccountAvatar` and `formatAccount` delegate cleanly to `shared`).
   - **Why domain-agnostic:** operates purely on `displayName`, `email`, and `photoURL` primitives aligned with `SessionProfile`; imports zero feature or domain modules.
2. **`useSidebarStore` (`app/src/shared/stores/sidebar.store.ts`)**:
   - Global UI preference store persisted under `'melodium:sidebar-ui'` with corrupt-storage fallback, aligned with `react-shared` (`stores/` owns global theme, session, and UI stores).
3. **`shadcn/ui` primitives (`app/src/shared/components/shadcn/ui/`)**:
   - `tooltip.tsx` and `separator.tsx` added via `shadcn` CLI (`radix-maia`, backed by already-installed `radix-ui`; zero new npm dependencies).

## 6. Acceptance Criteria
- **AC-1:** `/login` (and any unauthenticated view) renders **without** the portal sidebar, preserving the minimal header (`Melodium` + `ThemeToggle`) and footer.
- **AC-2:** Authenticated portal routes (`/`, `/chord-sheets`, `/chord-sheets/:id`, `/settings`) render the full-height left `PortalSidebar` with the **Melodium** brand lockup at top, **Inicio**, **Hojas de acordes**, **Setlists**, **Configuración** anchored at the bottom, and the compact account/sign-out footer, alongside the compact `h-14` top bar (`Toggle` + `ThemeToggle`) and global footer. *(Amended by Spec `007-configuration` `FR-1`/`FR-2`: `/settings` added and **Configuración** graduated to active `<NavLink to="/settings">`.)*
- **AC-3:** Clicking **Inicio** navigates to `/` (`aria-current="page"` on `/`); clicking **Hojas de acordes** navigates to `/chord-sheets` (`aria-current="page"` across `/chord-sheets` and subroutes).
- **AC-4:** Clicking **Setlists** or **Configuración** stays on the current route and fires their respective Spanish Sonner toasts with stable IDs (`portal-nav-setlists`, `portal-nav-settings`) without stacking duplicates. *(Amended by Spec `007-configuration` `FR-2`: applies to **Setlists** only; **Configuración** now navigates to `/settings`.)*
- **AC-5:** On desktop (`lg+`), toggling the sidebar animates smoothly between expanded (`256px`) and mini-rail (`w-[5.1rem]`, `~82px`), displays accessible tooltips while collapsed, and persists across page reloads (`localStorage`).
- **AC-6:** Entering studio routes (`/chord-sheets/new`, `/chord-sheets/:id`, `/chord-sheets/:id/edit`) automatically collapses the desktop sidebar to mini-rail; expanding it manually works during that studio visit without overwriting the saved preference for non-studio routes, and unsaved-changes blocking (`EC-19`) intercepts dirty navigation triggered via sidebar links or the sidebar brand lockup.
- **AC-7:** On mobile/tablet (`< lg`), the top bar displays the drawer trigger + compact brand + `ThemeToggle`; opening the drawer slides it smoothly from the left, and navigating, pressing `Escape`, or tapping the backdrop closes it cleanly.
- **AC-8:** Clicking `"Cerrar sesión"` in the sidebar footer triggers immediate sign-out (`requestLogout`), disables sidebar controls while `signingOut === true`, dismisses toasts, clears cache, and redirects to `/login`.
- **AC-9:** `ChordSheetsListPage` no longer renders the redundant `"Volver al inicio"` link; Detail/Create/Edit retain `"Volver a hojas de acordes"`; authenticated 404 links `"Volver al inicio"` to `/`.
- **AC-10:** Zero `useEffect` hooks added, zero `jest-axe` violations, `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm test:coverage` (≥ 90%), and Playwright E2E tests pass 100%.

## 7. Edge Cases
- **EC-1:** Corrupt or non-boolean JSON in `localStorage['melodium:sidebar-ui']` → falls back cleanly to `desktopExpanded: true` without throwing.
- **EC-2:** Unauthenticated visit to `/` while `session.store.loading === true` → does not flash the portal sidebar before redirecting to `/login`.
- **EC-3:** Rapid repeated clicks on **Setlists** or **Configuración** → stable toast ID updates in place without stacking duplicates. *(Amended by Spec `007-configuration` `FR-2`: applies to **Setlists** only; **Configuración** navigates to `/settings`.)*
- **EC-4:** Tapping the **already active** route inside the mobile drawer → drawer still closes cleanly.
- **EC-5:** Resizing viewport from `< lg` (mobile drawer open) to `>= lg` → mobile drawer unmounts/closes automatically without `useEffect`.
- **EC-6:** Very long display name or unbreakable email in the sidebar account footer → truncates cleanly with zero horizontal overflow at `256px` and `320px`.
- **EC-7:** `prefers-reduced-motion: reduce` enabled → sidebar and tooltips transition cleanly without leaving labels stuck at `opacity: 0`.
