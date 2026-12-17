# Plan — Home Dashboard & Bento Hub

**Module:** [`home`](../../module.md)
**Feature:** `dashboard`
**Spec:** [`spec.md`](./spec.md)

---

## 1. Architecture & Boundaries

- Strictly `app → features/home → shared`; zero imports from `features/auth`, `features/chord-sheets`, or `features/chord-library`; zero React effects (`useEffect`).
- Consumes `useSessionStore`, `AccountAvatar`, `accountFormat.ts`, and `shadcn/ui` (`Card`, `Button`, `Badge`, `Spinner`) from `app/src/shared/`.
- Thin home wrappers (`HomeAccountAvatar.tsx`, `formatAccount.ts`) delegate cleanly to promoted shared primitives for backwards compatibility across unit tests.

## 2. File Layout

### Home Feature (`app/src/features/home/`)
- `app/src/features/home/index.ts` — Minimal public barrel exporting `{ homeRoutes }`.
- `app/src/features/home/routes/home.routes.tsx` — Lazy-loaded `/` route with `errorElement: <RouteErrorBoundary />`.
- `app/src/features/home/types/home.type.ts` — `HomeModuleId`, `HomeModuleVariant` (`'hero' | 'active' | 'upcoming'`), `HomeModuleIconKey`.
- `app/src/features/home/interfaces/home.interface.ts` — Strictly narrowed discriminated union `HomeNavModuleItem` (`variant: 'hero' | 'active'`) | `HomeUpcomingModuleItem` (`variant: 'upcoming'`).
- `app/src/features/home/utils/homeModules.ts` — `HOME_HERO_MODULE`, `HOME_CHORD_LIBRARY_MODULE`, `HOME_UPCOMING_MODULES`, and `HOME_COPY`.
- `app/src/features/home/utils/formatHomeDate.ts` — Pure comma-free capitalized Spanish short date formatter.
- `app/src/features/home/utils/formatGreeting.ts` — Pure local-hour greeting + NFC-normalized first alphabetic token extractor (skipping emoji/numeric prefixes and stripping outer punctuation).
- `app/src/features/home/utils/formatAccount.ts` — Delegates to promoted `@/shared/utils/accountFormat`.
- `app/src/features/home/components/HomeWelcomeHeader.tsx` — Eyebrow date, `<h1>` greeting, official tagline.
- `app/src/features/home/components/HomeModuleCard.tsx` — Semantic `<Link>` (`hero` with `var(--brand-gradient)` / `active` with primary tint) vs `<button>` (`upcoming`) containing phrasing `<span>` children only, `motion-reduce:translate-none motion-reduce:transform-none` hover suppression, and `signingOut` disabled guards.
- `app/src/features/home/components/HomeAccountAvatar.tsx` — Delegates to promoted `@/shared/components/ui/AccountAvatar` (`size="md"`).
- `app/src/features/home/components/HomeAccountCard.tsx` — `<h3>Mi cuenta</h3>`, avatar, resolved name, optional email, `"Cuenta de Google"`, immediate `"Cerrar sesión"` button.
- `app/src/features/home/pages/HomePage.tsx` — Composes `HomeWelcomeHeader` (with mount-frozen `useState(() => new Date())`) + 7-card responsive Bento Grid (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-6`).

### Tests (`app/tests/`)
- `app/tests/features/home/{formatHomeDate,formatGreeting,formatAccount}.test.ts`
- `app/tests/features/home/{HomeAccountCard,HomePage}.test.tsx`
- `app/tests/e2e/home.spec.ts`

## 3. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | Discriminated `HomeModuleItem` union (`HomeNavModuleItem` vs `HomeUpcomingModuleItem`) | Enforces compile-time distinction between `<Link to>` live modules and `<button>` upcoming toast cards while avoiding any cross-feature imports. | FR-5, FR-6 |
| D2 | Valid HTML5 phrasing-only `<span>` children inside `<Link>` / `<button>` cards + `<h2 className="sr-only">` + `<h3>Mi cuenta</h3>` | Eliminates nested-heading HTML5/axe violations while maintaining an unbroken `h1 → h2 → h3` outline. | §4, AC-6 |
| D3 | Full-width `active` placement (`sm:col-span-2 lg:col-span-6`) for **Biblioteca de acordes** below Hero + `Mi cuenta` | Highlights the second live module without competing with the Hero gradient and preserves symmetrical 2×2 alignment for the 4 upcoming cards. | FR-5, AC-2 |
| D4 | Pure injected-`Date` formatting helpers (`formatHomeDate`, `formatGreeting`) fed by mount-frozen `useState(() => new Date())` using native `Intl.DateTimeFormat('es')` | Zero date-library bundle cost, deterministic boundary testing (`00:00..23:59`), React Compiler purity compliance, and zero `useEffect` timers. | FR-2, FR-3, EC-3 |
| D5 | Tokenize Hero card surface with `var(--brand-gradient)` | Harmonizes **Hojas de acordes** across all 5 OKLCH accent palettes while guaranteeing `≥ 7.8:1` white text contrast. | FR-5, FR-8 |

## 4. Verification Strategy

- `cd app && pnpm typecheck && pnpm lint`
- `cd app && pnpm exec vitest run --coverage tests/features/home`
- `cd app && pnpm build`
- `cd app && pnpm e2e tests/e2e/home.spec.ts`
