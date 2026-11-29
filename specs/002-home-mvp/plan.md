# Plan — 002 Home MVP

## 1. Feature Graph

```text
app/App (QueryClientProvider, RouterProvider, AppToaster)
  ├── app/bootstrap → features/auth (initAuthSession) + shared (theme.store, sonner dismiss)
  └── routes → features (auth, home)
features → shared
all layers → shared
(no cross-feature imports; zero React effects)
```

Boundary guarantees (Constitution §3, `react-architecture`, `react-shared`):
- `features/home` imports only `@/shared/...` and external libraries (`lucide-react`, `sonner`); it never imports `@/features/auth`.
- `features/auth` writes atomic session state (`isAuthenticated`, `profile`, `signingOut`) into `shared/stores/session.store.ts`.
- `shared` imports zero feature or domain modules (`SessionProfile` is domain-agnostic; no `uid`, no Firebase SDK types, no `AuthUser`).
- `RootLayout.tsx` remains untouched (`FR-1`, preserving `max-w-5xl`, sticky header, `ThemeToggle`, skip link, `<main>`, and footer).

---

## 2. Modules & File Layout

Each entry explicitly declares whether it is created (`NEW`), modified (`MODIFY`), or kept unchanged (`UNCHANGED`), along with the functional requirements (`FR`) and edge cases (`EC`) it covers.

