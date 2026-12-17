# Spec — Appearance Settings (Theme Cards & OKLCH Accent Palettes)

**Module:** [`settings`](../../module.md)
**Feature:** `appearance`
**Status:** Implemented
**Legacy Origin:** `007-configuration` (`FR-3`, `FR-4`, `AC-3`, `AC-4`, `EC-19`..`EC-22`)

---

## 1. Overview & Goal

Deliver Section 1 (**Apariencia**) of `/settings`, allowing authenticated musicians to customize Melodium's visual theme and accent palette with immediate feedback, mathematically verified WCAG 2.2 AA contrast, and seamless bidirectional synchronization with the global top-bar `ThemeToggle` and shared OKLCH design tokens ([`shared/design-system-theming`](../../../shared/features/design-system-theming/spec.md)):

1. **Theme preference preview cards (`ThemePreferenceCards`):** 3 representative mini-mockup cards (`Sistema`, `Modo día`, `Modo noche`) in an accessible `RadioGroup`, showing live OS state (`systemTheme`) under `Sistema` and dynamically tinting previews with the active accent color.
2. **Curated OKLCH accent color picker (`AccentColorPicker`):** 5 musician-inspired creative palettes (`Violeta Estudio`, `Índigo Eléctrico`, `Esmeralda Acústica`, `Ámbar Vintage`, `Coral Escenario`) harmonizing authenticated portal surfaces (`HomeModuleCard`, `ChordSheetCreateBanner`, badges, chords, sidebar) while keeping `/login` in Melodium's official violet.

## 2. User Stories

- As a musician rehearsing in bright rooms or dimly lit stages, I can pick **Sistema**, **Modo día**, or **Modo noche** using clear visual preview cards—or flip themes quickly from the top-bar `ThemeToggle`—and see both stay immediately synchronized.
- As a musician personalizing Melodium, I can choose from 5 curated vibrant accent palettes and see every authenticated surface update instantaneously with accessible contrast in both light and dark modes.

## 3. Functional Requirements

- **FR-1 (Theme selector with 3 visual preview cards — `ThemePreferenceCards`):**
  - Renders inside `<section aria-labelledby="settings-appearance-heading">` as a semantic `shadcn/ui` `RadioGroup` (`aria-labelledby` wired via React `useId()`, responsive `grid-cols-1 sm:grid-cols-3 gap-4`):
    1. **Sistema** (`value="system"`): split light/dark Melodium shell mini-mockup + `Monitor` icon + `"Sistema"` + dynamic OS subtext derived strictly from **`systemTheme`** (never `resolvedTheme`): `"Sigue a tu dispositivo · Actualmente: Modo día"` or `"Sigue a tu dispositivo · Actualmente: Modo noche"`.
    2. **Modo día** (`value="light"`): crisp light mini-mockup + `Sun` icon + `"Modo día"` + `"Interfaz clara de alto contraste"`.
    3. **Modo noche** (`value="dark"`): deep charcoal mini-mockup + `Moon` icon + `"Modo noche"` + `"Ideal para ensayos y poca luz"`.
  - **Accessible DOM pattern (zero `nested-interactive`):** Each card renders Radix `RadioGroupItem` directly as the full-card `<button role="radio">` containing phrasing elements only (`<span>` title/subtitle + `aria-hidden="true"` mini-mockup/icons), wired via `aria-labelledby` and `aria-describedby` with `:focus-visible` perimeter ring.
  - Conveys selection non-color-only (WCAG 1.4.1): `border-primary ring-2 ring-primary/20`, crisp `Check` badge, and `aria-checked="true"`; mini-mockups reflect the active `accentColor` using polarity-matched swatches (`lightSwatch` on light previews, `darkSwatch` on dark previews, and both halves on the split **Sistema** card).
  - Standard WAI-ARIA roving-tabindex keyboard operation (`Tab` + Arrow keys); disabled cleanly while `signingOut === true`.
  - Helper text beneath cards: `"También puedes alternar el tema rápidamente desde la barra superior."`
  - Bidirectionally synced with top-bar `ThemeToggle` via `usePreferencesStore`, updating `<html class="dark">`, `colorScheme`, `<meta name="theme-color">`, and polite `role="status"` announcements.
