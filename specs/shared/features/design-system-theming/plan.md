# Plan — Design System, Theming & Preferences Store

**Module:** [`shared`](../../module.md)
**Feature:** `design-system-theming`
**Spec:** [`spec.md`](./spec.md)

---

## 1. Architecture & Boundaries

- Strictly inside `app/index.html`, `app/src/index.css`, and `app/src/shared/` — zero imports from `app` or any domain feature, zero React effects.
- Replaces legacy fragmented stores (`theme.store.ts`, `chordSheetDetail.store.ts`, `chordSheetEditor.store.ts`) with one consolidated domain-agnostic store (`shared/stores/preferences.store.ts`) and constants module (`shared/constants/preferences.ts`).

## 2. File Layout

### HTML & CSS Design System
- `app/index.html` — `viewport-fit=cover`, `<meta name="text-scale" content="scale" />`, single dynamic `<meta name="theme-color" content="#ffffff" />`, and pre-paint anti-FOUC inline script.
- `app/src/index.css` — Tailwind CSS v4 tokens, complete 14-token light & dark OKLCH `[data-accent="..."]` matrix (`violet`, `indigo`, `emerald`, `amber`, `coral`), trailing `@media (prefers-contrast: more)`, `@media (prefers-reduced-transparency: reduce)`, `.studio-scroll`, and mobile-native touch baseline.

### Shared Preferences & Feedback (`app/src/shared/`)
- `app/src/shared/constants/preferences.ts` — Scalar preference types, `READER_FONT_SCALES`, `DEFAULT_PREFERENCES` (11 synced fields), `formatPlaybackSpeed`, and storage keys.
- `app/src/shared/stores/preferences.store.ts` — `usePreferencesStore`, `createMigratingPreferencesStorage()`, `syncPreferencesDom()`, `initPreferencesDom()`, `isDefaultPreferences()`, and `SyncedPreferenceKey`.
- `app/src/shared/components/ui/ThemeToggle.tsx` — Header quick-toggle with unified Spanish labels (`"sistema"`, `"modo día"`, `"modo noche"`) and store announcement.
- `app/src/shared/components/feedback/AppToaster.tsx` — Root Sonner `<Toaster />` synchronized with `resolvedTheme` and `useMediaQuery('(min-width: 640px)')`.
- `app/src/shared/hooks/useMediaQuery.ts` — `useSyncExternalStore` media-query hook.
- `app/src/shared/components/shadcn/ui/` — Full suite of 20 Radix-backed primitives (`alert-dialog`, `alert`, `badge`, `button`, `card`, `dialog`, `input`, `label`, `popover`, `radio-group`, `select`, `separator`, `sheet`, `skeleton`, `slider`, `spinner`, `switch`, `table`, `textarea`, `tooltip`).

### Tests (`app/tests/shared/`)
- `app/tests/shared/preferences.store.test.ts`
- `app/tests/shared/ThemeToggle.test.tsx`
- `app/tests/shared/AppToaster.test.tsx`
- `app/tests/shared/useMediaQuery.test.ts`
- `app/tests/shared/designTokensContrast.test.ts`

## 3. Curated OKLCH Accent Token Matrix (`app/src/index.css`)

Verified sRGB contrast across all 10 theme/accent combinations:
- `--primary-foreground` on `--primary` & `--sidebar-primary-foreground` on `--sidebar-primary`: **≥ 5.55:1** (light) / **≥ 6.26:1** (dark).
- `--primary` text on `--background`, `--card`, & tinted pills (`bg-primary/14`, `dark:bg-primary/22`): **≥ 5.24:1** (light) / **≥ 4.86:1** (dark); light `--destructive` (`oklch(0.52 0.235 27.325)`) on `bg-destructive/10`: **4.81:1**; `Slider` track borders: **3.23:1** (light) / **≥ 4.02:1** (dark).
- `--accent-foreground` on `--accent`: **≥ 11.65:1** (light) / **≥ 14.17:1** (dark).
- White `#fff` on `--brand-gradient` & `--brand-gradient-ink` on `#fff`: **≥ 7.86:1** / **≥ 11.84:1**.