```text
app/src/
├── app/
│   ├── App.tsx                                  # [MODIFY] Mounts single global <AppToaster /> (FR-8, FR-12)
│   ├── bootstrap.ts                             # [MODIFY] Calls toast.dismiss() alongside queryClient.clear() in onSignOut (FR-10, EC-11, EC-12)
│   └── layouts/
│       └── RootLayout.tsx                       # [UNCHANGED] Preserves sticky header, ThemeToggle, max-w-5xl, footer (FR-1)
├── features/
│   ├── auth/
│   │   ├── index.ts                             # [UNCHANGED] Public API ({ authRoutes, initAuthSession })
│   │   └── utils/
│   │       └── initAuthSession.ts               # [MODIFY] Atomic setSession(isAuth, profile), signingOut re-entry guard, error toast on signOut rejection (FR-10, FR-11, EC-3, EC-9, EC-10, EC-12)
│   └── home/
│       ├── index.ts                             # [UNCHANGED] Minimal public API ({ homeRoutes })
│       ├── routes/
│       │   └── home.routes.tsx                  # [UNCHANGED] Protected lazy route `/` (FR-1)
│       ├── types/
│       │   └── home.type.ts                     # [NEW] HomeModuleId, HomeModuleVariant, HomeModuleIconKey (FR-5, FR-6, FR-7)
│       ├── interfaces/
│       │   └── home.interface.ts                # [NEW] HomeModuleItem contract (FR-5, FR-6, FR-7)
│       ├── utils/
│       │   ├── homeModules.ts                   # [NEW] HOME_MODULES (5 module configs + per-module toast IDs & copy) and HOME_COPY (FR-4, FR-5, FR-6, FR-7)
│       │   ├── formatHomeDate.ts                # [NEW] Pure Spanish short date formatter (Intl 'es', comma stripped, capitalized) (FR-2)
│       │   ├── formatGreeting.ts                # [NEW] Pure time-of-day greeting + first-name extraction (FR-3, EC-1, EC-6, EC-7)
│       │   └── formatAccount.ts                 # [NEW] Pure display name fallback, 2-letter Unicode initials, photoURL normalizer (FR-9, EC-1, EC-2, EC-7, EC-8)
│       ├── components/
│       │   ├── HomeWelcomeHeader.tsx            # [NEW] Editorial eyebrow date, <h1> greeting, official Melodium description (FR-2, FR-3, FR-4, EC-4)
│       │   ├── HomeModuleCard.tsx               # [NEW] Native <button type="button"> with phrasing <span> content only; hero vs upcoming variants; disabled while signingOut (FR-5, FR-6, FR-7, FR-10, FR-12, EC-4, EC-5, EC-9, EC-13)
│       │   ├── HomeAccountAvatar.tsx            # [NEW] Explicit-dimension <img> (referrerPolicy="no-referrer", alt=""), failedUrl reset without useEffect, initials & User icon fallbacks (FR-9, EC-1, EC-2, EC-3)
│       │   └── HomeAccountCard.tsx              # [NEW] Non-clickable <Card> with <h3>Mi cuenta</h3>, avatar, resolved name, optional email, "Cuenta de Google", immediate logout button with loading state (FR-5, FR-9, FR-10, FR-12, EC-1..EC-4, EC-8, EC-9)
│       └── pages/
│           └── HomePage.tsx                     # [MODIFY] Replaces "Hola mundo" with HomeWelcomeHeader + <section> (<h2 className="sr-only">) + 6-card responsive Bento Grid (FR-1..FR-12)
└── shared/
    ├── interfaces/
    │   └── session.interface.ts                 # [NEW] Domain-agnostic SessionProfile contract (FR-11)
    ├── stores/
    │   ├── session.store.ts                     # [MODIFY] Adds profile, signingOut, atomic setSession, setSigningOut (FR-10, FR-11, EC-3, EC-9, EC-10, EC-12)
    │   └── theme.store.ts                       # [MODIFY] Adds reactive resolvedTheme updated by initTheme() without useEffect (FR-8, FR-12, EC-14)
    └── components/
        ├── shadcn/ui/
        │   └── badge.tsx                        # [NEW] shadcn/ui Badge primitive for module & account badges (FR-5, FR-6, FR-12)
        └── feedback/
            └── AppToaster.tsx                   # [NEW] Single Sonner <Toaster /> with closeButton, reactive theme, useSyncExternalStore responsive position (FR-8, FR-12, AC-8)
(no tests under src/)

app/tests/
├── app/
│   ├── App.test.tsx                             # [NEW] Global AppToaster mounting & theme wiring (FR-8, FR-12)
│   ├── bootstrap.test.ts                        # [MODIFY] Verifies toast.dismiss() + queryClient.clear() on sign-out (FR-10, EC-11, EC-12)
│   └── router.test.tsx                          # [MODIFY] Replaces "Hola mundo" assertions with Home screen assertions (FR-1)
├── shared/
│   ├── session.store.test.ts                    # [MODIFY] Tests atomic setSession, profile, signingOut, setSigningOut (FR-10, FR-11)
│   ├── theme.store.test.ts                      # [MODIFY] Tests reactive resolvedTheme sync on theme & OS media changes (FR-8, FR-12)
│   └── AppToaster.test.tsx                      # [NEW] Tests closeButton, theme sync, desktop/mobile responsive position (FR-8, FR-12, AC-8)
├── features/
│   ├── auth/
│   │   └── initAuthSession.test.ts              # [MODIFY] Tests atomic setSession, signingOut guard, toast.error on signOut failure, external expiry cleanup (FR-10, FR-11, EC-9, EC-10, EC-12)
│   └── home/
│       ├── formatHomeDate.test.ts               # [NEW] Spanish short date format without comma (FR-2)
│       ├── formatGreeting.test.ts               # [NEW] Exact time boundaries (00:00..23:59) + name edge cases (FR-3, EC-1, EC-6, EC-7)
│       ├── formatAccount.test.ts                # [NEW] Display name fallback, 2-letter Unicode initials, photoURL normalizer (FR-9, EC-1, EC-2, EC-7, EC-8)
│       ├── HomeAccountCard.test.tsx             # [NEW] Profile rendering, avatar error/account-switch reset, truncation, loading/logout (FR-9, FR-10, EC-1..EC-4, EC-8, EC-9)
│       └── HomePage.test.tsx                    # [MODIFY] Replaces "Hola mundo" tests with full Bento Grid, toasts, focus, disabled state, jest-axe (FR-1..FR-12, AC-1..AC-9, EC-5, EC-13)
└── e2e/
    ├── login.spec.ts                            # [MODIFY] Updates post-login "Hola mundo" assertions to match Home screen (FR-1, FR-10)
    └── home.spec.ts                             # [NEW] Full Home E2E suite (Auth Emulator with/without displayName & photoURL, toasts, theme, sign-out) (AC-1..AC-9)
```

Architecture rules enforced (`react-architecture`, `react-feature`, `react-shared`):
- No `providers/`, no `schemas/`, no `constants/` folder inside features (feature constants live in `features/home/utils/homeModules.ts`), no empty folders, no internal `index.ts` barrels.
- Only root feature `index.ts` is public; `home/index.ts` stays minimal (`{ homeRoutes }`).
- `shadcn/ui` primitives stay exclusively in `shared/components/shadcn/ui/`.
- Tests live exclusively under `app/tests/`, mirroring `app/src/`.

---

## 3. Data Model

No Firestore collections or backend schemas are introduced in Spec 002 (Out of Scope §9). All data models are client-side TypeScript contracts and Zustand slices:

### 3.1 Shared Session Contract (`FR-10`, `FR-11`, `EC-3`, `EC-9`, `EC-10`, `EC-12`)

