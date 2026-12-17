# Spec — Home Dashboard & Bento Hub

**Module:** [`home`](../../module.md)
**Feature:** `dashboard`
**Status:** Implemented
**Legacy Origin:** `002-home-mvp` (consolidated with amendments from `003`, `004`, `007`, `009`)

---

## 1. Overview & Goal

Provide Melodium's authenticated `/` Home hub: an editorial welcome header (local Spanish short date, time-of-day personalized greeting, and official concise description) followed by a responsive 7-card Bento Grid combining Melodium's live musical modules (**Hojas de acordes** as the featured Hero card and **Biblioteca de acordes** as a full-width active card), an inline **Mi cuenta** card with Google profile details and immediate sign-out, and 4 upcoming modules (**Mis composiciones**, **Repertorios**, **Tablaturas**, **Partituras**) arranged in a balanced 2×2 grid with non-intrusive Spanish toast feedback.

## 2. User Stories

- As an authenticated musician, I see today's Spanish date, a time-adaptive greeting with my first name, and Melodium's concise overview so the workspace feels personal from the first screen.
- As an authenticated musician, I can jump directly into **Hojas de acordes** (`/chord-sheets`) or **Biblioteca de acordes** (`/chord-library`) from the Bento Grid.
- As a user activating an upcoming module card, I receive clear Spanish toast feedback without broken routes or duplicate toast stacks.
- As an authenticated user, I see my Google account summary (avatar/fallback, display name, email) and can sign out immediately from **Mi cuenta**.

## 3. Functional Requirements

- **FR-1 (Protected route & portal layout):**
  - Renders `/` inside `RequireAuth` and `RootLayout`'s authenticated portal shell (`PortalSidebar`, compact `h-14` top bar, global `<footer>`) with content centered in `max-w-5xl`.
- **FR-2 (Spanish short local date):**
  - Displays current local browser date formatted via `Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' })`, stripping any runtime-inserted comma and capitalizing the first letter (e.g., `"Sábado 28 de noviembre"`).
- **FR-3 (Time-adaptive personalized Spanish greeting):**
  - Maps browser local hour deterministically:
    - `05:00 – 11:59` → `"Buenos días"`
    - `12:00 – 18:59` → `"Buenas tardes"`
    - `19:00 – 04:59` → `"Buenas noches"`
  - Appends `, <firstToken>` using the first whitespace-delimited token containing at least one Unicode letter (`/\p{L}/u`, normalized NFC and stripped of leading/trailing punctuation, e.g. `"🎸 Ana"` → `"Ana"`, `"(Ana),"` → `"Ana"`, `"Emmanuel Toledo"` → `"Emmanuel"`); omits name and comma cleanly when `displayName` is `null`, empty, whitespace-only, or contains no alphabetic letters (e.g. `"🎸 123"`).
  - Captures local `now` once on `HomePage` mount (`useState(() => new Date())`, zero `useEffect` clock timers).
- **FR-4 (Official concise Melodium description):**
  - Displays `"Tu espacio para centralizar, escribir y organizar tus composiciones musicales en un solo lugar."` beneath the greeting.
