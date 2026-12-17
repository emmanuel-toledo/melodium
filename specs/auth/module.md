# Module — `auth` (Authentication)

## 1. Overview & Purpose

The `auth` module (`app/src/features/auth/`) owns user authentication in Melodium via Firebase Authentication using **Google-only OAuth in v1** (`docs/constitution.md` §7). It renders the public `/login` screen, handles popup sign-in and Spanish error mapping, synchronizes Firebase Auth state into the domain-agnostic shared session store (`useSessionStore`), and executes sign-out requests cleanly without exposing Firebase Auth SDK types to sibling features.

## 2. Boundaries & Dependencies

- **Layer:** `features` (`app → features → shared`).
- **Public API (`app/src/features/auth/index.ts`):**
  - `authRoutes` — consumed by `app/src/routes/app.router.tsx`.
  - `initAuthSession` — consumed by `app/src/app/bootstrap.ts`.
  - All internal services, stores, hooks, components, and error utilities remain strictly private.
- **Allowed imports:** `@/shared/*` (`firebase/client`, `session.store`, `session.interface`, `RouteErrorBoundary`, `shadcn/ui`) and external libraries (`firebase/auth`, `lucide-react`, `react-router-dom`, `sonner`, `zustand`).
- **Forbidden:** Zero cross-feature imports; zero React effects (`useEffect`); never exposes `AuthUser` or `firebase/auth` types into `shared/`.

## 3. Routes & Shell Contract

- **`/login`** (public, lazy-loaded via `auth.routes.tsx`):
  - Declares `handle: { hideSidebar: true }` so `RootLayout` renders the minimal public shell (`Melodium` header + `ThemeToggle`, no `PortalSidebar`).
  - Preserves Melodium's official **Violeta Estudio** branding (`data-accent="violet"` while unauthenticated) regardless of prior user accent selections.
  - Authenticated access to `/login` redirects declaratively to `/` (zero `useEffect`).

## 4. Session Synchronization Contract (`initAuthSession.ts`)

- Subscribes to Firebase `onAuthStateChanged` (including an `onError` observer settling `loading: false`, clearing `useAuthStore.error`, and invoking `onSignOut()`) outside React (`app/src/app/bootstrap.ts`):
  - Tracks `previousUid` so both sign-out (`uid → null`) and direct account switches (`uid-A → uid-B`) invoke `onSignOut()` **before** `useSessionStore.setSession(...)` (clearing React Query cache and dismissing active Sonner toasts before synchronous subscribers observe the next session).
  - Clears `useAuthStore` `error: null` and `loading: false` on every auth resolution and atomically updates `useSessionStore.setSession(isAuthenticated, profile)` (setting `loading: false` and clearing `signingOut: false` on sign-out or direct UID switches).
- Listens to `useSessionStore.logoutRequestId` (`requestLogout()`):
  - Guards against re-entry while `signingOut === true` or `!isAuthenticated`.
  - Checks `hasCurrentAuthUser()` before calling `signOutUser()`; if `signOutUser()` resolves while `auth.user === null` or Firebase already had no `currentUser` (multi-tab race), releases `signingOut: false` cleanly; on rejection, resets `signingOut` to `false` and fires Spanish error toast `"No se pudo cerrar sesión. Intenta de nuevo."` (`id: 'auth-logout-error'`) unless another tab already completed sign-out.

## 5. Features Index

| Feature | Summary | Status |
| :--- | :--- | :--- |
| [`google-login`](./features/google-login/spec.md) | Public `/login` split-panel UI, Google OAuth popup sign-in, Spanish error handling, declarative route guards, session persistence, and sign-out lifecycle. | Implemented |
