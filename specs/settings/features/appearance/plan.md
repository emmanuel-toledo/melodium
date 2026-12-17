# Plan — Appearance Settings (Theme Cards & OKLCH Accent Palettes)

**Module:** [`settings`](../../module.md)
**Feature:** `appearance`
**Spec:** [`spec.md`](./spec.md)

---

## 1. Architecture & Boundaries

- UI components live inside `app/src/features/settings/components/` consuming `usePreferencesStore`, `ACCENT_COLORS`, `THEME_PREFERENCES`, and `shadcn/ui` `RadioGroup` from `app/src/shared/` (zero cross-feature imports, zero `useEffect`).
- Underlying 14-token OKLCH matrix, anti-FOUC `app/index.html`, and `initPreferencesDom()` live in [`shared/design-system-theming`](../../../shared/features/design-system-theming/plan.md).

## 2. File Layout

### Appearance Components & Constants (`app/src/features/settings/`)
- `components/ThemePreferenceCards.tsx` — Accessible `RadioGroup` (`RadioGroupItem` as full `<button role="radio">` card) with 3 Melodium shell mini-mockups dynamically tinted by active accent and `Sistema` reading `systemTheme`.
- `components/AccentColorPicker.tsx` — Accessible `RadioGroup` of 5 curated OKLCH accent swatches (`min-h-11`, visible `Check` badge).
- `interfaces/settings.interface.ts` — `ThemeCardOption`, `AccentColorOption`.
- `utils/settingsConstants.ts` — Canonical Spanish theme/accent copy & announcement templates.
- `pages/SettingsPage.tsx` — Wires `theme`, `systemTheme`, `accentColor`, `setTheme`, `setAccentColor`, `signingOut`, and polite `role="status"` announcements.

### Tests (`app/tests/`)
- `app/tests/features/settings/SettingsPage.test.tsx` (appearance cards, `systemTheme` live accuracy, keyboard arrow navigation, accent swatches, `jest-axe`)
- `app/tests/e2e/settings.spec.ts` (theme sync ↔ `ThemeToggle`, accent propagation across `/settings`, `/`, `/chord-sheets`, `/login` violet preservation)

## 3. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | Render Radix `RadioGroupItem` directly as the full-card `<button role="radio">` with phrasing `<span>` children | Avoids `nested-interactive` accessibility violations while making the entire visual preview card clickable and keyboard-navigable with arrow keys. | FR-1, AC-1 |
| D2 | Drive `Sistema` card subtitle strictly from `systemTheme` (not `resolvedTheme`) | Guarantees the card accurately tells the user what their OS currently prefers even while a manual light/dark override is active. | FR-1, AC-2, EC-1 |
| D3 | Curated 5-palette OKLCH picker backed by shared CSS custom properties | Guarantees mathematically verified sRGB AA contrast on buttons, tinted chord pills, sidebar, and brand gradients in both themes. | FR-2, AC-3 |

## 4. Verification Strategy

- `cd app && pnpm typecheck && pnpm lint`
- `cd app && pnpm exec vitest run --coverage tests/features/settings/SettingsPage.test.tsx`
- `cd app && pnpm e2e tests/e2e/settings.spec.ts`