- **FR-5 (Responsive 7-card Bento Grid):**
  - Desktop (`lg+`, 6-column grid), Tablet (`sm–md`, 2-column grid), Mobile (`< sm`, 1-column stack), keeping DOM order equal to visual order with zero orphan gaps:
    1. **Hojas de acordes** *(Row 1 left, `lg:col-span-4`, `variant: 'hero'`)* — `<Link to="/chord-sheets">`, tokenized `var(--brand-gradient)` surface with constant white text (`≥ 7.8:1`), `"Disponible"` badge, `"Escribe y organiza tus canciones con acordes, letras y estructura."`, decorative monospace `"Am · G · C · F"` (`aria-hidden="true"`), and `ArrowRight` affordance.
    2. **Mi cuenta** *(Row 1 right, `lg:col-span-2`, functional card)* — Non-clickable `<Card>` (`<h3>Mi cuenta</h3>`) displaying shared `AccountAvatar` (`size="md"`), resolved name (`displayName` → email local-part → `"Músico"`), optional truncatable email, `"Cuenta de Google"` badge, and `"Cerrar sesión"` button.
    3. **Biblioteca de acordes** *(Row 2 full-width, `sm:col-span-2 lg:col-span-6`, `variant: 'active'`)* — `<Link to="/chord-library">`, distinct non-hero active styling with primary-tinted `"Disponible"` badge, `BookAudio` icon, `"Explora, filtra y escucha acordes con sus digitaciones e inversiones por instrumento."`, informative `"Guitarra · Piano"` preview chip (exposed to screen readers), and `ArrowRight` affordance.
    4. **Mis composiciones** *(Row 3 left, `lg:col-span-3`, `variant: 'upcoming'`)* — `"Consulta, busca y retoma todas tus composiciones guardadas."`, badge `"Próximamente"`.
    5. **Repertorios** *(Row 3 right, `lg:col-span-3`, `variant: 'upcoming'`)* — `"Agrupa tus canciones en listas para ensayos, clases o en vivo."`, badge `"Próximamente"`.
    6. **Tablaturas** *(Row 4 left, `lg:col-span-3`, `variant: 'upcoming'`)* — `"Crea y consulta tablaturas para guitarra y bajo por cuerdas y trastes."`, badge `"Próximamente"`.
    7. **Partituras** *(Row 4 right, `lg:col-span-3`, `variant: 'upcoming'`)* — `"Redacta y conserva tus obras en notación musical estándar."`, badge `"Próximamente"`.
- **FR-6 (Upcoming module toast interaction):**
  - Clicking or keyboard-activating any of the 4 upcoming module cards keeps the user on `/` and displays a non-stacking Spanish `toast.info` with a unique stable `id`:
    - `home-module-compositions`: `"Mis composiciones estarán disponibles próximamente."`
    - `upcoming-module-setlists`: `"Repertorios estarán disponibles próximamente."` (shared with `PortalSidebar` so clicking both never stacks duplicate toasts)
    - `home-module-tabs`: `"Tablaturas estarán disponibles próximamente."`
    - `home-module-sheet-music`: `"Partituras estarán disponibles próximamente."`
- **FR-7 (Immediate sign-out & `signingOut` disabled guards):**
  - Clicking `"Cerrar sesión"` in **Mi cuenta** invokes `useSessionStore.requestLogout()` directly (no confirmation dialog).
  - While `signingOut === true`: disables `"Cerrar sesión"` (displaying `<Spinner />` + `"Cerrando sesión…"`), disables all 4 upcoming `<button>` cards, and safely disables the 2 navigable `<Link>` cards (`aria-disabled="true"`, `tabIndex={-1}`, click prevented, reduced opacity).
- **FR-8 (Dual theme & accent harmonization):**
  - Supports `light` / `dark` / `system` themes and all 5 curated OKLCH accent palettes (`var(--brand-gradient)` on Hero card; primary tints on `Biblioteca de acordes` active card).

## 4. Non-Functional Requirements

- **Performance (`Constitution §6`):** `LCP < 2.5s`, `INP < 200ms`, `CLS < 0.1`; lazy route chunk keeping initial entry bundle `< 200 kB` gzipped; explicit fixed dimensions + `referrerPolicy="no-referrer"` on avatars; zero `useEffect` clock timers (date/greeting frozen cleanly at `HomePage` mount via `useState(() => new Date())`).
- **Accessibility (WCAG 2.2 AA):** Single `<h1>` greeting, `<h2 id="home-bento-heading" className="sr-only">Módulos y cuenta</h2>`, `<h3>Mi cuenta</h3>`; `<Link>` and `<button>` cards contain strictly phrasing `<span>` children (never nested headings); `scroll-mt-20` focus-not-obscured (`2.4.11`); target size `≥ 24×24px` (`2.5.8`); `320px` and `200%–400%` zoom reflow (`1.4.10`); `prefers-reduced-motion`; decorative motifs `aria-hidden="true"`; zero `jest-axe` violations.
- **Engineering & Language:** Zero `useEffect`; zero cross-feature imports; all UI copy in Spanish; coverage `≥ 90%`.

## 5. UI/UX & Canonical Spanish Copy

