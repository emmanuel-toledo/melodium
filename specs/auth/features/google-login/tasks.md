# Tasks — Google Login & Session Lifecycle

**Module:** [`auth`](../../module.md)
**Feature:** `google-login`
**Spec:** [`spec.md`](./spec.md)
**Plan:** [`plan.md`](./plan.md)

---

## Phase 1 — Firebase Project & Environment Setup
- [x] **T1.1** Register Melodium Web App in Firebase Console, enable Google Auth provider, configure `app/.env` (gitignored) and `app/.env.example` (`VITE_FIREBASE_*`, `VITE_USE_FIREBASE_EMULATOR`), and configure Firebase Auth Emulator (`firebase.json`).  
  Refs: FR-3, §4. Done when: `firebase emulators:start --only auth` runs cleanly and `pnpm dev` loads validated env vars.

## Phase 2 — Shared Auth & Session Infrastructure
- [x] **T2.1** Create `app/src/shared/config/env.ts` (sole `import.meta.env` reader) and `app/src/shared/apis/firebase/client.ts` (Firebase app/auth singleton + Auth Emulator wiring gated by `env.useFirebaseEmulator`).  
  Refs: Module §2, §4. Done when: `tests/shared/env.test.ts` and `tests/shared/firebase.client.test.ts` pass.
- [x] **T2.2** Create `app/src/shared/interfaces/session.interface.ts` (`SessionProfile` with `id`, `displayName`, `email`, `photoURL`), `app/src/shared/stores/session.store.ts` (atomic `setSession`, `loading`, `signingOut`, `setSigningOut`, `requestLogout`), and `app/src/shared/components/routes/RequireAuth.tsx`.  
  Refs: FR-1, FR-3, FR-6 (D1, D2, D5). Done when: `tests/shared/session.store.test.ts` and `tests/shared/RequireAuth.test.tsx` pass.

## Phase 3 — Auth Feature Implementation
- [x] **T3.1** Create `app/src/features/auth/interfaces/auth.interface.ts`, `stores/auth.store.ts`, `utils/authErrors.ts` (Spanish error mapping + silent popup cancellation), and `apis/services/auth.service.ts` (`signInWithGoogle`, `signOutUser`, `subscribeAuth`).  
  Refs: FR-3, FR-4 (D4). Done when: unit tests for store, error mapper, and mocked service pass ≥ 90% coverage.
- [x] **T3.2** Create `app/src/features/auth/utils/initAuthSession.ts` wiring atomic `setSession(true, { id, displayName, email, photoURL })` / `setSession(false, null)`, `signingOut` re-entry guard, Spanish error toast on sign-out rejection, and `onSignOut` callback for cache/toast teardown.  
  Refs: FR-3, FR-6, EC-4..EC-6 (D2, D3). Done when: `tests/features/auth/initAuthSession.test.ts` passes 100%.
- [x] **T3.3** Create `app/src/features/auth/hooks/useAuth.ts`, `components/GoogleIcon.tsx`, `pages/LoginPage.tsx` (responsive split-panel UI, official violet branding, Spanish tagline, error banner, loading state, focus return on popup close), `routes/auth.routes.tsx` (`/login`, `handle: { hideSidebar: true }`), and minimal `index.ts`.  
  Refs: FR-1..FR-5, AC-1..AC-4 (D5). Done when: `tests/features/auth/LoginPage.test.tsx` and `useAuth.test.tsx` pass with zero `jest-axe` violations.

## Phase 4 — Tests, Quality Gates & Sign-Off
- [x] **T4.1** Implement full Vitest unit & integration coverage across `tests/features/auth/**` and Playwright E2E suite `app/tests/e2e/login.spec.ts` against Firebase Auth Emulator (sign-in, redirect, reload persistence, theme toggle with violet identity, logout + cache/toast teardown).  
  Refs: AC-1..AC-6, EC-1..EC-8 (D6). Done when: `pnpm test:coverage` (≥ 90%) and `pnpm e2e tests/e2e/login.spec.ts` pass 100%.
- [x] **T4.2** Run `pnpm typecheck`, `pnpm lint`, zero-`useEffect` audit, `pnpm build`, and `pnpm check:bundle`.  
  Refs: Constitution §3, §5. Done when: all automated gates pass cleanly.
- [ ] **T4.3** Record explicit user sign-off on `auth/google-login` to promote status from `Implemented` to `Done`.  
  Refs: Constitution §4. Done when: user signs off and status is updated in `spec.md`, `specs/auth/module.md`, and `specs/README.md`.
