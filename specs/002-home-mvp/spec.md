# Spec 002 — Home

**Status:** Done
**Version:** 1.0.0
**Supersedes:** Spec 001 `FR-10` placeholder (`"Hola mundo"`)

## 1. Overview & Goal
Replace the temporary `"Hola mundo"` placeholder on the protected route `/` with
Melodium's Home hub. Authenticated users land on an editorial welcome header
(short local date, time-adaptive personalized greeting, and concise description
of Melodium) followed by a responsive 6-card Bento Grid that highlights upcoming
musical modules—giving top visual prominence to **Hojas de acordes** as the v1
milestone—and includes a functional **Mi cuenta** card with general Google
account details and immediate sign-out.

Module cards in the Bento Grid do not navigate anywhere in this spec; activating
them provides clear, non-intrusive toast feedback via Sonner while keeping the
user on `/`.

## 2. User Stories
- As an authenticated musician, I see today's date, a warm time-of-day greeting
  with my name, and a brief overview of Melodium, so the app feels welcoming and
  purposeful from the first screen.
- As an authenticated musician, I see a Bento Grid with Melodium's core modules
  (with **Hojas de acordes** highlighted as the first upcoming release), so I
  immediately understand where I will create and organize my music.
- As a user clicking an upcoming module card, I receive clear feedback that the
  module is not available yet without broken links or unexpected navigation.
- As an authenticated user, I see my basic Google account information (avatar,
  name, email) and can sign out immediately from the **Mi cuenta** card.

## 3. Functional Requirements
- FR-1: Route `/` remains protected (`RequireAuth`) and renders inside the
  existing `RootLayout`, preserving the global sticky header (Melodium brand and
  `ThemeToggle` — amended in Spec 003 `v1.4.2` to use uniform full-viewport
  `w-full h-14 px-4 sm:px-5` measurements across every route; *further amended
  by Spec `004-portal-sidebar` `FR-1`/`FR-2`: authenticated portal routes render
  the full-height left `PortalSidebar` owning the Melodium brand lockup
  alongside a compact `h-14` top bar with sidebar toggle and `ThemeToggle`*),
  `<main>`, footer, and Home's `max-w-5xl` content container width.
- FR-2: The top header displays the current local date in Spanish short format
  using `Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' })`
  with the browser's local timezone, explicitly removing any comma (`,`)
  inserted by the runtime and capitalizing the first letter (e.g.,
  `"Sábado 28 de noviembre"`).
- FR-3: The top header displays a time-adaptive Spanish greeting based on the
  user's local browser hour:
  - `05:00 – 11:59` → `"Buenos días"`
  - `12:00 – 18:59` → `"Buenas tardes"`
  - `19:00 – 04:59` → `"Buenas noches"`
  When `displayName` is non-empty after trimming, append the first
  whitespace-delimited token (e.g., `"Buenas tardes, Emmanuel"`). When
  `displayName` is `null`, empty, or whitespace-only, omit the name and comma
  gracefully (e.g., `"Buenas tardes"`).
- FR-4: Beneath the greeting, display the official concise description of
  Melodium in Spanish:
  `"Tu espacio para centralizar, escribir y organizar tus composiciones musicales en un solo lugar."`
- FR-5: Render a responsive 6-card Bento Grid containing 5 module cards (titled
  as modules with brief action-oriented descriptions) and 1 functional account
  card *(amended by Spec `009-chord-library` `FR-1`: adds **Biblioteca de acordes**
  as a second active navigable module card `<Link to="/chord-library">` with
  badge `"Disponible"` spanning full width directly below the Hero + `Mi cuenta`
  row while preserving the 2×2 grid of the 4 `"Próximamente"` modules)*:
  1. **Hojas de acordes** *(Featured Hero card)* — `"Escribe y organiza tus canciones con acordes, letras y estructura."` — Badge: `"Próximo lanzamiento"`. *(Amended: badge `"Disponible"` and `<Link to="/chord-sheets">` navigation superseded by Spec `003-chord-sheets-mvp` `FR-2`.)*
  2. **Mi cuenta** *(Active functional card)* — Displays Google avatar (or
     initials/icon fallback), full name (or fallback), `email`, `"Cuenta de Google"`
     indicator, and immediate `"Cerrar sesión"` button.
  3. **Mis composiciones** — `"Consulta, busca y retoma todas tus composiciones guardadas."` — Badge: `"Próximamente"`.
  4. **Repertorios** — `"Agrupa tus canciones en listas para ensayos, clases o en vivo."` — Badge: `"Próximamente"`.
  5. **Tablaturas** — `"Crea y consulta tablaturas para guitarra y bajo por cuerdas y trastes."` — Badge: `"Próximamente"`.
  6. **Partituras** — `"Redacta y conserva tus obras en notación musical estándar."` — Badge: `"Próximamente"`.