- **`SessionProfile`** (`shared/interfaces/session.interface.ts`):
  ```ts
  export interface SessionProfile {
    displayName: string | null
    email: string | null
    photoURL: string | null
  }
  ```
- **`SessionState`** (`shared/stores/session.store.ts`):
  ```ts
  export interface SessionState {
    isAuthenticated: boolean
    /** true until the first auth state resolution (avoids redirect flash). */
    loading: boolean
    /** Domain-agnostic display identity for authenticated sessions; null when signed out. */
    profile: SessionProfile | null
    /** true while sign-out is in flight; disables logout and Bento module triggers. */
    signingOut: boolean
    /** Incremented by requestLogout(); consumed by features/auth. */
    logoutRequestId: number
    /** Atomically updates auth status and display profile to prevent intermediate flashes. */
    setSession: (isAuthenticated: boolean, profile: SessionProfile | null) => void
    setLoading: (loading: boolean) => void
    setSigningOut: (signingOut: boolean) => void
    requestLogout: () => void
  }
  ```
  *Invariants:*
  - When `isAuthenticated === false`, `profile` is always `null`.
  - When `onAuthStateChanged` emits `null`, `initAuthSession` atomically sets `{ isAuthenticated: false, profile: null, signingOut: false }` (clearing both `profile` and any in-flight `signingOut` flag).

### 3.2 Shared Theme State (`FR-8`, `FR-12`, `EC-14`)

- **`ThemeState`** (`shared/stores/theme.store.ts` — extends Spec 001):
  ```ts
  export interface ThemeState {
    theme: ThemePreference       // 'light' | 'dark' | 'system' (persisted in localStorage)
    resolvedTheme: ResolvedTheme // 'light' | 'dark' (ephemeral, synced by initTheme())
    setTheme: (theme: ThemePreference) => void
    setResolvedTheme: (resolvedTheme: ResolvedTheme) => void
  }
  ```
  *Persistence:* `partialize` continues persisting only `{ theme }`; `resolvedTheme` is computed on init and updated by `initTheme()` whenever `theme` or `prefers-color-scheme` changes.

### 3.3 Home Feature Catalog & Types (`FR-4`, `FR-5`, `FR-6`, `FR-7`, `EC-5`)

- **`HomeModuleId` / `HomeModuleVariant` / `HomeModuleIconKey`** (`features/home/types/home.type.ts`):
  ```ts
  export type HomeModuleId =
    | 'chord-sheets'
    | 'compositions'
    | 'setlists'
    | 'tabs'
    | 'sheet-music'

  export type HomeModuleVariant = 'hero' | 'upcoming'

  export type HomeModuleIconKey =
    | 'music'
    | 'folder-music'
    | 'list-music'
    | 'guitar'
    | 'file-music'
  ```
- **`HomeModuleItem`** (`features/home/interfaces/home.interface.ts`):
  ```ts
  export interface HomeModuleItem {
    id: HomeModuleId
    toastId: string
    title: string
    description: string
    badgeLabel: string
    toastMessage: string
    variant: HomeModuleVariant
    icon: HomeModuleIconKey
    decorativePreview?: string // "Am · G · C · F" on hero card only
  }
  ```
- **`HOME_MODULES` & `HOME_COPY`** (`features/home/utils/homeModules.ts`):
  - Fixed readonly array of the 5 module items with exact Spanish titles, descriptions, badges (`"Próximo lanzamiento"` vs `"Próximamente"`), per-module `toastId` (`home-module-chord-sheets`, `home-module-compositions`, `home-module-setlists`, `home-module-tabs`, `home-module-sheet-music`), and exact grammatically correct Spanish toast messages (`FR-5`, `FR-6`, `FR-7`).
  - `HOME_COPY` holds fixed editorial/UI copy (`FR-4` description, `"Módulos y cuenta"`, `"Mi cuenta"`, `"Cuenta de Google"`, `"Cerrar sesión"`, `"Cerrando sesión…"`, `"Músico"`).

### 3.4 Pure View Derivations (no store persistence; computed at render)

- `formatHomeDate(date: Date): string` → `"Sábado 28 de noviembre"` (`FR-2`).
- `formatGreeting(date: Date, displayName: string | null): string` → `"Buenas tardes, Emmanuel"` or `"Buenas tardes"` (`FR-3`).
- `resolveAccountName(displayName: string | null, email: string | null): string` → trimmed `displayName` → trimmed email local-part → `"Músico"` (`FR-9`).
- `getAccountInitials(displayName: string | null): string | null` → up to 2 uppercase Unicode letters (`"ET"`, `"JC"`, `"E"`) or `null` (`FR-9`).
- `normalizePhotoUrl(photoURL: string | null): string | null` → trimmed non-empty URL or `null` (`EC-2`).

