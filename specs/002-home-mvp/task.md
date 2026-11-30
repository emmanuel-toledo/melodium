# Tasks — 002 Home MVP

## Phase 1 — Shared infrastructure & UI primitives (`shared`)
- [x] **T1.1** Create `app/src/shared/interfaces/session.interface.ts` defining `SessionProfile` (`displayName`, `email`, `photoURL`).  
  FR: FR-11 (D1). Done when: `pnpm typecheck` passes and the file imports zero feature modules or Firebase SDK types.
- [x] **T1.2** Update `app/src/shared/stores/session.store.ts` to add `profile`, `signingOut`, atomic `setSession(isAuthenticated, profile)`, and `setSigningOut` (replacing `setAuthenticated`).  
  FR: FR-10, FR-11 (D1, D2, EC-3, EC-9, EC-12). Done when: `session.store.ts` compiles without errors and updates `isAuthenticated` and `profile` in a single atomic `set` call.
- [x] **T1.3** Update `app/src/shared/stores/theme.store.ts` to expose reactive `resolvedTheme` synced inside `initTheme()` (on startup, `setTheme`, and `prefers-color-scheme` changes, without `useEffect`).  
  FR: FR-8, FR-12 (D4, EC-14). Done when: `useThemeStore.getState().resolvedTheme` reflects `'light' | 'dark'` after `initTheme()`, `setTheme()`, and OS media query changes.
- [x] **T1.4** Install the `shadcn/ui` `Badge` primitive in `app/src/shared/components/shadcn/ui/badge.tsx`.  
  FR: FR-5, FR-6, FR-12 (D9). Done when: `Badge` exists under `shared/components/shadcn/ui/badge.tsx` and passes `pnpm typecheck` and `pnpm lint`.
- [x] **T1.5** Create `app/src/shared/components/feedback/AppToaster.tsx` mounting a single Sonner `<Toaster />` with `closeButton`, `theme={resolvedTheme}`, and responsive placement (`bottom-right` at `>= 640px`, `top-center` at `< 640px`) via `useSyncExternalStore` over `matchMedia` (no `useEffect`).  
  FR: FR-8, FR-12 (D3, D4, D5, AC-8). Done when: `AppToaster.tsx` contains zero `useEffect` calls and passes `pnpm typecheck` and `pnpm lint`.

## Phase 2 — Auth session wiring (`auth`) & root app composition (`app`)
- [x] **T2.1** Update `app/src/features/auth/utils/initAuthSession.ts` to call `setSession(true, profile)` / `setSession(false, null)` atomically, guard `requestLogout` against re-entry while `signingOut === true`, reset `signingOut` on completion/failure, and fire `toast.error('No se pudo cerrar sesión. Intenta de nuevo.')` when `signOutUser()` rejects.  
  FR: FR-10, FR-11 (D2, D6, EC-3, EC-9, EC-10, EC-12). Done when: zero `setAuthenticated` references remain in `app/src/` and `pnpm typecheck` + `pnpm lint` pass.
- [x] **T2.2** Update `app/src/app/bootstrap.ts` to call `toast.dismiss()` alongside `queryClient.clear()` inside `onSignOut`.  
  FR: FR-10 (D6, EC-11, EC-12). Done when: `onSignOut` clears React Query cache and dismisses active toasts, and `pnpm typecheck` passes.
- [x] **T2.3** Mount `<AppToaster />` in `app/src/app/App.tsx` alongside `QueryClientProvider` and `RouterProvider` (leaving `RootLayout.tsx` untouched).  
  FR: FR-1, FR-8, FR-12 (D3). Done when: a single `<AppToaster />` renders at app root, `RootLayout.tsx` has no diff, and `pnpm typecheck` passes.

## Phase 3 — Home contracts, catalog & pure utilities (`home`)
- [x] **T3.1** Create `app/src/features/home/types/home.type.ts` (`HomeModuleId`, `HomeModuleVariant`, `HomeModuleIconKey`) and `app/src/features/home/interfaces/home.interface.ts` (`HomeModuleItem`).  
  FR: FR-5, FR-6, FR-7. Done when: both type/interface files compile under strict TypeScript (`pnpm typecheck`).
- [x] **T3.2** Create `app/src/features/home/utils/homeModules.ts` defining `HOME_MODULES` (the 5 module cards with per-module `toastId` `home-module-*`, `"Próximo lanzamiento"` / `"Próximamente"` badges, exact Spanish toast messages, and `"Am · G · C · F"` on Hero) and `HOME_COPY` (official `FR-4` description and **Mi cuenta** copy).  
  FR: FR-4, FR-5, FR-6, FR-7 (D10, D11). Done when: every Spanish user-facing string matches Spec 002 verbatim and passes `pnpm typecheck` + `pnpm lint`.