- **FR-2 (5 curated OKLCH accent color swatches — `AccentColorPicker`):**
  - Semantic `shadcn/ui` `RadioGroup` (`aria-labelledby` wired via React `useId()`, `grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3`) where each option is a full `<button role="radio">` (`min-h-11` touch target, `aria-hidden="true"` swatch dot, Spanish name, visible `Check` icon when selected — WCAG 1.4.1):
    1. `violet` — **Violeta Estudio** *(default)*
    2. `indigo` — **Índigo Eléctrico**
    3. `emerald` — **Esmeralda Acústica**
    4. `amber` — **Ámbar Vintage**
    5. `coral` — **Coral Escenario**
  - Updates `usePreferencesStore.setAccentColor(...)`, `document.documentElement.dataset.accent`, all 14 OKLCH tokens across authenticated views (including `HomeModuleCard` and `ChordSheetCreateBanner` via `var(--brand-gradient)`), and polite `role="status"` announcement (`"Color de acento cambiado a <Nombre>"`).
  - `/login` retains official Melodium violet (`violet`) when unauthenticated.

## 4. Non-Functional Requirements

- **Performance (`Constitution §6`):** Lazy route chunk keeping initial entry bundle `< 200 kB` gzipped; `LCP < 2.5s`, `INP < 200ms`, `CLS < 0.1`; `0ms` optimistic DOM theme/accent updates with zero FOUC.
- **Accessibility (WCAG 2.2 AA):** Zero `nested-interactive`, non-color-only active cues (`1.4.1`), verified sRGB AA contrast across all `5 accents × 2 themes`, keyboard arrow navigation, `min-h-11` mobile targets, `prefers-reduced-motion` and `prefers-contrast: more` compliance, zero `jest-axe` violations.
- **Engineering & Language:** Zero `useEffect`; zero cross-feature imports; Spanish UI copy; coverage `≥ 90%`.

## 5. UI/UX & Canonical Spanish Copy

- **Section:** `"Apariencia"` · `"Elige el tema visual y el color de acento de Melodium."`
- **Theme group (`"Tema del sitio"`):** `"Sistema"`, `"Modo día"`, `"Modo noche"`, `"Sigue a tu dispositivo · Actualmente: Modo día|Modo noche"`, `"Interfaz clara de alto contraste"`, `"Ideal para ensayos y poca luz"`, `"También puedes alternar el tema rápidamente desde la barra superior."`
- **Accent group (`"Color de acento"`):** `"Violeta Estudio"`, `"Índigo Eléctrico"`, `"Esmeralda Acústica"`, `"Ámbar Vintage"`, `"Coral Escenario"`
- **Announcements:** `"Tema cambiado a Sistema (actualmente Modo día|Modo noche)"`, `"Tema cambiado a Modo día"`, `"Tema cambiado a Modo noche"`, `"Color de acento cambiado a <Nombre>"`

## 6. Acceptance Criteria

- **AC-1:** Selecting any theme card (pointer or keyboard arrows) immediately updates DOM theme, `<meta name="theme-color">`, active card indicator, top-bar `ThemeToggle`, and polite status announcement; clicking `ThemeToggle` updates the selected card in `/settings` in lockstep.
- **AC-2:** **Sistema** always reports the true OS theme (`systemTheme`), even while **Modo día** or **Modo noche** is actively selected.
- **AC-3:** Selecting any of the 5 accent palettes updates `data-accent`, preview mockups, live musical/playback previews, `HomeModuleCard`, and `ChordSheetCreateBanner` with verified AA contrast, persists across reloads without FOUC, and keeps `/login` violet after sign-out.
- **AC-4:** Controls disable cleanly during `signingOut === true`, reflow at `320px` with zero horizontal overflow, and pass `jest-axe` with zero violations.

## 7. Edge Cases

- **EC-1:** OS switches light ↔ dark while user has forced `Modo día` → **Sistema** subtext updates live from `"Modo día"` to `"Modo noche"` without overriding the user's forced choice.
- **EC-2:** `prefers-contrast: more` enabled with any non-violet accent → `--page-ambient-glow` suppresses cleanly.
- **EC-3:** Rapid switching across accent swatches coalesces cleanly in `initPreferencesSync`'s single-writer queue while updating DOM at `0ms`.

## 8. Test Plan

- **Unit & integration (Vitest):** `tests/features/settings/SettingsPage.test.tsx` covering `ThemePreferenceCards` (live `systemTheme` readout, bidirectional sync with `ThemeToggle`, arrow-key roving focus), `AccentColorPicker` (all 5 OKLCH palettes, DOM `data-accent`, announcements), and `signingOut` disabled propagation (`≥ 90%` coverage).
- **Accessibility (`jest-axe`):** Zero violations across all theme/accent radio cards (`nested-interactive`, contrast, `320px` reflow).
- **E2E (Playwright):** `tests/e2e/settings.spec.ts` verifying theme/accent selection, reload anti-FOUC persistence, cross-page brand gradient harmonization, and `/login` violet identity after sign-out.

## 9. Out of Scope

- Arbitrary user-supplied custom hex accent colors.
- Applying custom user accent colors to unauthenticated `/login`.
