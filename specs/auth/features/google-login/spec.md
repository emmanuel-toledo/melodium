# Spec — Google Login & Session Lifecycle

**Module:** [`auth`](../../module.md)
**Feature:** `google-login`
**Status:** Implemented
**Legacy Origin:** `001-login-mvp` (consolidated with amendments from `002`, `003`, `004`, `007`)

---

## 1. Overview & Goal

Deliver Google-only Firebase authentication for Melodium. Unauthenticated visitors land on a branded, responsive split-panel `/login` screen (with official Melodium violet branding and global `ThemeToggle`, without the portal sidebar); authenticated musicians are redirected declaratively to `/` and remain signed in across page reloads until they sign out from any authenticated surface (Home `Mi cuenta`, `PortalSidebar` footer, or `/settings`).

## 2. User Stories

- As a visitor, I see the `/login` screen with the Melodium brand, tagline, and core benefits so I understand what the app offers before signing in.
- As a visitor, I can sign in seamlessly with my Google account via a single button.
- As a signed-in user, visiting `/login` redirects me straight to `/`, and reloading any protected route keeps my session active.
- As an authenticated user, clicking `"Cerrar sesión"` signs me out cleanly, clears cached data and toasts, and returns me to `/login`—or informs me in Spanish if sign-out fails.

## 3. Functional Requirements

- **FR-1 (Public vs protected routing & declarative redirects):**
  - `/login` is public (`handle: { hideSidebar: true }`); all application routes inside `protected.router.tsx` require authentication via `<RequireAuth />`.
  - Unauthenticated access to any protected route redirects declaratively to `/login` (zero `useEffect`).
  - Authenticated access to `/login` redirects declaratively to `/` (zero `useEffect`).
- **FR-2 (Login branding & Spanish copy):**
  - Displays the Melodium brand lockup (`"Melodium"`, eyebrow `"Tu espacio de composición musical"`), display headline (`"Tu música, en un solo lugar."`), subcopy (`"Un lugar tranquilo para cada acorde, canción y borrador — pensado para la forma en que tocas."`), 3-benefit checklist (`"Una biblioteca para acordes y canciones"`, `"Los detalles que van con la música"`, `"Listo donde quiera que toques"`), and official tagline `"Tu espacio de composición musical, siempre contigo."`.
  - Right access panel displays eyebrow `"Inicia sesión"`, heading `"Bienvenido a Melodium"`, description (`"Usa tu cuenta de Google para abrir tu cuaderno. Sin contraseñas nuevas que recordar."`), error banner slot (`AlertTitle`: `"No se pudo iniciar sesión"`), wide outlined `"Continuar con Google"` button (`"Iniciando sesión…"` while loading, `disabled={loading || sessionLoading}` and `aria-busy={loading || sessionLoading}`, responsive `320px` padding `px-4 sm:px-8`, `Spinner aria-hidden="true"`) with `GoogleIcon`, and privacy note (`"Melodium solo usa Google para iniciar sesión. Nunca vemos tu contraseña."`).
  - Preserves Melodium's official violet gradient branding on `/login` in both light and dark themes regardless of user accent color preferences.
- **FR-3 (Google popup sign-in & loading state):**
  - Clicking `"Continuar con Google"` invokes Firebase `signInWithPopup` with `GoogleAuthProvider`.
  - While sign-in is pending, disables the Google button with a loading indicator to prevent duplicate popups.
  - On success, `onAuthStateChanged` atomically populates `useSessionStore` (`id: user.uid`, `displayName`, `email`, `photoURL`) and redirects to `/`.