- [x] **T3.3** Create `app/src/features/home/utils/formatHomeDate.ts` implementing `formatHomeDate(date: Date)` using `Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' })`, stripping commas and capitalizing the first letter.  
  FR: FR-2 (D12, D13). Done when: the pure helper outputs `"Sábado 28 de noviembre"` without commas and passes `pnpm typecheck`.
- [x] **T3.4** Create `app/src/features/home/utils/formatGreeting.ts` implementing `getTimeGreeting`, `extractFirstName`, and `formatGreeting` (`05:00–11:59` / `12:00–18:59` / `19:00–04:59` thresholds and clean comma-free fallback).  
  FR: FR-3 (D12, EC-1, EC-6, EC-7). Done when: all helpers are pure functions taking an injected `Date` and pass `pnpm typecheck`.
- [x] **T3.5** Create `app/src/features/home/utils/formatAccount.ts` implementing `resolveAccountName` (`displayName` → email local-part → `"Músico"`), `getAccountInitials` (up to 2 uppercase Unicode letters or `null`), and `normalizePhotoUrl`.  
  FR: FR-9 (D12, EC-1, EC-2, EC-7, EC-8). Done when: all 3 pure helpers handle `null`, empty/whitespace strings, accents, and symbols and pass `pnpm typecheck`.

## Phase 4 — Home UI components & `HomePage` (Bento Grid)
- [x] **T4.1** Create `app/src/features/home/components/HomeWelcomeHeader.tsx` rendering the eyebrow short date, adaptive `<h1>` greeting (`break-words` safe at `320px`), and official `FR-4` description.  
  FR: FR-2, FR-3, FR-4 (EC-4). Done when: component renders a single `<h1>`, comma-free date, and official description using semantic theme tokens and passes `pnpm typecheck` + `pnpm lint`.
- [x] **T4.2** Create `app/src/features/home/components/HomeModuleCard.tsx` as a native `<button type="button">` containing phrasing `<span>` elements only, supporting `'hero'` (filled brand violet gradient with constant white text, `"Próximo lanzamiento"`, `"Am · G · C · F"` with `aria-hidden="true"`) and `'upcoming'` (theme-adapted surface, `"Próximamente"`), `disabled` during `signingOut`, `scroll-mt-20`, `focus-visible`, and `motion-reduce`.  
  FR: FR-5, FR-6, FR-7, FR-10, FR-12 (D7, D9, D10, EC-4, EC-5, EC-9, EC-13). Done when: no headings are nested inside `<button>`, layout reflows cleanly at `320px`, and `pnpm typecheck` + `pnpm lint` pass.
- [x] **T4.3** Create `app/src/features/home/components/HomeAccountAvatar.tsx` with `<img width={48} height={48} referrerPolicy="no-referrer" alt="" />`, `failedUrl` state (no `useEffect`), and initials (`aria-hidden="true"`) / `User` icon fallbacks.  
  FR: FR-9 (D8, D15, EC-1, EC-2, EC-3). Done when: `<img src="">` is never rendered, image failure falls back cleanly, and switching `photoURL` automatically resets error state.
- [x] **T4.4** Create `app/src/features/home/components/HomeAccountCard.tsx` as a non-clickable `<Card>` with `<h3>Mi cuenta</h3>`, `<HomeAccountAvatar />`, truncatable resolved name, optional `email` row, `"Cuenta de Google"` indicator, and `"Cerrar sesión"` button (switching to `<Spinner />` + `"Cerrando sesión…"` and `disabled` while `signingOut === true`).  
  FR: FR-5, FR-9, FR-10, FR-12 (D7, EC-1..EC-4, EC-8, EC-9). Done when: component meets AA contrast and ≥ 24×24px target size (WCAG 2.2) and passes `pnpm typecheck` + `pnpm lint`.
- [x] **T4.5** Rewrite `app/src/features/home/pages/HomePage.tsx` composing `HomeWelcomeHeader` + `<section aria-labelledby="home-bento-heading">` (`<h2 id="home-bento-heading" className="sr-only">Módulos y cuenta</h2>`) + responsive `grid-cols-1 sm:grid-cols-2 lg:grid-cols-6` Bento Grid inside `max-w-5xl`, reading `profile`, `signingOut`, and `requestLogout` from `useSessionStore`, and firing `toast.info(module.toastMessage, { id: module.toastId })`.  
  FR: FR-1..FR-12 (D1, D11, D14). Done when: `/` renders the 6-card Bento Grid in visual = DOM order without importing `@/features/auth`, and passes `pnpm typecheck` + `pnpm lint`.