---

## 4. Decisions (with rejected alternatives)

| # | Decision | Chosen | Rejected alternative | Rationale | Covers |
|---|----------|--------|----------------------|-----------|--------|
| D1 | User profile sharing across features | Promote domain-agnostic `SessionProfile` to `shared/interfaces/session.interface.ts` and store in `shared/stores/session.store.ts` | Import `useAuthStore` from `@/features/auth` inside `features/home` | Preserves zero cross-feature imports and satisfies `react-shared` Promotion Gate (2 features: `auth` writes, `home` reads; no `uid` or Firebase types in `shared`). | FR-11, Constitution §3 |
| D2 | Atomic session transition | Replace `setAuthenticated(boolean)` with atomic `setSession(isAuthenticated, profile)` in `session.store.ts` | Keep separate `setAuthenticated()` + `setProfile()` calls | Eliminates intermediate render frames where `isAuthenticated === true` while `profile === null` (prevents greeting/account fallback flash). Only 2 callsites exist in the repo. | FR-11, EC-3, EC-12 |
| D3 | Global `<Toaster />` mount location | Dedicated `shared/components/feedback/AppToaster.tsx` mounted once in `app/App.tsx` | Mount inside `HomePage.tsx` or `RootLayout.tsx` | Per `ask-sonner`, one root Toaster prevents duplicate toasts and survives `RouteErrorBoundary` / layout remounts; `shared/components/feedback/` is the canonical feedback folder (`react-shared`). | FR-8, AC-8 |
| D4 | Zero-`useEffect` theme sync for Sonner | Add reactive `resolvedTheme` to `theme.store.ts`, updated inside `initTheme()` (outside React) | Read `<html class="dark">` inside a `useEffect` / `MutationObserver` in `AppToaster` | Complies with Constitution §3 / `react-effects` (zero `useEffect`); `initTheme()` already subscribes to `theme.store` and `prefers-color-scheme`. | FR-8, FR-12, EC-14, Constitution §3 |
| D5 | Zero-`useEffect` responsive toast position | Local `useSyncExternalStore` over `window.matchMedia('(min-width: 640px)')` inside `AppToaster.tsx` | `useEffect` resize listener, or creating `shared/hooks/useMediaQuery.ts` now | Complies with `react-effects` (`useSyncExternalStore` is the approved alternative) AND respects `react-shared` Promotion Gate (only 1 consumer today, so no premature shared hook). | FR-8, AC-8, Constitution §3 |
| D6 | Logout lifecycle, double-click guard, toast cleanup & error feedback | `signingOut` flag in `session.store.ts`; re-entry guard + `toast.error(...)` in `features/auth/utils/initAuthSession.ts`; `toast.dismiss()` in `app/bootstrap.ts` `onSignOut` | Keep silent `.catch(() => undefined)`, or import `sonner` directly inside `shared/stores/session.store.ts` | Keeps `shared/stores/` UI-agnostic, guarantees single in-flight sign-out, disables controls during logout, surfaces Spanish error on failure, and dismisses toasts on both manual logout and external expiry. | FR-10, EC-9, EC-10, EC-11, EC-12 |
| D7 | HTML5-valid interactive module cards & heading tree | `<section aria-labelledby="home-bento-heading">` + `<h2 className="sr-only">` (`"Módulos y cuenta"`) + 5 native `<button type="button">` cards with phrasing `<span>` content only + `<h3>Mi cuenta</h3>` in `HomeAccountCard` | Nest `<h2>` inside `<button>`, or use clickable `<div role="button">` | Valid HTML5 content model (`<button>` allows phrasing content only), zero skipped heading levels (`h1 → h2 → h3`), full keyboard support (`Tab`/`Enter`/`Space`), zero `jest-axe` violations. | FR-5, AC-9, Constitution §2 (WCAG 2.2) |
| D8 | Avatar error state reset without `useEffect` | Track `failedUrl: string | null` in `HomeAccountAvatar` (`showImage = url !== null && failedUrl !== url`) | Track boolean `hasError` and reset in `useEffect([photoURL])` | Changing `photoURL` (e.g., Account A → Account B) automatically invalidates stale failures with zero `useEffect` and zero extra render cycle. | FR-9, EC-2, EC-3, Constitution §3 |
| D9 | Status badges primitive | Install `shadcn/ui` `Badge` into `shared/components/shadcn/ui/badge.tsx` | Hand-write ad-hoc styled `<span>` badges per component | Follows Constitution §3 and `react-shared` (`shadcn/ui` first, canonical folder), keeps consistent focus/contrast variants across themes. | FR-5, FR-6, FR-12, Constitution §3 |
| D10 | Hero card (`Hojas de acordes`) visual treatment | Filled brand violet `linear-gradient` surface with constant white text across light/dark themes (anchored to `LoginPage`) + `"Próximo lanzamiento"` + monospace `"Am · G · C · F"` (`aria-hidden="true"`) | Neutral card surface with thin violet border | Establishes unmistakable visual hierarchy for the v1 Chord Sheets milestone, preserves visual continuity with `LoginPage`, and maintains guaranteed AA contrast in both themes. | FR-6, FR-12, AC-4 |
| D11 | Per-module stable Sonner toast IDs | Assign unique static `toastId` per module in `HOME_MODULES` (`home-module-*`) passed to `toast.info(msg, { id })` | Single global toast `id` across all modules, or no `id` | Prevents toast stacking on repeated clicks of the same module while allowing users who click two different modules to see each module's feedback clearly. | FR-7, AC-5, EC-5 |
| D12 | Pure formatting utilities with injected `Date` | Pure functions in `features/home/utils/` accepting `date: Date` (defaulting to `new Date()` at callsite in `HomePage`) | Inline `Date` logic in JSX, or `useEffect` interval clock | Deterministic unit testing across exact midnight/shift boundaries (`00:00`, `04:59`, `05:00`, `11:59`, `12:00`, `18:59`, `19:00`, `23:59`) with zero `useEffect` timers. | FR-2, FR-3, FR-9, EC-6, Constitution §3 |
| D13 | Deterministic Spanish short date formatting | `Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' })` + `.replace(/,/g, '')` + uppercase first char | Add `date-fns` / `dayjs`, or rely on raw `Intl` output | Zero additional bundle dependencies (Constitution §6) and deterministic comma-free `"Sábado 28 de noviembre"` across V8/ICU builds. | FR-2, Constitution §6 |
| D14 | Bento Grid responsive layout inside `RootLayout` `max-w-5xl` | `grid-cols-1 sm:grid-cols-2 lg:grid-cols-6` with DOM order `Hojas de acordes (4)` → `Mi cuenta (2)` → `Mis composiciones (3)` → `Repertorios (3)` → `Tablaturas (3)` → `Partituras (3)`, keeping `RootLayout` `max-w-5xl` untouched | CSS `order-*` visual reordering, 4-column narrow bottom row, or widening `RootLayout` | Zero orphan gaps at every breakpoint, generous card widths at `lg` (`1024px`) for Spanish titles + badges, DOM order = visual focus order (WCAG 2.2), and zero global layout churn. | FR-1, FR-5, AC-4, AC-9, EC-4 |
| D15 | Avatar rendering implementation | Lightweight `HomeAccountAvatar.tsx` wrapping native `<img width={48} height={48} referrerPolicy="no-referrer" alt="" />` + `failedUrl` state | Install `shadcn/ui` Radix `Avatar` (`AvatarImage` / `AvatarFallback`) | Guarantees explicit `width`/`height` (CLS = 0), explicit `referrerPolicy="no-referrer"` for Google avatars, synchronous deterministic `onError` testing in jsdom/Vitest (avoiding Radix internal `window.Image` preload quirks), and minimal bundle footprint. | FR-9, EC-2, EC-3, Constitution §6 |