- **FR-4 (Spanish error mapping & silent popup cancel):**
  - Maps Firebase Auth error codes (`authErrors.ts`) to clear Spanish messages without leaking internal SDK details:
    - `auth/popup-blocked`: `"Tu navegador bloqueó la ventana de Google. Permite las ventanas emergentes e inténtalo de nuevo."`
    - `auth/network-request-failed`: `"Sin conexión a internet. Revisa tu red e inténtalo de nuevo."`
    - `auth/too-many-requests`: `"Demasiados intentos. Espera un momento y vuelve a intentarlo."`
    - `auth/unauthorized-domain`: `"Este dominio no está autorizado para iniciar sesión."`
    - `auth/operation-not-allowed`: `"El inicio de sesión con Google no está disponible. Contacta al administrador."`
    - `auth/user-disabled`: `"Esta cuenta está deshabilitada."`
    - `auth/web-storage-unsupported`: `"Tu navegador bloqueó el almacenamiento necesario para iniciar sesión. Habilita las cookies o intenta en una ventana normal."`
    - Fallback (`DEFAULT_AUTH_ERROR`): `"No se pudo iniciar sesión con Google. Inténtalo de nuevo."`
  - Canceling or closing the Google popup (`auth/popup-closed-by-user`, `auth/cancelled-popup-request`) is ignored silently with no error banner, and after either popup dismissal or a sign-in failure, keyboard focus returns cleanly via microtask to the `"Continuar con Google"` trigger button (when still mounted and unauthenticated).
- **FR-5 (Global theme toggle compatibility):**
  - Renders inside `RootLayout`'s public shell, keeping `ThemeToggle` accessible in the top-right header (`"sistema"`, `"modo día"`, `"modo noche"`) backed by `usePreferencesStore`.
- **FR-6 (Sign-out lifecycle & session teardown):**
  - Any feature triggers sign-out by calling `useSessionStore.getState().requestLogout()`.
  - `initAuthSession` prevents duplicate calls while `signingOut === true`, runs `signOutUser()`, clears React Query cache (`queryClient.clear()`), dismisses active Sonner toasts (`toast.dismiss()`), resets `SessionProfile` to `null` atomically, and lets `RequireAuth` redirect declaratively to `/login`.
  - If `signOutUser()` fails (network/SDK error), resets `signingOut` to `false`, re-enables controls, keeps the user on their current route, and displays Spanish error toast `"No se pudo cerrar sesión. Intenta de nuevo."` (`id: 'auth-logout-error'`).

## 4. Non-Functional Requirements

- **Performance (`Constitution §6`):** Login screen `LCP < 2.5s`, `INP < 200ms`, `CLS < 0.1`; `firebase/firestore` remains dynamically code-split out of `/login`'s initial entry bundle (`< 200 kB` gzipped).
- **Accessibility (WCAG 2.2 AA):** Keyboard-navigable, visible `:focus-visible`, ARIA labels, AA contrast in light & dark themes, decorative chord chips (`Am7`, `Fmaj7`) marked `aria-hidden="true"`, and focus return to trigger button after popup dismissal.
- **Security (`Constitution §7`):** Google-only Auth in v1 (enforced by Firebase Auth provider configuration + `GoogleAuthProvider`-only client); Firebase config strictly via `VITE_FIREBASE_*` environment variables (`shared/config/env.ts`); zero secrets committed.
- **Engineering & Language:** Zero `useEffect`; strict TypeScript; all user-facing text in Spanish; coverage `≥ 90%`.

## 5. UI/UX & Canonical Spanish Copy

- **Layout:** Responsive split-panel card (`1.05fr / 1fr` on `lg+`, stacked vertically below `lg`):
  - **Left brand panel** (constant Melodium violet gradient in both themes): brand lockup (`"Melodium"` · `"Tu espacio de composición musical"`), `"Tu música, en un solo lugar."`, 3-item checklist, tagline `"Tu espacio de composición musical, siempre contigo."`, decorative `aria-hidden` chords (`Am7`, `Fmaj7`).
  - **Right auth panel** (theme-adapted neutral surface): `"Inicia sesión"`, `"Bienvenido a Melodium"`, Spanish error `Alert` (`"No se pudo iniciar sesión"` + mapped `authErrors.ts` message), wide outlined `"Continuar con Google"` / `"Iniciando sesión…"` button, lock privacy note.
- **Logout error toast (`auth-logout-error`):** `"No se pudo cerrar sesión. Intenta de nuevo."`

## 6. Acceptance Criteria

