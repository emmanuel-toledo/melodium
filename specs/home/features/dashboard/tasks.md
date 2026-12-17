# Tasks — Home Dashboard & Bento Hub

**Module:** [`home`](../../module.md)
**Feature:** `dashboard`
**Spec:** [`spec.md`](./spec.md)
**Plan:** [`plan.md`](./plan.md)

---

## Phase 1 — Home Contracts, Module Catalog & Pure Utilities
- [x] **T1.1** Create `app/src/features/home/types/home.type.ts` and `interfaces/home.interface.ts` defining the discriminated `HomeNavModuleItem | HomeUpcomingModuleItem` contract (`'hero' | 'active' | 'upcoming'`).  
  Refs: Module §4, FR-5 (D1). Done when: types compile cleanly under strict TypeScript.
- [x] **T1.2** Create `app/src/features/home/utils/homeModules.ts` configuring **Hojas de acordes** (`to: '/chord-sheets'`, `"Disponible"`, `"Am · G · C · F"`), **Biblioteca de acordes** (`to: '/chord-library'`, `"Disponible"`, `"Guitarra · Piano"`), the 4 upcoming modules (`home-module-compositions`, `upcoming-module-setlists`, `home-module-tabs`, `home-module-sheet-music` stable toast IDs & Spanish copy), and `HOME_COPY`.  
  Refs: FR-4..FR-6. Done when: all Spanish copy matches `spec.md` verbatim.
- [x] **T1.3** Create pure utilities `formatHomeDate.ts` (comma-free Spanish short date) and `formatGreeting.ts` (time-of-day thresholds + first-token name extraction), and delegate `formatAccount.ts` to promoted `@/shared/utils/accountFormat`.  
  Refs: FR-2, FR-3, FR-5, EC-1..EC-3 (D4). Done when: `formatHomeDate.test.ts`, `formatGreeting.test.ts`, and `formatAccount.test.ts` pass with 100% branch coverage.

## Phase 2 — Home UI Components & `HomePage`
- [x] **T2.1** Create `HomeWelcomeHeader.tsx` (eyebrow date, `<h1>` greeting safe at `320px`, official tagline).  
  Refs: FR-2..FR-4, EC-4. Done when: renders valid heading hierarchy and passes `pnpm typecheck` + `pnpm lint`.
- [x] **T2.2** Create `HomeModuleCard.tsx` supporting `'hero'` (`var(--brand-gradient)` + constant white text), `'active'` (primary-tinted navigable `<Link>`), and `'upcoming'` (native `<button>` toast card) using strictly phrasing `<span>` children and `signingOut` disabled guards.  
  Refs: FR-5..FR-8 (D1, D2, D3, D5). Done when: zero nested headings inside `<Link>`/`<button>` and AA contrast verified in both themes.
- [x] **T2.3** Create `HomeAccountAvatar.tsx` (delegating to promoted shared `AccountAvatar`) and `HomeAccountCard.tsx` (`<h3>Mi cuenta</h3>`, profile fallback chain, `"Cuenta de Google"`, immediate `"Cerrar sesión"` loading state).  
  Refs: FR-5, FR-7, EC-1, EC-2, EC-4. Done when: `HomeAccountCard.test.tsx` passes 100%.
- [x] **T2.4** Implement `HomePage.tsx`, `routes/home.routes.tsx`, and minimal `index.ts` composing the 7-card responsive Bento Grid (`max-w-5xl`, `sm:col-span-2 lg:col-span-6` for `Biblioteca de acordes`) with zero imports from sibling features.  
  Refs: FR-1..FR-8 (D3). Done when: `HomePage.test.tsx` passes with zero `jest-axe` violations.

## Phase 3 — Automated Tests, Quality Gates & Sign-Off
- [x] **T3.1** Verify full unit, accessibility (`jest-axe`), and Playwright E2E coverage in `app/tests/features/home/**` and `app/tests/e2e/home.spec.ts` (full & minimal Auth Emulator profiles, live links to `/chord-sheets` and `/chord-library`, upcoming toasts without navigation, theme/accent parity, sign-out toast cleanup, `320px` reflow).  
  Refs: AC-1..AC-6, EC-1..EC-6. Done when: `pnpm test:coverage` (≥ 90%) and `pnpm e2e tests/e2e/home.spec.ts` pass 100%.
- [x] **T3.2** Run `pnpm typecheck`, `pnpm lint`, zero-`useEffect` & zero cross-feature import audits, and `pnpm build`.  
  Refs: Constitution §3, §5, §6. Done when: all automated gates pass cleanly.
- [ ] **T3.3** Record explicit user sign-off on `home/dashboard` to promote status from `Implemented` to `Done`.  
  Refs: Constitution §4. Done when: user signs off and status is updated in `spec.md`, `specs/home/module.md`, and `specs/README.md`.