- **Section heading (`sr-only`):** `"Módulos y cuenta"`
- **Description:** `"Tu espacio para centralizar, escribir y organizar tus composiciones musicales en un solo lugar."`
- **Active badges:** `"Disponible"` (Hero & Biblioteca de acordes)
- **Upcoming badges:** `"Próximamente"`
- **Account card:** `"Mi cuenta"`, `"Cuenta de Google"`, `"Músico"` (fallback), `"Cerrar sesión"`, `"Cerrando sesión…"`

## 6. Acceptance Criteria

- **AC-1:** Authenticated `/` renders the Spanish comma-free local date, exact time-adaptive greeting (with/without first name), and official description inside `max-w-5xl`.
- **AC-2:** All 7 Bento Grid cards render in balanced visual = DOM order across mobile, tablet, and desktop: **Hojas de acordes** (Hero `<Link to="/chord-sheets">`), **Mi cuenta**, **Biblioteca de acordes** (full-width active `<Link to="/chord-library">`), and 4 `"Próximamente"` cards in a 2×2 grid.
- **AC-3:** Clicking or keyboard-activating **Hojas de acordes** or **Biblioteca de acordes** navigates to `/chord-sheets` or `/chord-library`; activating any of the 4 upcoming cards stays on `/`, keeps focus on the button, and shows its non-stacking Spanish toast.
- **AC-4:** **Mi cuenta** resolves display name (`displayName` → email local-part → `"Músico"`), avatar (`http(s)://` `photoURL` → 2-letter Unicode initials derived from `displayName` → `User` icon when `displayName` has no alphabetic letters), email, and `"Cuenta de Google"`.
- **AC-5:** Clicking `"Cerrar sesión"` disables all Home controls while `signingOut === true`, dismisses toasts, clears cache/session, and redirects to `/login`.
- **AC-6:** Switching theme or accent color updates surfaces, `var(--brand-gradient)` Hero contrast, active card tints, and toasts cleanly; zero `jest-axe` violations and zero horizontal overflow at `320px`.

## 7. Edge Cases

- **EC-1:** `displayName` is `null`, empty, or whitespace-only → greeting omits name & comma cleanly (`"Buenas tardes"`); **Mi cuenta** falls back to email local-part or `"Músico"`.
- **EC-2:** `photoURL` is `null`, blank, or fails to load → falls back to NFC-normalized initials or `User` icon with zero broken image; switching accounts or changing `photoURL` resets avatar error state cleanly at render time (`prevUrl` tracking, zero `useEffect`) so a previously failed URL can recover cleanly.
- **EC-3:** Exact time boundaries (`00:00`, `04:59`, `05:00`, `11:59`, `12:00`, `18:59`, `19:00`, `23:59`) map deterministically with zero midnight off-by-one bugs.
- **EC-4:** Long single-word names or unbreakable emails at `320px` wrap/truncate cleanly with zero horizontal overflow.
- **EC-5:** Rapid clicks on the same upcoming card update its single toast ID in place; clicking different cards displays distinct toasts.
- **EC-6:** Activating a module card right before clicking `"Cerrar sesión"` dismisses the toast before landing on `/login`.

## 8. Test Plan

- **Unit & integration (Vitest):** `tests/features/home/{HomePage,HomeAccountCard,formatHomeDate,formatGreeting,formatAccount}.test.ts(x)` covering time boundaries (`00:00`–`23:59`), comma-free Spanish date formatting, profile fallback chain (`displayName` → email local-part → `"Músico"`), avatar error reset, live links (`/chord-sheets`, `/chord-library`), upcoming module deduplicated toasts, and `signingOut` disabled states (`≥ 90%` coverage).
- **Accessibility (`jest-axe`):** Zero violations on `HomePage` (single `<h1>`, `sr-only` `<h2>`, `<h3>`, phrasing-only card link/button children, `320px` reflow).
- **E2E (Playwright):** `tests/e2e/home.spec.ts` verifying full & minimal Auth Emulator profiles, Bento Grid links, upcoming toasts, theme/accent harmonization, and sign-out toast dismissal.

## 9. Out of Scope

- Live Firestore composition counts, recent songs feeds, or live `setInterval` greeting clocks.
- Profile editing or logout confirmation modals.
