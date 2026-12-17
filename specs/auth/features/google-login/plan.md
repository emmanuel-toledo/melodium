# Plan — Google Login & Session Lifecycle

**Module:** [`auth`](../../module.md)
**Feature:** `google-login`
**Spec:** [`spec.md`](./spec.md)

---

## 1. Architecture & Boundaries

- Strictly `app → features/auth → shared`; zero cross-feature imports; zero React effects (`useEffect`).
- `auth.store.ts` owns Firebase-adjacent `AuthState`; `shared/stores/session.store.ts` holds strictly domain-agnostic `SessionProfile` (`id`, `displayName`, `email`, `photoURL`) and `requestLogout()` so `app`, `home`, `chord-sheets`, and `settings` never import `@/features/auth`.
- `initAuthSession.ts` runs imperatively from `app/src/app/bootstrap.ts` outside React's render tree.

## 2. File Layout

### Auth Feature (`app/src/features/auth/`)
- `app/src/features/auth/index.ts` — Minimal public barrel exporting `{ authRoutes, initAuthSession }`.
- `app/src/features/auth/routes/auth.routes.tsx` — Lazy `/login` route declaring `errorElement: <RouteErrorBoundary />` and `handle: { hideSidebar: true }`.
- `app/src/features/auth/pages/LoginPage.tsx` — Split-panel responsive login screen (`320px`-safe padding), focus return after popup cancel/error, `sessionLoading` button guard, and declarative `<Navigate to="/" replace />` when authenticated.
- `app/src/features/auth/components/GoogleIcon.tsx` — Inline SVG Google brand icon.
- `app/src/features/auth/apis/services/auth.service.ts` — `signInWithGoogle`, `signOutUser`, `subscribeAuth` (with `onError` observer) wrapping `firebase/auth`.
- `app/src/features/auth/stores/auth.store.ts` — Feature Zustand store (`user`, `loading`, `error`).
- `app/src/features/auth/hooks/useAuth.ts` — Orchestrates sign-in trigger with synchronous in-flight re-entry guard and loading/error state.
- `app/src/features/auth/utils/authErrors.ts` — Maps 7 specific Firebase Auth error codes (+ fallback) to Spanish messages and identifies silent cancellations.
- `app/src/features/auth/utils/initAuthSession.ts` — Imperative `onAuthStateChanged` subscriber + `requestLogout` handler (`previousUid` tracking, `useAuthStore` error/loading cleanup, atomic `setSession`, `signingOut` re-entry & multi-tab release guard, error toast, `onSignOut` callback).
- `app/src/features/auth/interfaces/auth.interface.ts` — `AuthState` and `AuthUser` contracts.

### Shared Auth Infrastructure (`app/src/shared/`)
- `app/src/shared/config/env.ts` — Sole reader of `VITE_FIREBASE_*` and `VITE_USE_FIREBASE_EMULATOR`.
- `app/src/shared/apis/firebase/client.ts` — Singleton Firebase app/auth client + Auth Emulator wiring.
- `app/src/shared/interfaces/session.interface.ts` — Domain-agnostic `SessionProfile` (`id`, `displayName`, `email`, `photoURL`).
- `app/src/shared/stores/session.store.ts` — Atomic `setSession`, `loading`, `signingOut`, `requestLogout`.
- `app/src/shared/components/routes/RequireAuth.tsx` — Declarative protected-route wrapper.

### Tests (`app/tests/`)
- `app/tests/features/auth/{LoginPage,useAuth}.test.tsx`
- `app/tests/features/auth/{auth.service,auth.store,authErrors,initAuthSession}.test.ts`
- `app/tests/shared/{env,firebase.client,session.store}.test.ts`, `app/tests/shared/RequireAuth.test.tsx`
- `app/tests/e2e/login.spec.ts` (against Firebase Auth Emulator)

## 3. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | Keep `auth.store.ts` in `features/auth` and expose minimal `SessionProfile` in `shared/stores/session.store.ts` | Keeps Firebase SDK types out of `shared/` while allowing `home`, `chord-sheets`, `settings`, and `app` to read session identity with zero cross-feature imports. | Module §2, FR-3 |
| D2 | Atomic `setSession(isAuthenticated, profile)` transition | Eliminates intermediate render frames where `isAuthenticated === true` while `profile === null`. | FR-3, FR-6, EC-6 |
| D3 | Decoupled `session.store.requestLogout()` + imperative `initAuthSession.ts` in `app/src/app/bootstrap.ts` | Prevents any consumer from importing `@/features/auth`, guards against double sign-out, clears React Query cache & toasts on sign-out/expiry, and uses zero `useEffect`. | FR-6, EC-4, EC-5 |
| D4 | `signInWithPopup` + Spanish `authErrors.ts` mapper with silent popup cancel | Fast desktop/mobile UX without full-page redirect loss, preventing SDK detail leakage and spurious error banners when users close the popup. | FR-3, FR-4, EC-1..EC-3 |
| D5 | Declarative `<Navigate>` guards in `RequireAuth` and `LoginPage` | Enforces `Constitution §3` zero-`useEffect` rule and eliminates post-render redirect flicker. | FR-1, AC-1 |
| D6 | Mocked Firebase SDK in Vitest + Firebase Auth Emulator in Playwright E2E | Deterministic, fast, zero-cost automated test coverage for full auth journeys. | AC-1..AC-6 |

## 4. Verification Strategy

- `cd app && pnpm typecheck && pnpm lint`
- `cd app && pnpm exec vitest run --coverage tests/features/auth tests/shared/session.store.test.ts tests/shared/RequireAuth.test.tsx tests/shared/env.test.ts tests/shared/firebase.client.test.ts`
- `cd app && pnpm build && pnpm check:bundle` (verify initial chunk `< 200 kB` gzipped and `firebase/firestore` excluded from `/login`)
- `cd app && pnpm e2e tests/e2e/login.spec.ts`