- FR-6: Visual hierarchy — **Hojas de acordes** is visually highlighted as the
  Hero card of the Bento Grid using a filled brand violet gradient surface with
  constant white text in both light and dark themes (matching the brand panel of
  `LoginPage`) *(amended by Spec `007-configuration` `FR-4`: tokenized via
  `var(--brand-gradient)` so the Hero card harmonizes with all 5 curated accent
  palettes while preserving constant white text contrast `≥ 7.8:1`)*, larger
  desktop column span, a high-contrast
  `"Próximo lanzamiento"` badge *(amended to `"Disponible"` by Spec `003-chord-sheets-mvp` `FR-2`)*, and the decorative monospace chord progression
  `"Am · G · C · F"` marked `aria-hidden="true"`. The other 4 module cards share
  a consistent theme-adapted surface and neutral `"Próximamente"` badge
  treatment. *(Amended by Spec `009-chord-library` `FR-1`: adds **Biblioteca de
  acordes** as an active `variant: 'active'` full-width card below the Hero +
  Account row with primary-tinted `"Disponible"` badge, `"Guitarra · Piano"`
  preview chip, and `ArrowRight` affordance, expanding the Bento Grid to 7 cards
  while keeping the 4 `"Próximamente"` cards in a balanced 2×2 grid.)*
- FR-7: Module card interaction — Clicking or keyboard-activating any of the 5
  module cards performs **no** route navigation (the user stays on `/`). Instead,
  it displays a Spanish informational Sonner toast (`toast.info`) using a
  **unique stable `id` per module** so repeated rapid clicks on the same module
  update that module's toast without stacking duplicates:
  - **Hojas de acordes** (`home-module-chord-sheets`):
    `"Hojas de acordes será el primer módulo disponible en Melodium."` *(Amended: superseded by Spec `003-chord-sheets-mvp` `FR-2`, now navigates directly to `/chord-sheets`.)*
  - **Mis composiciones** (`home-module-compositions`):
    `"Mis composiciones estarán disponibles próximamente."`
  - **Repertorios** (`home-module-setlists`):
    `"Repertorios estarán disponibles próximamente."`
  - **Tablaturas** (`home-module-tabs`):
    `"Tablaturas estarán disponibles próximamente."`
  - **Partituras** (`home-module-sheet-music`):
    `"Partituras estarán disponibles próximamente."`
- FR-8: Mount a single global Sonner `<Toaster />` in `App.tsx` (root level so
  it survives route errors), configured with:
  - Synchronization to the active resolved theme (`light` / `dark`, tracking
    `system` preference) without using `useEffect`.
  - Manual dismiss button enabled (`closeButton`) for accessibility.
  - Responsive positioning: `bottom-right` on desktop (`>= 640px`) and
    `top-center` on mobile (`< 640px`) to avoid overlapping `"Cerrar sesión"` or
    lower interactive controls.
- FR-9: **Mi cuenta** displays general Google account information (`photoURL`,
  display name, `email`, and `"Cuenta de Google"` indicator):
  - **Display name resolution:** Show trimmed `displayName` when available; if
    `displayName` is `null`, empty, or whitespace-only, fall back to the trimmed
    local-part of `email` (substring before `@`) when `email` is present; if
    both are unavailable, display `"Músico"`.
  - **Avatar resolution:** Render `photoURL` when non-empty and successfully
    loaded. When `photoURL` is `null`, empty, whitespace-only, or fails to load,
    render an initials avatar derived from `displayName` (up to 2 uppercase
    Unicode letters: first letter of the first word + first letter of the last
    word for multi-word names, e.g., `"Emmanuel Toledo"` → `"ET"`, `"Juan de la
    Cruz"` → `"JC"`, or 1 uppercase letter for single-word names, e.g.,
    `"Emmanuel"` → `"E"`). When `displayName` has no alphabetic characters or is
    absent, render a generic user icon (`User` from `lucide-react`).