---

## 5. RF Coverage Matrix

| Requirement / Gate | Covered by (Modules) | Decisions | Verified by (Tests) |
|--------------------|----------------------|-----------|---------------------|
| **FR-1** (Protected `/` inside `RootLayout` `max-w-5xl`) | `RootLayout.tsx`, `home.routes.tsx`, `HomePage.tsx` | D14 | `router.test.tsx`, `HomePage.test.tsx`, `login.spec.ts`, `home.spec.ts` |
| **FR-2** (Short Spanish local date without comma) | `formatHomeDate.ts`, `HomeWelcomeHeader.tsx` | D12, D13 | `formatHomeDate.test.ts`, `HomePage.test.tsx`, `home.spec.ts` |
| **FR-3** (Time-adaptive Spanish greeting + first name / fallback) | `formatGreeting.ts`, `HomeWelcomeHeader.tsx` | D12 | `formatGreeting.test.ts`, `HomePage.test.tsx`, `home.spec.ts` |
| **FR-4** (Official concise Melodium description) | `homeModules.ts` (`HOME_COPY`), `HomeWelcomeHeader.tsx` | — | `HomePage.test.tsx`, `home.spec.ts` |
| **FR-5** (6-card responsive Bento Grid: 5 modules + `Mi cuenta`) | `home.type.ts`, `home.interface.ts`, `homeModules.ts`, `HomeModuleCard.tsx`, `HomeAccountCard.tsx`, `HomePage.tsx`, `badge.tsx` | D7, D9, D14 | `HomePage.test.tsx`, `HomeAccountCard.test.tsx`, `home.spec.ts` |
| **FR-6** (Hero filled violet gradient + `"Próximo lanzamiento"` + `"Am · G · C · F"` vs `"Próximamente"`) | `homeModules.ts`, `HomeModuleCard.tsx`, `badge.tsx` | D9, D10 | `HomePage.test.tsx`, `home.spec.ts` |
| **FR-7** (No navigation + per-module stable ID Spanish `toast.info`) | `homeModules.ts`, `HomeModuleCard.tsx`, `HomePage.tsx` | D11 | `HomePage.test.tsx`, `home.spec.ts` |
| **FR-8** (Single global `<AppToaster />` in `App.tsx`, theme-synced, `closeButton`, responsive position, zero `useEffect`) | `App.tsx`, `AppToaster.tsx`, `theme.store.ts` | D3, D4, D5 | `App.test.tsx`, `AppToaster.test.tsx`, `theme.store.test.ts`, `home.spec.ts` |
| **FR-9** (`Mi cuenta` profile, name fallback chain, 2-letter Unicode initials / `User` icon avatar fallback) | `formatAccount.ts`, `HomeAccountAvatar.tsx`, `HomeAccountCard.tsx` | D8, D12, D15 | `formatAccount.test.ts`, `HomeAccountCard.test.tsx`, `home.spec.ts` |
| **FR-10** (Immediate sign-out, disable button & module cards while `signingOut`, `toast.dismiss()`, cache/profile clear, error toast on failure) | `session.store.ts`, `initAuthSession.ts`, `bootstrap.ts`, `HomeAccountCard.tsx`, `HomeModuleCard.tsx`, `HomePage.tsx` | D2, D6 | `session.store.test.ts`, `initAuthSession.test.ts`, `bootstrap.test.ts`, `HomeAccountCard.test.tsx`, `HomePage.test.tsx`, `login.spec.ts`, `home.spec.ts` |
| **FR-11** (Shared `SessionProfile` promotion gate + atomic `setSession`, zero cross-feature imports) | `session.interface.ts`, `session.store.ts`, `initAuthSession.ts`, `HomePage.tsx` | D1, D2 | `session.store.test.ts`, `initAuthSession.test.ts`, `pnpm lint` + `pnpm typecheck` |
| **FR-12** (Dual `light`/`dark`/`system` theme parity on Home & toasts) | `theme.store.ts`, `AppToaster.tsx`, `HomeModuleCard.tsx`, `HomeAccountCard.tsx`, `HomePage.tsx` | D4, D10 | `theme.store.test.ts`, `AppToaster.test.tsx`, `home.spec.ts` |
| **NFR — WCAG 2.2** (`2.4.11` Focus Not Obscured via `scroll-mt-20`, `2.5.8` Target Size ≥ 24×24px, `1.4.10` Reflow `320px`, valid HTML5 headings/`<button>`) | `HomeWelcomeHeader.tsx`, `HomeModuleCard.tsx`, `HomeAccountAvatar.tsx`, `HomeAccountCard.tsx`, `HomePage.tsx`, `AppToaster.tsx` | D7, D14, D15 | `HomePage.test.tsx` (`jest-axe` + keyboard focus assertions), `HomeAccountCard.test.tsx`, `home.spec.ts` |
| **NFR — Performance & Zero `useEffect`** (LCP/INP/CLS, bundle budget, zero new effects) | All `app/src/` changes (`HomeAccountAvatar` dimensions, pure utils, `useSyncExternalStore`, `theme.store`) | D4, D5, D8, D12, D13, D15 | `pnpm build` chunk size check (target initial JS < 200KB gzipped), code review / grep check for zero `useEffect` |