## Phase 5 — Unit, integration & accessibility tests (Vitest + RTL + `jest-axe`)
- [x] **T5.1** Update `app/tests/shared/session.store.test.ts` and `app/tests/shared/theme.store.test.ts`, and create `app/tests/shared/AppToaster.test.tsx` (covering atomic `setSession`, `signingOut`, reactive `resolvedTheme`, `closeButton`, and responsive `bottom-right` / `top-center` placement).  
  FR: FR-8, FR-10, FR-11, FR-12 (AC-8). Done when: `cd app && pnpm test tests/shared` passes 100%.
- [x] **T5.2** Update `app/tests/features/auth/initAuthSession.test.ts`, `app/tests/app/bootstrap.test.ts`, and `app/tests/app/router.test.tsx` (replacing `"Hola mundo"` assertions), and create `app/tests/app/App.test.tsx`.  
  FR: FR-1, FR-8, FR-10, FR-11 (EC-9, EC-10, EC-11, EC-12). Done when: `cd app && pnpm test tests/app tests/features/auth/initAuthSession.test.ts` passes 100%.
- [x] **T5.3** Create pure utility unit tests in `app/tests/features/home/`: `formatHomeDate.test.ts`, `formatGreeting.test.ts` (covering `00:00`, `04:59`, `05:00`, `11:59`, `12:00`, `18:59`, `19:00`, `23:59` and edge-case names), and `formatAccount.test.ts`.  
  FR: FR-2, FR-3, FR-9 (EC-1, EC-2, EC-6, EC-7, EC-8). Done when: `cd app && pnpm test tests/features/home/format` passes with 100% branch coverage across all 3 utilities.
- [x] **T5.4** Create `app/tests/features/home/HomeAccountCard.test.tsx` covering full profile, `null`/empty/errored `photoURL`, account switch (`Account A` → `Account B`), long name/email truncation, missing email, `signingOut` loading state, and `requestLogout` trigger.  
  FR: FR-5, FR-9, FR-10 (AC-6, AC-7, EC-1..EC-4, EC-8, EC-9). Done when: `cd app && pnpm test tests/features/home/HomeAccountCard.test.tsx` passes 100%.
- [x] **T5.5** Update `app/tests/features/home/HomePage.test.tsx` replacing Spec 001 `"Hola mundo"` tests with full coverage of welcome header, 6 Bento cards, badges, `"Am · G · C · F"` (`aria-hidden`), differentiated per-module toasts without navigation, keyboard focus preservation, disabled state while `signingOut`, valid HTML5 structure (no headings inside `<button>`), and zero `jest-axe` violations.  
  FR: FR-1..FR-12 (AC-1..AC-9, EC-5, EC-13). Done when: `cd app && pnpm test:coverage` passes 100% with ≥ 90% coverage across lines, functions, branches, and statements.

## Phase 6 — E2E tests (Playwright + Firebase Auth Emulator)
- [x] **T6.1** Update `app/tests/e2e/login.spec.ts` replacing the 3 `"Hola mundo"` heading assertions (`AC-2`, `AC-5`, `AC-6`) with assertions against the new Home screen.  
  FR: FR-1, FR-10 (AC-7). Done when: `cd app && pnpm e2e tests/e2e/login.spec.ts` passes 100% against the Firebase Auth Emulator.
- [x] **T6.2** Create `app/tests/e2e/home.spec.ts` covering Auth Emulator accounts both with and without `displayName`/`photoURL`, date/greeting/description, all 6 Bento cards, per-module toasts without navigation (no duplicate stacking and manual `closeButton` dismissal), light/dark theme toggle parity, and sign-out dismissing active toasts and redirecting to `/login`.  
  FR: FR-1..FR-12 (AC-1..AC-9, EC-5, EC-11, EC-14). Done when: `cd app && pnpm e2e` passes 100% (`login.spec.ts` and `home.spec.ts`).

## Phase 7 — Quality gates & user sign-off
- [x] **T7.1** Run all technical and architectural gates: `pnpm typecheck`, `pnpm lint`, `pnpm test:coverage` (≥ 90%), `pnpm e2e`, `pnpm build` (verify initial JS bundle < 200KB gzipped and lazy `HomePage` chunk), and audit zero new `useEffect` hooks and zero `@/features/auth` imports in `features/home`.  
  FR: FR-1..FR-12, Constitution §3–§6. Done when: all commands exit 0, coverage ≥ 90%, zero new `useEffect` or cross-feature imports exist, and bundle size stays within budget.
- [x] **T7.2** Perform visual/responsive verification (`320px`, tablet, desktop, 200% zoom, light/dark themes) and obtain explicit user sign-off.  
  FR: Constitution §2, §4. Done when: user approves the implementation and `002-home-mvp` status is updated to `Done`.