- FR-10: Clicking `"Cerrar sesión"` inside **Mi cuenta** triggers immediate
  sign-out (no confirmation modal) via `session.store.requestLogout()`:
  - While sign-out is in flight (`signingOut === true`), disable the
    `"Cerrar sesión"` button (showing `"Cerrando sesión…"` with a spinner) and
    disable the 5 module card buttons to prevent duplicate requests or
    concurrent actions.
  - On sign-out completion, dismiss any active toasts (`toast.dismiss()`), clear
    React Query cache, clear the shared `SessionProfile`, and redirect to
    `/login` (preserving Spec 001 `AC-6`).
  - If `signOut` fails (network or SDK error), reset `signingOut` to `false`,
    re-enable controls, keep the user on `/`, and show a Spanish error toast:
    `"No se pudo cerrar sesión. Intenta de nuevo."`.
- FR-11: Promote a minimal, domain-agnostic `SessionProfile` contract to
  `shared/interfaces/session.interface.ts` and expose atomic session state
  (`profile`, `signingOut`, `setSession`, `setSigningOut`) on
  `shared/stores/session.store.ts` (per `react-shared` Promotion Gate and Spec
  001 plan decision D13). `features/auth` writes and clears it atomically during
  auth transitions; `features/home` reads it without importing `features/auth`.
- FR-12: The Home screen and Sonner toasts support dual theme
  (`light` / `dark` / `system`) using the semantic tokens in `app/src/index.css`.

## 4. Non-Functional Requirements
- Performance:
  - Target Core Web Vitals: LCP < 2.5s, INP < 200ms, CLS < 0.1.
  - Bundle budgets enforced per Constitution §6 and `react-performance` skill
    (verify incremental bundle cost of root `<Toaster />` and any added
    `shadcn/ui` primitives during implementation).
  - Avatar image uses explicit fixed dimensions (`width`/`height`) and
    `referrerPolicy="no-referrer"` to prevent CLS and Google CDN image errors.
- Accessibility (WCAG 2.2 baseline):
  - **Valid HTML5 heading hierarchy:** Single `<h1>` for the personalized
    greeting; a visually hidden `<h2 id="home-bento-heading" className="sr-only">`
    (`"Módulos y cuenta"`) labeling the Bento `<section>`; `<h3>` (`"Mi cuenta"`)
    inside the account card.
  - **Valid HTML5 interactive cards:** The 5 interactive module cards are
    implemented as native `<button type="button">` elements containing **only
    phrasing content** (`<span>` elements styled for badge, icon, title, and
    description—never `<h2>`/`<h3>` headings nested inside `<button>`), fully
    operable via `Tab`, `Enter`, and `Space` with visible `focus-visible`
    outlines.
  - Natural DOM order matches visual Bento Grid order across all breakpoints so
    keyboard focus never jumps unexpectedly.
  - **WCAG 2.2 2.4.11 Focus Not Obscured (Minimum):** Focused interactive cards
    and buttons are never fully obscured by the sticky `RootLayout` header
    (`scroll-margin-top`) or the floating `<Toaster />`.
  - **WCAG 2.2 2.5.8 Target Size (Minimum):** All interactive controls
    (including `"Cerrar sesión"` and toast `closeButton`) meet at least
    24×24px target size (preferring ≥ 44×44px on touch).
  - **WCAG 2.2 1.4.10 Reflow:** Layout reflows cleanly down to `320px` width and
    200%–400% browser zoom without horizontal overflow.
  - AA contrast in both light and dark themes (including white text on the Hero
    violet gradient, badges, and Sonner toasts).
  - Respect `prefers-reduced-motion` for hover/press transitions.
  - Decorative elements (`"Am · G · C · F"`, decorative icons, and avatar image
    `alt=""` / initials container adjacent to the visible user name) are marked
    `aria-hidden="true"` or `alt=""` to prevent redundant screen reader output.
  - Toast notifications are announced politely via Sonner's live region without
    stealing focus from the activated card button.