- **AC-1:** Visiting `/` (or any protected route) while unauthenticated redirects declaratively to `/login` with no sidebar.
- **AC-2:** Clicking `"Continuar con Google"` triggers Google popup sign-in and lands on `/` on success, populating `SessionProfile` atomically (including `id`).
- **AC-3:** Non-cancel auth failures show a Spanish error banner without leaking internals; popup cancellation shows no error and restores focus to the Google button.
- **AC-4:** Theme toggle on `/login` switches light/dark/system and persists across reloads while `/login` preserves official Melodium violet branding.
- **AC-5:** Reloading while authenticated preserves the session without re-login.
- **AC-6:** Triggering `requestLogout()` disables controls while in flight, signs out, clears React Query cache and `SessionProfile`, dismisses active toasts, and redirects to `/login`; failed sign-out re-enables controls and shows `"No se pudo cerrar sesión. Intenta de nuevo."`.

## 7. Edge Cases

- **EC-1:** Browser blocks Google popup (`auth/popup-blocked`) → displays the specific mapped Spanish error message (`"Tu navegador bloqueó la ventana de Google..."`).
- **EC-2:** Network offline during sign-in (`auth/network-request-failed`) → displays the specific mapped Spanish error message (`"Sin conexión a internet..."`).
- **EC-3:** User closes Google popup mid-flow → ignored silently and focus returns to `"Continuar con Google"` (guarded by `trigger.isConnected` and `!isAuthenticated`).
- **EC-4:** Rapid double-click on `"Cerrar sesión"` → `signingOut === true` (and `!isAuthenticated`) prevents duplicate or unauthenticated `signOutUser()` calls; multi-tab sign-out race where `hasCurrentAuthUser()` is already `false` (or `auth.user === null`) releases `signingOut: false` cleanly upon resolution and suppresses spurious error toasts if another tab already completed sign-out.
- **EC-5:** External session expiry (`onAuthStateChanged` emits `null`) or Auth startup error (`onError` callback) → settles `loading: false`, clears `useAuthStore.error`, invokes `onSignOut()` **before** `setSession(false, null)` to clear React Query cache and active toasts atomically, and redirects to `/login`.
- **EC-6:** Account A signs out (or transitions directly `uid-A → uid-B`) and Account B signs in within the same browser tab → `onSignOut()` runs before `setSession`, resetting `SessionProfile`, `signingOut: false`, `useAuthStore`, React Query cache, and toasts completely with zero stale identity leakage.
- **EC-7:** Firebase returns `auth/too-many-requests`, `auth/unauthorized-domain`, `auth/operation-not-allowed`, `auth/user-disabled`, or `auth/web-storage-unsupported` → displays the corresponding mapped Spanish message without exposing raw Firebase codes.
- **EC-8:** Visiting `/login` while `useSessionStore.loading === true` renders the login card with `"Continuar con Google"` disabled and `aria-busy="true"` until `onAuthStateChanged` resolves, then redirects declaratively to `/` if an active session exists.

## 8. Test Plan

- **Unit & integration (Vitest):** `tests/features/auth/{LoginPage,useAuth,authErrors,auth.service,auth.store,initAuthSession}.test.ts(x)` plus `tests/shared/{env,firebase.client,session.store,RequireAuth}.test.ts(x)` covering all 7 mapped error codes + fallback, silent popup cancel & error focus restore, declarative redirects, `signingOut` re-entry/unauthenticated/multi-tab guards, sign-out error toast (`auth-logout-error`), and cache/toast teardown before session update (`≥ 90%` coverage).
- **Accessibility (`jest-axe`):** Zero violations on `LoginPage` (default, loading, and destructive error states) in light & dark themes.
- **E2E (Playwright):** `tests/e2e/login.spec.ts` against Firebase Auth Emulator verifying protected-route redirect, Google sign-in, reload persistence, theme toggle with violet identity preservation, and sign-out teardown.

## 9. Out of Scope

- Email/password, magic link, or non-Google OAuth providers.
- Post-login `returnTo` deep-link preservation in `RequireAuth`.
- User profile editing or Firestore user profile collections.
