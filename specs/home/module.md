# Module — `home` (Authenticated Home Hub)

## 1. Overview & Purpose

The `home` module (`app/src/features/home/`) renders Melodium's authenticated landing screen at `/`. It welcomes musicians with an editorial header (local Spanish date, time-adaptive personalized greeting, and Melodium tagline), presents an interactive 7-card Bento Grid highlighting live modules (**Hojas de acordes**, **Biblioteca de acordes**) alongside upcoming musical modules, and includes an inline **Mi cuenta** summary card with immediate sign-out.

## 2. Boundaries & Dependencies

- **Layer:** `features` (`app → features → shared`).
- **Public API (`app/src/features/home/index.ts`):**
  - `homeRoutes` — consumed by `app/src/routes/protected.router.tsx`.
  - All internal components, types, interfaces, and pure utilities remain private.
- **Allowed imports:** `@/shared/*` (`session.store`, `session.interface`, `AccountAvatar`, `accountFormat`, `RouteErrorBoundary`, `cn`, `shadcn/ui`) and external libraries (`react-router-dom`, `lucide-react`, `sonner`).
- **Forbidden:** Zero imports from `@/features/auth`, `@/features/chord-sheets`, `@/features/chord-library`, or `@/features/settings`. Navigation to active modules uses pure declarative `<Link to="...">` paths; sign-out uses `useSessionStore.requestLogout()`.

## 3. Routes & Shell Contract

- **`/`** (protected under `RequireAuth`, lazy-loaded via `home.routes.tsx`):
  - Renders inside `RootLayout`'s standard authenticated portal shell (`PortalSidebar` + compact `h-14` top bar + global `<footer>`) with content aligned to `max-w-5xl`.

## 4. Module Card Contract (`home.interface.ts`)

- Discriminated union modeling navigable vs upcoming Bento Grid entries:
  - **`HomeNavModuleItem`** (`to: string`, `variant: 'hero' | 'active'`, badge `"Disponible"`): renders as semantic `<Link to={item.to}>` containing phrasing `<span>` children only, safely disabled while `signingOut === true`.
  - **`HomeUpcomingModuleItem`** (`toastId: string`, `toastMessage: string`, `variant: 'upcoming'`, badge `"Próximamente"`): renders as native `<button type="button">` firing a deduplicated Spanish `toast.info` without navigating.
- Hero card surface uses `var(--brand-gradient)` so it harmonizes automatically with all 5 curated OKLCH accent palettes while maintaining `≥ 7.8:1` white text contrast.

## 5. Features Index

| Feature | Summary | Status |
| :--- | :--- | :--- |
| [`dashboard`](./features/dashboard/spec.md) | Welcome header (Spanish date & time-adaptive greeting), 7-card responsive Bento Grid (active & upcoming modules), and inline `Mi cuenta` card with immediate sign-out. | Implemented |