- i18n: All user-facing copy, badges, toasts, and date formatting are in
  Spanish; all documentation, code, and comments remain in English
  (Constitution §8).
- Engineering: Zero new `useEffect` calls (Constitution §3); strict TypeScript;
  zero cross-feature imports (`app → features → shared`).

## 5. UI/UX
- **Container & layout alignment:** Renders inside `RootLayout`, keeping Home's
  content aligned to `max-w-5xl` with generous vertical breathing room below the
  uniform full-viewport sticky global header (`w-full h-14 px-4 sm:px-5`,
  Spec 003 `v1.4.2`; *amended by Spec `004-portal-sidebar`: inside the portal
  shell's right content column beside the full-height left `PortalSidebar` and
  below its compact `h-14` top bar*) and above the global footer.
- **Top welcome header:**
  - Short Spanish date (e.g., `"Sábado 28 de noviembre"`) above the greeting in
    subtle editorial eyebrow typography.
  - Time-adaptive personalized greeting rendered in display `Space Grotesk`
    (`<h1>`), e.g., `"Buenas tardes, Emmanuel"`.
  - Concise non-intrusive description (`"Tu espacio para centralizar, escribir y organizar tus composiciones musicales en un solo lugar."`)
    in `muted-foreground` beneath the greeting.
- **Responsive 6-card Bento Grid (mobile-first, zero orphan gaps, DOM order =
  visual order):**
  - **Mobile (`< sm`, 1 column):** Vertical stack (`Hojas de acordes` →
    `Mi cuenta` → `Mis composiciones` → `Repertorios` → `Tablaturas` →
    `Partituras`).
  - **Tablet (`sm`–`md`, 2 columns):**
    - Row 1: `Hojas de acordes` (2 cols)
    - Row 2: `Mi cuenta` (2 cols)
    - Row 3: `Mis composiciones` (1 col) + `Repertorios` (1 col)
    - Row 4: `Tablaturas` (1 col) + `Partituras` (1 col)
  - **Desktop (`lg+`, 6-column Bento Grid):**
    - Row 1: `Hojas de acordes` (4 cols, Hero) + `Mi cuenta` (2 cols)
    - Row 2: `Mis composiciones` (3 cols) + `Repertorios` (3 cols)
    - Row 3: `Tablaturas` (3 cols) + `Partituras` (3 cols)
- **Visual hierarchy across cards:**
  - **Hojas de acordes (Hero):** Filled brand violet gradient surface with
    constant white text in both light and dark themes (visually anchored to
    `LoginPage`), prominent musical icon, high-contrast `"Próximo lanzamiento"`
    badge, module title, short description, and decorative monospace chord motif
    `"Am · G · C · F"` (`aria-hidden="true"`).
  - **Upcoming modules (`Mis composiciones`, `Repertorios`, `Tablaturas`,
    `Partituras`):** Clean theme-adapted card surfaces with subtle border,
    representative `lucide-react` icon, neutral `"Próximamente"` badge, module
    title, short description, and subtle hover/press feedback honoring
    `prefers-reduced-motion`.
  - **Mi cuenta:** Non-clickable container card (`<h3>Mi cuenta</h3>`); displays
    circular avatar (or initials/icon fallback), full name (or fallback),
    truncatable email, `"Cuenta de Google"` indicator, and explicit
    `"Cerrar sesión"` button with `LogOut` icon (switching to spinner +
    `"Cerrando sesión…"` while signing out).
- **Click feedback (Sonner):** Informational Spanish toasts with per-module
  stable `id`, theme-synced, manual `closeButton`, positioned `bottom-right` on
  desktop and `top-center` on mobile.
- **Design skills to apply:** `apple-design`, `frontend-design`, `shadcn`,
  `tailwind-design-system`, `ask-sonner`, `react-a11y`, `break-ui`,
  `mobile-native`.