| Accent | Mode | `--primary` / `--ring` / `--sidebar-primary` | `--primary-foreground` | `--accent` / `--accent-foreground` | `--brand-gradient` / `--brand-gradient-ink` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `violet` *(default)* | Light / Dark | `oklch(0.505 0.245 276.9)` / `oklch(0.74 0.175 285)` | `oklch(1 0 0)` / `oklch(0.21 0.06 285)` | `oklch(0.96 0.03 285)` · `oklch(0.32 0.12 285)` / `oklch(0.28 0.06 285)` · `oklch(0.985 0 0)` | `linear-gradient(155deg, oklch(0.46 0.2 292) 0%, oklch(0.34 0.16 302) 100%)` / `oklch(0.35 0.18 294)` |
| `indigo` | Light / Dark | `oklch(0.48 0.21 258)` / `oklch(0.74 0.155 255)` | `oklch(1 0 0)` / `oklch(0.19 0.05 258)` | `oklch(0.955 0.03 258)` · `oklch(0.3 0.11 258)` / `oklch(0.27 0.055 258)` · `oklch(0.985 0 0)` | `linear-gradient(155deg, oklch(0.44 0.19 258) 0%, oklch(0.33 0.15 268) 100%)` / `oklch(0.34 0.16 258)` |
| `emerald` | Light / Dark | `oklch(0.45 0.135 162)` / `oklch(0.75 0.145 162)` | `oklch(1 0 0)` / `oklch(0.18 0.04 162)` | `oklch(0.955 0.03 162)` · `oklch(0.28 0.09 162)` / `oklch(0.26 0.05 162)` · `oklch(0.985 0 0)` | `linear-gradient(155deg, oklch(0.41 0.125 162) 0%, oklch(0.31 0.095 175) 100%)` / `oklch(0.31 0.1 162)` |
| `amber` | Light / Dark | `oklch(0.47 0.15 48)` / `oklch(0.78 0.15 70)` | `oklch(1 0 0)` / `oklch(0.2 0.05 55)` | `oklch(0.96 0.035 65)` · `oklch(0.31 0.1 48)` / `oklch(0.28 0.055 55)` · `oklch(0.985 0 0)` | `linear-gradient(155deg, oklch(0.43 0.14 48) 0%, oklch(0.33 0.11 38) 100%)` / `oklch(0.34 0.12 48)` |
| `coral` | Light / Dark | `oklch(0.49 0.195 16)` / `oklch(0.74 0.165 16)` | `oklch(1 0 0)` / `oklch(0.2 0.05 16)` | `oklch(0.96 0.03 16)` · `oklch(0.32 0.12 16)` / `oklch(0.28 0.055 16)` · `oklch(0.985 0 0)` | `linear-gradient(155deg, oklch(0.44 0.175 16) 0%, oklch(0.33 0.135 8) 100%)` / `oklch(0.35 0.15 16)` |

## 4. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | Single consolidated `usePreferencesStore` + `shared/constants/preferences.ts` | Eliminates duplicated state and scale tables across `ThemeToggle`, `AppToaster`, `settings`, `chord-sheets`, and `chord-library`; passes `react-shared` Promotion Gate cleanly. | FR-3, FR-4 |
| D2 | Custom `try/catch` `StateStorage` adapter (`createMigratingPreferencesStorage()`) | Reliably migrates legacy keys even when `melodium:preferences` is absent, removes migrated keys to prevent resurrection, and guards against `SecurityError`/`QuotaExceededError`. | FR-4, AC-4, EC-1, EC-2 |
| D3 | Separate `systemTheme` vs `resolvedTheme` + dynamic `<meta name="theme-color">` + `window.storage` sync in `initPreferencesDom()` | Keeps OS preference accurate when overridden, matches mobile status bars to forced themes, and syncs offline tabs with zero `useEffect`. | FR-2, FR-4, AC-2, EC-3, EC-4 |
| D4 | Auth-gated `data-accent` (`'violet'` when signed out or on `/login` pre-paint) | Preserves official Melodium violet on `/login` and prevents accent leakage across accounts on shared browsers. | FR-2, AC-3, EC-5 |
| D5 | Place `@media (prefers-contrast: more)` after all `[data-accent]` blocks targeting `:root[data-accent]` & `.dark[data-accent]` | Ensures high-contrast suppression of `--page-ambient-glow` wins CSS specificity for every accent palette. | FR-1, AC-3 |
| D6 | Mount single `<AppToaster />` at root driven by `resolvedTheme` and `useMediaQuery` | Prevents duplicate toasts, survives route errors, and adapts desktop/mobile placement with zero `useEffect`. | FR-6, AC-5 |

## 5. Verification Strategy

- `cd app && pnpm typecheck && pnpm lint`
- `cd app && pnpm exec vitest run --coverage tests/shared/preferences.store.test.ts tests/shared/ThemeToggle.test.tsx tests/shared/AppToaster.test.tsx tests/shared/useMediaQuery.test.ts tests/shared/designTokensContrast.test.ts`
- `cd app && pnpm build && pnpm check:bundle`