---

## 6. Test Strategy

All unit and integration tests live under `app/tests/` mirroring `app/src/` (`react-testing`); E2E tests live under `app/tests/e2e/`. Threshold: **≥ 90%** across lines, functions, branches, and statements (enforced in `app/vite.config.ts` and Constitution §4).

### 6.1 Unit & Component Tests (Vitest + Testing Library + `jest-axe`)

1. **Pure utilities (`tests/features/home/`):**
   - `formatHomeDate.test.ts` (`FR-2`): formats sample dates across months/weekdays in Spanish without commas and with uppercase first letter.
   - `formatGreeting.test.ts` (`FR-3`, `EC-1`, `EC-6`, `EC-7`): tests all 8 exact time boundaries (`00:00`, `04:59`, `05:00`, `11:59`, `12:00`, `18:59`, `19:00`, `23:59`), multi-word names, leading/trailing/multiple spaces, whitespace-only, `""`, and `null`.
   - `formatAccount.test.ts` (`FR-9`, `EC-1`, `EC-2`, `EC-7`, `EC-8`): tests `resolveAccountName` (full trimmed name, email local-part fallback, malformed/empty email → `"Músico"`), `getAccountInitials` (1-word, 2-word, 3+-word, accented Unicode, symbols/emojis → `null`), and `normalizePhotoUrl` (`null`, `""`, `"   "`, valid URL).