## 6. Architecture & Shared Promotion Gate
To keep `features/home` isolated from `features/auth` (Constitution §3,
`react-architecture`, `react-shared`, and Spec 001 plan decision D13), a minimal
session profile contract and signing-out signal are promoted to `shared`:

- **Items to promote:**
  1. `SessionProfile` interface in `shared/interfaces/session.interface.ts`.
  2. Atomic session state fields and actions on `shared/stores/session.store.ts`
     (`profile`, `signingOut`, `setSession`, `setSigningOut`).
- **Current & new consumers (2 features):**
  1. `features/auth` (`initAuthSession.ts`): calls `setSession(true, profile)`
     atomically when Firebase `onAuthStateChanged` resolves a user, calls
     `setSession(false, null)` on sign-out or session expiry, manages
     `setSigningOut`, dismisses active toasts on sign-out, and emits the Spanish
     error toast if `signOutUser()` fails.
  2. `features/home` (`HomePage` and Home components): reads `profile`,
     `signingOut`, and invokes `requestLogout()` without importing
     `features/auth`.
- **Why it is domain-agnostic:** Contains only generic display identity fields
  (`displayName`, `email`, `photoURL`) and generic session lifecycle flags—no
  `uid`, no Firebase SDK types, and no dependency on `AuthUser` or
  `features/auth`.
- **Proposed public API:**
  ```ts
  // shared/interfaces/session.interface.ts
  export interface SessionProfile {
    displayName: string | null
    email: string | null
    photoURL: string | null
  }

  // Additions to SessionState in shared/stores/session.store.ts
  interface SessionState {
    isAuthenticated: boolean
    loading: boolean
    profile: SessionProfile | null
    signingOut: boolean
    logoutRequestId: number
    setSession: (isAuthenticated: boolean, profile: SessionProfile | null) => void
    setLoading: (loading: boolean) => void
    setSigningOut: (signingOut: boolean) => void
    requestLogout: () => void
  }
  ```
- **Boundary verification:** `shared` imports zero feature or domain modules;
  feature graph remains `app/routes → features (auth, home) → shared` with no
  cross-feature imports.

## 7. Acceptance Criteria
- AC-1: Visiting `/` while authenticated renders the welcome header inside
  `RootLayout` (`max-w-5xl`) with the current local date in Spanish short format
  without a comma (e.g., `"Sábado 28 de noviembre"`).
- AC-2: The greeting adapts to local browser time (`Buenos días` /
  `Buenas tardes` / `Buenas noches`), appends the user's first name when
  `displayName` is present, and omits name and comma cleanly when `displayName`
  is absent.
- AC-3: The official concise Spanish description (`FR-4`) renders directly below
  the greeting.
- AC-4: The Bento Grid renders all 6 cards (`Hojas de acordes`, `Mi cuenta`,
  `Mis composiciones`, `Repertorios`, `Tablaturas`, `Partituras`) with
  **Hojas de acordes** visually highlighted as a filled violet gradient Hero
  card (`"Próximo lanzamiento"`, monospace `"Am · G · C · F"` decorative motif)
  and the other 4 module cards badged `"Próximamente"`. *(Amended: **Hojas de acordes** badge updated to `"Disponible"` by Spec `003-chord-sheets-mvp` `AC-1`.)*
- AC-5: Clicking or keyboard-activating any of the 5 module cards keeps the user
  on `/` (no navigation), keeps focus on the activated button, and displays the
  exact grammatically correct Spanish Sonner toast (`FR-7`) with a unique stable
  `id` per module (repeated clicks on the same module update rather than stack). *(Amended: **Hojas de acordes** now navigates to `/chord-sheets` per Spec `003-chord-sheets-mvp` `AC-1`; the other 4 upcoming cards retain this toast behavior.)*
- AC-6: **Mi cuenta** displays the resolved name (full `displayName`, email
  local-part fallback, or `"Músico"`), `email`, `"Cuenta de Google"` indicator,
  and avatar (falling back to up to 2 uppercase initials or generic user icon
  when `photoURL` is missing/blank/errored).
