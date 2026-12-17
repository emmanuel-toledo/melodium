# Module — `shared` (Cross-Module Infrastructure & Music Primitives)

## 1. Overview & Purpose

The `shared` module (`app/src/shared/`) provides strictly **domain-agnostic** reusable infrastructure, UI primitives, global client stores, design tokens, multi-instrument music theory/diagram engines, and Web Audio synthesis consumed across `app` and multiple domain features.

## 2. Boundaries & Promotion Gate (`react-shared`)

- **Layer:** `shared` (bottom of `app → features → shared`, per `docs/constitution.md` §3 and `react-architecture`).
- **Strict Rules:**
  - **Zero imports** from `app/src/app/`, `app/src/routes/`, or any `app/src/features/<feature>/`.
  - **Zero domain-specific CRUD types** (e.g., no `ChordSheet`, no `AuthUser`, no Firestore collection schemas).
  - **Promotion Gate:** New code enters `shared/` only when (1) consumed by `≥ 2` features or by `app` + a feature, (2) genuinely domain-agnostic, and (3) explicitly approved in a spec.
  - Pure constants/tables live in `shared/constants/`; pure helper functions live in `shared/utils/`; hooks in `shared/hooks/`; global stores in `shared/stores/`; `shadcn/ui` primitives strictly in `shared/components/shadcn/ui/`.

## 3. Core Shared Contracts

### 3.1 Environment Configuration (`shared/config/env.ts`)
- **Sole reader of `import.meta.env`** across the entire codebase (`react-architecture`).
- Validates and exports `VITE_FIREBASE_*`, `VITE_USE_FIREBASE_EMULATOR`, and optional emulator overrides (`VITE_FIREBASE_EMULATOR_URL` default `'http://localhost:9099'`, `VITE_FIREBASE_FIRESTORE_EMULATOR_HOST` default `'127.0.0.1'`, `VITE_FIREBASE_FIRESTORE_EMULATOR_PORT` default `8080`).

### 3.2 Firebase Client & Normalized Errors (`shared/apis/firebase/`, `shared/interfaces/apiError.interface.ts`)
- `client.ts`: Singleton Firebase `app` and `auth` initialization + Auth emulator wiring gated strictly by `env.useFirebaseEmulator`.
- `firestore.ts`: Isolated Firestore `db` singleton + `connectFirestoreEmulator` wiring gated by `env.useFirebaseEmulator` so `firebase/firestore` code-splits cleanly out of the initial `/login` JS chunk.
- `apiError.interface.ts`: Normalized `ApiError` (`status`, `message`, `code?`, `details?`) + `isApiError` type guard.
- `firestoreErrors.ts`: `mapFirestoreError` normalizing raw Firebase SDK errors into HTTP-like status codes (`401`, `403`, `404`, `400`, `429`, `503`, `0`) with Spanish fallback messages so UI never consumes raw SDK exceptions.

### 3.3 Session Identity & Route Guards (`shared/interfaces/session.interface.ts`, `shared/stores/session.store.ts`, `shared/components/routes/RequireAuth.tsx`)
- **`SessionProfile`** (written atomically by `features/auth`, read by `app`, `features/home`, `features/chord-sheets`, `features/settings`):
  ```ts
  export interface SessionProfile {
    id: string
    displayName: string | null
    email: string | null
    photoURL: string | null
  }
  ```
- **`useSessionStore`**: Atomic `setSession(isAuthenticated, profile)`, `loading`, `signingOut`, `setSigningOut`, `logoutRequestId`, and `requestLogout()` — decoupling sign-out triggers across features from `features/auth`.
- **`RequireAuth`**: Declarative protected-route wrapper redirecting unauthenticated visitors to `/login` with zero `useEffect` and zero sidebar flash while `loading === true`.

### 3.4 Shared UI & Utilities
- **Account display (`shared/components/ui/AccountAvatar.tsx`, `shared/utils/accountFormat.ts`):** Consumed by `PortalSidebar`, `HomeAccountCard`, and `AccountResetSection`. Provides `resolveAccountName` (`displayName` → email local-part → `"Músico"`), `getAccountInitials` (up to 2 uppercase Unicode letters), `normalizePhotoUrl`, and `AccountAvatar` (`size="sm" | "md"`, `referrerPolicy="no-referrer"`, zero-`useEffect` `failedUrl` error reset).
- **Responsive media queries (`shared/hooks/useMediaQuery.ts`):** Thin `useSyncExternalStore` wrapper over `window.matchMedia(query)` (zero `useEffect`) consumed by `AppToaster`, `RootLayout`, `ChordSheetsTable`, `ChordSheetForm`, `ChordSheetDetailPage`, and `ChordSheetPlaybackPage`.
- **Class-name helper (`shared/utils/cn.ts`):** Tailwind CSS class-merging utility (`clsx` + `tailwind-merge`) consumed across `app`, features, and `shadcn/ui`.
- **Portal sidebar device-local store (`shared/stores/sidebar.store.ts`):** Persisted `useSidebarStore` (`localStorage['melodium:sidebar-ui']`) storing desktop expanded/collapsed state (`desktopExpanded`, default `true`) with corrupt-storage fallback (consumed by `RootLayout`).
- **Error boundary (`shared/components/feedback/RouteErrorBoundary.tsx`):** Reusable React Router `errorElement` reading errors via `useRouteError()`, never exposing raw English/internal `error.message` strings (`Constitution §8`), detecting lazy chunk load failures (`ChunkLoadError` / dynamic import failures) to offer `"Recargar página"`, and linking `"Volver al inicio"` to `/` when authenticated and `/login` when unauthenticated.
- **Auth-aware `404` fallback (`shared/pages/NotFound.tsx`):** Catch-all `*` route page linking `"Volver al inicio"` to `/` when authenticated and `/login` when unauthenticated (consumed by `app/src/routes/app.router.tsx`).
- **`shadcn/ui` primitives (`shared/components/shadcn/ui/`):** `alert-dialog`, `alert`, `badge`, `button`, `card`, `dialog`, `input`, `label`, `popover`, `radio-group`, `select`, `separator`, `sheet`, `skeleton`, `slider`, `spinner`, `switch`, `table`, `textarea`, `tooltip` (all Radix-backed; excluded from Vitest coverage metrics as generated third-party primitives).

## 4. Features Index

| Feature | Summary | Status |
| :--- | :--- | :--- |
| [`design-system-theming`](./features/design-system-theming/spec.md) | Dual theme, 5 curated OKLCH accent palettes, anti-FOUC `index.html`, `usePreferencesStore`, `ThemeToggle`, `AppToaster`, and mobile/a11y CSS baselines. | Implemented |
| [`chord-engine`](./features/chord-engine/spec.md) | Scalable `INSTRUMENT_REGISTRY`, 24-key & 11-quality chord theory, 132-chord Guitar & Piano catalogs + two-hand Piano slash chords, and inline SVG chord diagram primitives. | Implemented |
| [`chord-audio`](./features/chord-audio/spec.md) | Zero-dependency Web Audio API chord & arpeggio synthesizer (`chordAudio.ts`, `useChordAudio.ts`) consumed by `chord-library` and `chord-sheets`. | Implemented |