2. **Shared stores & feedback (`tests/shared/`):**
   - `session.store.test.ts` (`FR-10`, `FR-11`, `D2`): updates existing tests for atomic `setSession(true, profile)`, `setSession(false, null)`, `signingOut`, `setSigningOut`, and `requestLogout`.
   - `theme.store.test.ts` (`FR-8`, `FR-12`, `D4`): adds assertions that `resolvedTheme` updates synchronously on `initTheme()`, `setTheme('light' | 'dark' | 'system')`, and `matchMedia` change events.
   - `AppToaster.test.tsx` (`FR-8`, `FR-12`, `AC-8`, `D3`, `D5`): verifies `Toaster` receives `closeButton`, reactive `theme` from `theme.store`, and `position="bottom-right"` when `matchMedia('(min-width: 640px)')` matches vs `position="top-center"` on mobile (including reactive media query change).
3. **Auth session & app composition (`tests/features/auth/`, `tests/app/`):**
   - `initAuthSession.test.ts` (`FR-10`, `FR-11`, `EC-3`, `EC-9`, `EC-10`, `EC-12`, `D6`): verifies `onAuthStateChanged(user)` calls `setSession(true, profile)` atomically; `onAuthStateChanged(null)` clears `profile` and resets `signingOut`; double `requestLogout()` while `signingOut === true` calls `signOutUser()` only once; rejected `signOutUser()` resets `signingOut` to `false` and fires `toast.error('No se pudo cerrar sesión. Intenta de nuevo.')`.
   - `bootstrap.test.ts` (`FR-10`, `EC-11`, `EC-12`, `D6`): verifies `onSignOut` calls both `queryClient.clear()` and `toast.dismiss()`.
   - `App.test.tsx` (`FR-8`, `FR-12`, `D3`): verifies a single global toaster mounts at app root.
   - `router.test.tsx` (`FR-1`, Spec 001 regression update): updates the two `"Hola mundo"` assertions (`AC-5`, `FR-3`) to verify the new Home screen renders on `/`.
4. **Home components & page (`tests/features/home/`):**
   - `HomeAccountCard.test.tsx` (`FR-5`, `FR-9`, `FR-10`, `EC-1`–`EC-4`, `EC-8`, `EC-9`, `D8`, `D15`): verifies full profile display, `alt=""` & `referrerPolicy="no-referrer"`, image `onError` falling back to 2-letter initials, rerendering with a new `photoURL` (Account A → Account B) restoring the image cleanly without `useEffect`, fallback to email local-part / `"Músico"` + `User` icon, omitted email row when `email === null`, long name/email handling, disabled spinner state when `signingOut === true`, and `"Cerrar sesión"` calling `requestLogout()`.
   - `HomePage.test.tsx` (`FR-1`–`FR-12`, `AC-1`–`AC-9`, `EC-5`, `EC-13`, `D7`, `D11`): replaces Spec 001 `"Hola mundo"` tests; verifies date, greeting, official description, all 6 Bento cards, `"Próximo lanzamiento"` vs `"Próximamente"`, `"Am · G · C · F"` (`aria-hidden="true"`), clicking/keyboard-activating each of the 5 modules fires `toast.info` with its exact Spanish message and unique `id` without navigation while preserving focus on the activated `<button>`, all 5 module buttons + logout button disabled while `signingOut === true`, valid HTML5 structure (no headings inside `<button>`), and `jest-axe` zero violations.

### 6.2 E2E Tests (Playwright + Firebase Auth Emulator)

1. **`tests/e2e/login.spec.ts` (Modify — Spec 001 regression alignment):**
   - Replace the 3 `"Hola mundo"` heading assertions (`AC-2`, `AC-5`, `AC-6`) with assertions matching the new Home Bento Grid (e.g., greeting heading + `"Hojas de acordes"` button / `"Mi cuenta"` heading), preserving all Spec 001 auth flows.