- AC-7: Clicking `"Cerrar sesión"` disables the logout button (`"Cerrando sesión…"`)
  and module cards while signing out, dismisses active toasts, clears React
  Query cache and `SessionProfile`, and redirects to `/login`. If `signOut`
  fails, controls re-enable and `"No se pudo cerrar sesión. Intenta de nuevo."`
  appears as an error toast.
- AC-8: Toggling `light` / `dark` / `system` theme updates the Home Bento Grid
  and global `<Toaster />` consistently with AA contrast, and `<Toaster />`
  exposes a manual `closeButton` positioned `bottom-right` on desktop and
  `top-center` on mobile.
- AC-9: Automated accessibility checks (`jest-axe`) pass with zero violations,
  HTML5 markup is valid (no headings inside `<button>`), keyboard focus meets
  WCAG 2.2 (`2.4.11`, `2.5.8`), layout reflows cleanly at `320px`, zero new
  `useEffect` hooks are introduced, and bundle budgets pass.

## 8. Test Plan
- **Unit (Vitest + RTL + `jest-axe`):**
  - Pure date utility: verifies Spanish short format without comma and
    capitalized weekday across dates/months.
  - Pure greeting utility: verifies exact boundary times (`00:00`, `04:59`,
    `05:00`, `11:59`, `12:00`, `18:59`, `19:00`, `23:59`), multi-word names,
    leading/trailing spaces, whitespace-only, and `null` `displayName`.
  - Pure account display name & initials utilities: verifies 1-word, 2-word,
    3+-word names, accents/Unicode, non-alphabetic names, email local-part
    fallback, and `"Músico"` fallback.
  - `HomePage` unit tests (replacing Spec 001 placeholder assertions in
    `tests/features/home/HomePage.test.tsx`): verifies header, all 6 Bento Grid
    cards, badges, `"Am · G · C · F"` (`aria-hidden`), per-module Sonner
    `toast.info` calls with stable IDs and no navigation, focus preservation on
    keyboard activation, disabled state while `signingOut === true`, and
    `jest-axe` zero violations.
  - **Mi cuenta** tests: profile rendering, `photoURL` `null`/empty/errored
    fallback, account switch resetting avatar error state, long name/email
    truncation, and `"Cerrar sesión"` triggering `requestLogout()`.
  - `session.store` & `initAuthSession` tests: atomic `setSession`,
    `signingOut` lifecycle, `toast.dismiss()` on sign-out, `toast.error` on
    `signOut` failure, and profile cleanup on external auth expiry.
- **E2E (Playwright, Firebase Auth Emulator):**
  - Update existing `tests/e2e/login.spec.ts` assertions that previously checked
    for `"Hola mundo"` so Spec 001 E2E flows remain green against the new Home.
  - Add Home E2E flows covering Auth Emulator accounts both **with**
    `displayName`/`photoURL` and **without** `displayName`/`photoURL` (fallback
    path): verify date, adaptive greeting, description, 6 Bento cards,
    per-module toasts without navigation, theme toggle parity on page + toasts,
    and immediate sign-out redirecting to `/login` with active toasts dismissed.
- **Quality & Governance Gates:**
  - Coverage ≥ 90% (Constitution §4).
  - `pnpm typecheck`, `pnpm lint`, `pnpm build` (bundle budget check per
    Constitution §6), and verification of zero new `useEffect` calls
    (Constitution §3).

## 9. Out of Scope
- Routes, editors, or detail screens for any Bento Grid module (Chord Sheets,
  Compositions, Setlists, Tabs, Sheet Music).
- Firestore reads/writes or real composition counts/recent activity feeds.
- Profile editing, avatar upload, or logout confirmation dialog.
- Live interval/clock polling to update the greeting or date while the page sits
  idle (avoids `useEffect` timers; computed at render time).

## 10. Implementation Notes
- Route `/` continues to live in `features/home`; `features/home` must not
  import `features/auth`.
- Mount a single `<Toaster />` in `App.tsx` and derive both its resolved theme
  (`light`/`dark`) and responsive position (`bottom-right` vs `top-center`)
  without `useEffect` (e.g., via `theme.store` reactive `resolvedTheme` updated
  by `initTheme()` and `useSyncExternalStore` over `window.matchMedia`).
