# Tasks — Portal Shell & Navigation

**Module:** [`app`](../../module.md)
**Feature:** `portal-shell`
**Spec:** [`spec.md`](./spec.md)
**Plan:** [`plan.md`](./plan.md)

---

## Phase 1 — App Composition, Routing & Query Policy
- [x] **T1.1** Create `app/src/routes/app.router.tsx` and `app/src/routes/protected.router.tsx` composing public `/login`, protected routes under `RequireAuth`, and `*` `NotFound`; wrap `<RootLayout />` in `<NuqsAdapter>` (`nuqs/adapters/react-router/v7`).  
  Refs: Module §3.4, FR-1 (D7). Done when: `tests/app/router.test.tsx` passes.
- [x] **T1.2** Create `app/src/app/App.tsx` (mounting `QueryClientProvider`, `TooltipProvider`, `RouterProvider`, and `<AppToaster />`), `app/src/app/bootstrap.ts` (`initPreferencesDom`, `initAuthSession` with `queryClient.clear()` + `toast.dismiss()`, `initPreferencesSync`), and wire `app/src/main.tsx`.  
  Refs: Module §3.1–§3.2, FR-7. Done when: `tests/app/App.test.tsx` and `tests/app/bootstrap.test.ts` pass.
- [x] **T1.3** Configure `app/src/app/queryClient.ts` to skip retries on `4xx` normalized `ApiError` responses (except `429`) while retrying transient errors up to 1 time.  
  Refs: Module §3.3 (D7). Done when: `tests/app/queryClient.test.ts` passes.

## Phase 2 — Sidebar Store, Navigation Catalog & Auth-Aware `NotFound`
- [x] **T2.1** Add `shadcn/ui` `tooltip.tsx` and `separator.tsx` under `app/src/shared/components/shadcn/ui/` with `motion-reduce` compliance.  
  Refs: FR-4, FR-7. Done when: components compile cleanly under `pnpm typecheck` and `pnpm lint`.
- [x] **T2.2** Create `app/src/shared/stores/sidebar.store.ts` with Zustand `persist` (`melodium:sidebar-ui`), safe `try/catch` storage adapter (`QuotaExceededError`/`SecurityError`), and corrupt-JSON fallback to `desktopExpanded: true`.  
  Refs: FR-4, EC-1. Done when: `tests/shared/sidebar.store.test.ts` passes.
- [x] **T2.3** Create `app/src/app/constants/navigation.ts` defining `PORTAL_PRIMARY_NAV_LINKS` (**Inicio**, **Hojas de acordes**, **Biblioteca de acordes**), `PORTAL_PRIMARY_UPCOMING_ITEMS` (**Repertorios** with `"Pronto"` badge, `"Repertorios · Próximamente"` tooltip & unified `upcoming-module-setlists` toast), and `PORTAL_BOTTOM_NAV_LINKS` (**Configuración** active link to `/settings`).  
  Refs: FR-3, AC-2, AC-3. Done when: all routes and Spanish copy match `spec.md` verbatim.
- [x] **T2.4** Update `app/src/shared/pages/NotFound.tsx` (`outline-ring` focus contrast + auth-aware `"Volver al inicio"`) and `app/src/shared/components/feedback/RouteErrorBoundary.tsx` (mounted on root and all lazy feature routes with `useRouteError()`, chunk/CSS/Safari error detection, `"Recargar página"`, and zero raw `error.message` leakage).  
  Refs: FR-9, AC-10, EC-9, EC-10. Done when: `tests/shared/pages.test.tsx` passes with zero `jest-axe` violations.

## Phase 3 — `PortalSidebar` & Multi-Mode `RootLayout`
- [x] **T3.1** Create `app/src/app/layouts/PortalSidebar.tsx` implementing the animated desktop mini-rail (`w-64` ↔ `w-[5.1rem]`, fixed `56px` icon rail, collapsed tooltips, non-color-only active indicators, bottom-anchored `Configuración`, compact `AccountAvatar` + sign-out footer, `signingOut` disabled guards) and `< lg` left slide-over `Sheet` drawer.  
  Refs: FR-2..FR-8, AC-2..AC-4, AC-7, AC-8. Done when: `tests/app/PortalSidebar.test.tsx` passes with zero `jest-axe` violations.
- [x] **T3.2** Implement conditional shells in `app/src/app/layouts/RootLayout.tsx`: public shell (`w-full h-14 px-4 sm:px-5` uniform header, independent `hideHeader`, global polite `lastAnnouncement` live region off exact `/settings` / `/settings/` with pathname-transition cleanup), authenticated portal shell (`44×44px` touch triggers), `layoutMode: 'studio'` (desktop `lg:h-dvh lg:overflow-hidden`, footer omission, zero-`useEffect` visit-scoped `studioVisitId` sidebar auto-collapse), `layoutMode: 'playback'` (full-viewport `h-dvh overflow-hidden` without sidebar, header, or footer), and `${pathnameVisitId}:${location.key}` `<ScrollRestoration />`.  
  Refs: FR-1, FR-5, FR-6, AC-1, AC-5, AC-6, AC-9 (D1, D3, D4, D6). Done when: `tests/app/RootLayout.test.tsx` covers every shell mode and scroll behavior with zero `useEffect`.

## Phase 4 — Automated Tests & Verification
- [x] **T4.1** Verify full unit and accessibility coverage across `tests/app/{App,PortalSidebar,RootLayout,router,bootstrap,queryClient}.test.ts(x)` and `tests/shared/{sidebar.store,pages}.test.ts(x)`.  
  Refs: AC-1..AC-10, EC-1..EC-10. Done when: `pnpm test:coverage` passes ≥ 90% with zero `jest-axe` violations.
- [x] **T4.2** Create and maintain `app/tests/e2e/portal-navigation.spec.ts` verifying desktop expand/collapse persistence, studio auto-collapse, mobile drawer flows, active routes (`/`, `/chord-sheets`, `/chord-library`, `/settings`), Repertorios toast, and sidebar sign-out.  
  Refs: AC-1..AC-10. Done when: `pnpm e2e tests/e2e/portal-navigation.spec.ts` passes 100%.
- [x] **T4.3** Run `pnpm typecheck`, `pnpm lint`, zero-`useEffect` audit, and `pnpm build && pnpm check:bundle` verification.  
  Refs: Constitution §3, §5. Done when: all quality gates pass cleanly.
- [ ] **T4.4** Record explicit user sign-off on `portal-shell` to promote status from `Implemented` to `Done`.  
  Refs: Constitution §4. Done when: user signs off and status is updated in `spec.md` and `specs/README.md`.