2. **`tests/e2e/home.spec.ts` (New — Spec 002 `AC-1`–`AC-9`):**
   - **Authenticated Home with full profile (`displayName` + `photoURL` in Auth Emulator):** verifies Spanish short date, adaptive greeting with first name, official description, all 6 Bento cards (`Hojas de acordes` hero + `"Próximo lanzamiento"`, 4 `"Próximamente"` modules, `Mi cuenta` with name/email/`"Cuenta de Google"`).
   - **Authenticated Home with minimal profile (no `displayName`, no `photoURL`):** verifies greeting omits name/comma cleanly and `Mi cuenta` displays email local-part fallback without broken images.
   - **Module toast interactions without navigation:** clicks `"Hojas de acordes"` and `"Tablaturas"`, asserts exact Spanish toast text, asserts URL stays `/`, clicks `"Tablaturas"` again to confirm no duplicate toast stacks, and closes a toast via its `closeButton`.
   - **Theme parity:** toggles theme (`system` → `light` → `dark`) on `/` and verifies `<html class="dark">` and toast theme synchronization.
   - **Immediate sign-out + toast cleanup:** triggers a module toast, clicks `"Cerrar sesión"`, verifies redirect to `/login` and confirms the Home toast is dismissed.

### 6.3 Quality, Architecture & Performance Gates (Constitution §3–§6)

- `cd app && pnpm typecheck` (`tsc -b`) — 0 errors.
- `cd app && pnpm lint` (`oxlint`) — 0 warnings/errors.
- `cd app && pnpm test:coverage` — 100% pass, ≥ 90% coverage across lines, functions, branches, statements.
- `cd app && pnpm e2e` (against Firebase Auth Emulator + preview build) — 100% pass (`login.spec.ts` + `home.spec.ts`).
- `cd app && pnpm build` — inspect production chunk sizes against `react-performance` budget (target initial JS < 200KB gzipped; confirm `HomePage` stays lazy-loaded in its own route chunk).
- Architecture & effect audit: verify zero `useEffect`/`useLayoutEffect`/`useInsertionEffect` additions in `app/src/` and zero imports from `@/features/auth` inside `app/src/features/home/`.

---

## 7. Files to Create / Modify

### Create
- **Shared:** `app/src/shared/interfaces/session.interface.ts`, `app/src/shared/components/shadcn/ui/badge.tsx`, `app/src/shared/components/feedback/AppToaster.tsx`
- **Feature `home`:** `app/src/features/home/types/home.type.ts`, `app/src/features/home/interfaces/home.interface.ts`, `app/src/features/home/utils/homeModules.ts`, `app/src/features/home/utils/formatHomeDate.ts`, `app/src/features/home/utils/formatGreeting.ts`, `app/src/features/home/utils/formatAccount.ts`, `app/src/features/home/components/HomeWelcomeHeader.tsx`, `app/src/features/home/components/HomeModuleCard.tsx`, `app/src/features/home/components/HomeAccountAvatar.tsx`, `app/src/features/home/components/HomeAccountCard.tsx`
- **Tests:** `app/tests/app/App.test.tsx`, `app/tests/shared/AppToaster.test.tsx`, `app/tests/features/home/formatHomeDate.test.ts`, `app/tests/features/home/formatGreeting.test.ts`, `app/tests/features/home/formatAccount.test.ts`, `app/tests/features/home/HomeAccountCard.test.tsx`, `app/tests/e2e/home.spec.ts`

### Modify
- **App:** `app/src/app/App.tsx`, `app/src/app/bootstrap.ts`
- **Shared:** `app/src/shared/stores/session.store.ts`, `app/src/shared/stores/theme.store.ts`
- **Feature `auth`:** `app/src/features/auth/utils/initAuthSession.ts`
- **Feature `home`:** `app/src/features/home/pages/HomePage.tsx`
- **Tests:** `app/tests/app/bootstrap.test.ts`, `app/tests/app/router.test.tsx`, `app/tests/shared/session.store.test.ts`, `app/tests/shared/theme.store.test.ts`, `app/tests/features/auth/initAuthSession.test.ts`, `app/tests/features/home/HomePage.test.tsx`, `app/tests/e2e/login.spec.ts`

### Unchanged (explicitly verified)
- `app/src/app/layouts/RootLayout.tsx` (`max-w-5xl`, sticky header, `ThemeToggle`, footer preserved)
- `app/src/features/home/index.ts`, `app/src/features/home/routes/home.routes.tsx`
- `app/src/features/auth/index.ts`, `app/src/features/auth/stores/auth.store.ts`
- `specs/001-login-mvp/task.md`