- Reset avatar load-error state on account/photo change without `useEffect` by
  keying the avatar image subcomponent on `photoURL` (or tracking `failedUrl`
  instead of a boolean `hasError`).
- Prefer `shadcn/ui` primitives (`Card`, `Button`, `Badge`, `Spinner`) under
  `shared/components/shadcn/ui/` before writing custom primitives.
- Keep pure formatting helpers (date, greeting, account fallback, initials)
  inside `features/home/utils/` for deterministic unit testing with injected
  `Date`. *(Amended by Spec `004-portal-sidebar`: `AccountAvatar` and account
  formatting helpers were promoted to `shared/` via the Promotion Gate so both
  `app` (`PortalSidebar`) and `features/home` reuse them without duplication.)*

## 11. Edge Cases
- EC-1: `displayName` is `null`, empty, or whitespace-only → greeting omits name
  and comma cleanly (`"Buenas tardes"`); **Mi cuenta** falls back to email
  local-part (before `@`) or `"Músico"` if email is also absent; avatar renders
  generic user icon.
- EC-2: `photoURL` is `null`, empty `""`, whitespace `"   "`, or fails to load
  (broken URL, offline, or Google 429) → never renders `<img src="">`; falls
  back gracefully to up to 2 uppercase initials (or generic user icon if
  `displayName` has no alphabetic characters) with no broken-image artifact.
- EC-3: Account switch in the same browser tab (Account A → logout → Account B)
  → `SessionProfile` and avatar error state reset completely so Account B never
  inherits stale profile data or a previous avatar failure state.
- EC-4: Very long or unbreakable `displayName` / `email` in **Mi cuenta**, or a
  very long single-word first name in the `<h1>` greeting at `320px` viewport →
  wraps/truncates cleanly with zero horizontal overflow; card header title +
  `"Próximo lanzamiento"` badge reflows cleanly at `320px` and 200%–400% zoom.
- EC-5: Rapid repeated clicks on the **same** module card → stable per-module
  toast `id` updates/replaces that module's toast without stacking duplicates;
  clicking **different** module cards shows each module's distinct toast.
- EC-6: Exact time-of-day boundary hours (`00:00`, `04:59`, `05:00`, `11:59`,
  `12:00`, `18:59`, `19:00`, `23:59`) → map deterministically to the expected
  Spanish greeting with no off-by-one bug across midnight.
- EC-7: `displayName` with leading/trailing/multiple spaces (e.g.,
  `"  Emmanuel   Toledo  "`), accented Unicode characters, or non-alphabetic
  symbols/emojis → greeting extracts the trimmed first token; **Mi cuenta**
  displays the trimmed name; initials use up to 2 uppercase letters (first &
  last words) or generic user icon when no letters exist.
- EC-8: `email` is `null` or empty → email row is omitted cleanly without
  leaving an empty gap; if `displayName` is also absent, **Mi cuenta** displays
  `"Músico"`.
- EC-9: Rapid double-click on `"Cerrar sesión"` → button and module cards
  disable immediately while `signingOut === true`, preventing duplicate
  `signOut` calls.
- EC-10: Firebase `signOut` rejects (network/SDK error) → `signingOut` resets to
  `false`, controls re-enable, user remains on `/`, and Spanish error toast
  `"No se pudo cerrar sesión. Intenta de nuevo."` is displayed.
- EC-11: User clicks a module card (toast visible) and immediately clicks
  `"Cerrar sesión"` → `toast.dismiss()` clears active toasts so no Home toast
  leaks onto `/login`.
- EC-12: Session expires or is revoked externally while on `/`
  (`onAuthStateChanged` emits `null`) → `SessionProfile` and React Query cache
  are cleared atomically, active toasts are dismissed, and `/login` renders
  declaratively.
- EC-13: User activates a module card via keyboard (`Enter` / `Space`) → focus
  stays on the activated button when the Sonner toast appears.
- EC-14: User switches theme (`light` / `dark` / `system`) while on `/` → Bento
  Grid surfaces, Hero violet gradient contrast, badges, and Sonner toasts update
  immediately with AA contrast.
