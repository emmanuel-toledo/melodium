# Tasks — 004 Portal Sidebar & Shell

## Phase 1 — Specs & SDD alignment
- [x] **T1.1** Create `specs/004-portal-sidebar/{spec.md,plan.md,task.md}` and register `004-portal-sidebar` in `specs/README.md`.
- [x] **T1.2** Amend `specs/002-home-mvp/spec.md` (`FR-1`, `§5 UI/UX`, `§10`) and `specs/003-chord-sheets-mvp/spec.md` (`FR-1`, `FR-5`, `§5 UI/UX`, `§6.3`, `AC-2`, `AC-14`, `EC-19`) in lockstep per Constitution §4.

## Phase 2 — Shared primitives, store & Promotion Gate (`shared`)
- [x] **T2.1** Add `shadcn/ui` `tooltip` and `separator` to `app/src/shared/components/shadcn/ui/` and review imports + `motion-reduce`.
- [x] **T2.2** Create `app/src/shared/stores/sidebar.store.ts` with Zustand `persist` (`melodium:sidebar-ui`) and corrupt-storage validation.
- [x] **T2.3** Promote `accountFormat.ts` (`app/src/shared/utils/accountFormat.ts`) and `AccountAvatar.tsx` (`app/src/shared/components/ui/AccountAvatar.tsx`, `size="sm" | "md"`) and delegate `features/home` wrappers cleanly.
- [x] **T2.4** Update `app/src/shared/pages/NotFound.tsx` so `"Volver al inicio"` targets `/` when authenticated and `/login` otherwise.

## Phase 3 — Portal Shell & Sidebar (`app`, `auth`)
- [x] **T3.1** Create `app/src/app/constants/navigation.ts` with typed primary/bottom navigation entries, Spanish copy, and stable toast IDs.
- [x] **T3.2** Create `app/src/app/layouts/PortalSidebar.tsx` implementing the animated desktop mini-rail (`256px` ↔ `w-[5.1rem]`, fixed `56px` nav icon rail, tooltips when collapsed, combined active indicator, bottom-anchored `Configuración`, compact account/sign-out footer) and `< lg` mobile `Sheet` drawer.
- [x] **T3.3** Update `app/src/app/layouts/RootLayout.tsx`, `app/src/app/App.tsx`, and `app/src/features/auth/routes/auth.routes.tsx` (`handle: { hideSidebar: true }`) for conditional portal shell, compact top bar, zero-`useEffect` studio auto-collapse, and zero-`useEffect` mobile drawer navigation close.

## Phase 4 — Styling & redundant nav cleanup
- [x] **T4.1** Update `app/index.html` (`viewport-fit=cover`, dual `theme-color`) and `app/src/index.css` (refined `--sidebar` tokens, reduced-transparency fallback, mobile-native tap/touch defaults).
- [x] **T4.2** Remove the redundant `"Volver al inicio"` link from `app/src/features/chord-sheets/pages/ChordSheetsListPage.tsx`.

## Phase 5 — Unit, accessibility & E2E tests
- [x] **T5.1** Add unit tests: `tests/shared/sidebar.store.test.ts`, `tests/shared/accountFormat.test.ts`, `tests/shared/AccountAvatar.test.tsx`, `tests/app/PortalSidebar.test.tsx`.
- [x] **T5.2** Update `tests/app/RootLayout.test.tsx`, `tests/app/router.test.tsx`, and `tests/shared/pages.test.tsx`.
- [x] **T5.3** Update `tests/e2e/home.spec.ts` and `tests/e2e/login.spec.ts`, and create `tests/e2e/portal-navigation.spec.ts`.

## Phase 6 — Quality & visual verification
- [x] **T6.1** Run `pnpm typecheck`, `pnpm lint`, Vitest unit & coverage checks (100% pass across all 31 affected suites / 142 tests; 100% coverage on all new Spec 004 modules), `pnpm build`, and Playwright E2E (`portal-navigation`, `login`, `home` — 10/10 passed).
- [x] **T6.2** Verify visually across `/login`, `/`, `/chord-sheets`, `/chord-sheets/new`, desktop/mobile, and light/dark themes, and deliver the walkthrough artifact.
