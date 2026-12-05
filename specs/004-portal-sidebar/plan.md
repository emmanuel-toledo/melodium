# Plan — 004 Portal Sidebar & Shell

## 1. Feature Graph

```text
app/App (QueryClientProvider, TooltipProvider, RouterProvider, AppToaster)
  ├── app/bootstrap → features/auth (initAuthSession) + shared (theme.store, sonner dismiss)
  └── routes (NuqsAdapter → RootLayout → PortalSidebar) → features (auth, home, chord-sheets)
features → shared
all layers → shared
(zero cross-feature imports; zero React effects)
```

Boundary guarantees (Constitution §3, `react-architecture`, `react-shared`):
- `PortalSidebar` and navigation constants live in `src/app/` (composition shell) and consume only `@/shared/*` + external libraries (`lucide-react`, `react-router-dom`, `sonner`).
- `AccountAvatar` and `accountFormat.ts` are promoted to `src/shared/` via the `react-shared` Promotion Gate (shared by `app` and `features/home`, domain-agnostic).
- `useSidebarStore` lives in `src/shared/stores/sidebar.store.ts` as a domain-agnostic global UI store.
- Zero `useEffect` hooks are introduced anywhere.

---

## 2. Modules & File Layout

```text
app/
├── index.html                                           # [MODIFY] viewport-fit=cover + dual theme-color meta tags (FR-10)
└── src/
    ├── index.css                                        # [MODIFY] Refined --sidebar tokens, reduced-transparency rule, mobile-native tap/touch base (FR-10)
    ├── app/
    │   ├── App.tsx                                      # [MODIFY] Wrap with <TooltipProvider delayDuration={200}> (FR-4)
    │   ├── constants/
    │   │   └── navigation.ts                            # [NEW] Typed sidebar nav items, copy, and stable toast IDs (FR-3)
    │   └── layouts/
    │       ├── PortalSidebar.tsx                        # [NEW] Desktop animated mini-rail + mobile Sheet drawer + account footer (FR-2..FR-8)
    │       └── RootLayout.tsx                           # [MODIFY] Dual-mode public vs portal shell, studio auto-collapse & mobile drawer state without useEffect (FR-1..FR-6)
    ├── features/
    │   ├── auth/routes/auth.routes.tsx                  # [MODIFY] Declare handle: { hideSidebar: true } on /login (FR-1)
    │   ├── chord-sheets/pages/ChordSheetsListPage.tsx   # [MODIFY] Remove redundant "Volver al inicio" link (FR-9)
    │   └── home/
    │       ├── components/HomeAccountAvatar.tsx         # [MODIFY] Delegate to promoted shared AccountAvatar (size="md")
    │       └── utils/formatAccount.ts                   # [MODIFY] Re-export promoted shared accountFormat helpers
    └── shared/
        ├── components/
        │   ├── shadcn/ui/
        │   │   ├── separator.tsx                        # [NEW] shadcn radix-maia Separator
        │   │   └── tooltip.tsx                          # [NEW] shadcn radix-maia Tooltip (with motion-reduce)
        │   └── ui/
        │       └── AccountAvatar.tsx                    # [NEW] Promoted avatar supporting size="sm" | "md" (FR-7)
        ├── pages/NotFound.tsx                           # [MODIFY] Link to "/" when authenticated, "/login" otherwise (FR-9)
        ├── stores/sidebar.store.ts                      # [NEW] Persisted desktopExpanded Zustand store (FR-4, EC-1)
        └── utils/accountFormat.ts                       # [NEW] Promoted account name/initials/photoURL helpers (FR-7)
```

---

## 3. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | Single `RootLayout` switching cleanly via `showPortalSidebar = isAuthenticated && !hideSidebar` | Keeps single top-level landmarks (`skip link`, `header`, `main`, `footer`), `<ScrollRestoration />`, and route focus handling in one composition root (`react-a11y`, `react-routing`). Prevents sidebar flash while `loading === true` or on `/login`. | FR-1, AC-1, EC-2 |
| D2 | Desktop mini-rail (`256px` ↔ `w-[5.1rem]`, `~82px`) with fixed `size-14` (`56px`) nav icon rail | Keeps every nav icon horizontally anchored on expand/collapse (zero jitter) while exceeding WCAG 2.2 / Apple `44×44px` touch target size. | FR-2, FR-4 |
| D3 | Studio auto-collapse keyed on `location.key` local state | Derives collapsed state on every fresh navigation into `layoutMode: 'studio'` without `useEffect` and without overwriting the persisted `useSidebarStore.desktopExpanded` value. | FR-5, AC-6 |
| D4 | Mobile drawer open state keyed on `location.key` + `onNavigate` callback + `useMediaQuery` | Auto-closes mobile `<Sheet>` on route navigation (even tapping the active route) and on viewport resize across `1024px` with zero `useEffect`. | FR-6, AC-7, EC-4, EC-5 |
| D5 | Sticky full-height desktop `<aside className="sticky top-0 h-dvh">` on standard routes | Preserves window scrolling so `window.scrollTo`, `DetailChordsMobileBar`, and `UsedChordsPanel` sticky offsets work identically with zero regressions. | FR-1, FR-4 |
| D6 | Promote `AccountAvatar` & `accountFormat` to `src/shared` and keep thin home wrappers | Satisfies `react-shared` 2-consumer Promotion Gate (`app` + `features/home`), eliminates duplication, and keeps existing home tests seamless. | FR-7 |
| D7 | Keep `HomeAccountCard` on `/` during Phase 1 | Preserves the balanced 6-card Bento Grid in `HomePage` until its dedicated redesign phase; scope E2E locators cleanly where `Mi cuenta` and sidebar footer coexist. | Note in Plan |

---

## 4. Verification Strategy
- `cd app && pnpm typecheck`
- `cd app && pnpm lint`
- `cd app && pnpm test:coverage` (100% pass, ≥ 90% coverage on lines/functions/branches/statements)
- `cd app && pnpm build`
- `cd app && pnpm e2e` (Playwright against Firebase Auth & Firestore Emulators)
- Browser visual inspection across `/login`, `/`, `/chord-sheets`, `/chord-sheets/new`, light/dark themes, desktop (`1440px` & `1024px`) and mobile (`375px`).
