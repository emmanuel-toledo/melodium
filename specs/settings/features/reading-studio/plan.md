# Plan — Reading, Musical Studio & Playback Viewer Preferences

**Module:** [`settings`](../../module.md)
**Feature:** `reading-studio`
**Spec:** [`spec.md`](./spec.md)

---

## 1. Architecture & Boundaries

- Strictly inside `app/src/features/settings/`, consuming shared `@/shared/*` (`preferences.store`, `constants/preferences`, `radio-group.tsx`, `switch.tsx`, `slider.tsx`) with **zero imports from `features/chord-sheets`** and zero `useEffect`.
- Self-contained `SettingsMusicalPreview.tsx` and `PlaybackSettingsPreview.tsx` deliver instant visual feedback without violating Melodium's zero cross-feature import rule (`Constitution §3`).

## 2. File Layout

### Components & Constants (`app/src/features/settings/`)
- `components/ReadingStudioSection.tsx` — Font scale `RadioGroup`, left-handed `Switch`, `SettingsMusicalPreview`, **Visor de reproducción** subsection (`Switch` show chords, `Switch` show diagrams, `Switch` highlight, `shadcn/ui` `Slider` with base-keyed `draftSpeed` + `onValueCommit`, paired with `PlaybackSettingsPreview`), and module-grouped 3-row tri-state desktop studio panel `RadioGroup`s (`Hojas de acordes`).
- `components/SettingsMusicalPreview.tsx` — Self-contained `[Coro]` ChordPro snippet + asymmetric `C` major (`x32010`) accessible `<svg role="img">` flipping cleanly between right-handed and left-handed modes.
- `components/PlaybackSettingsPreview.tsx` — Self-contained `"Vista previa del visor"` mini stage preview reacting live to chords visibility, mini side diagrams (respecting `leftHandedChords`), highlight, font scale, theme, and accent.
- `interfaces/settings.interface.ts` — `FontScaleOption`, `StudioPanelOption`.
- `utils/settingsConstants.ts` — Spanish copy, preview lyrics, pace descriptors (`Lento` / `Moderado` / `Rápido`), and polite announcement templates.

### Tests (`app/tests/`)
- `app/tests/features/settings/SettingsPage.test.tsx` (font scale, left-handed SVG flip, 3 tri-state panels, 4 playback controls + `Slider` `onValueCommit`/`draftSpeed` reset + `PlaybackSettingsPreview` + `SettingsMusicalPreview` isolation, `jest-axe`)
- `app/tests/e2e/settings.spec.ts` & `app/tests/e2e/playback-viewer.spec.ts`

## 3. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | Self-contained `SettingsMusicalPreview` and `PlaybackSettingsPreview` inside `features/settings` | Enforces zero cross-feature imports with `chord-sheets` and visually clarifies which settings affect Reading/Studio vs Playback Viewer exclusively. | FR-3, FR-4, AC-4 |
| D2 | Base-keyed `draftSpeed: { baseSpeed, value } \| null` on `shadcn/ui` `Slider` with `onValueCommit` | Gives 60fps smooth drag readout while committing a single Firestore write & announcement on release, automatically invalidating on Reset/remote update/cancel/`signingOut` with zero `useEffect`. | FR-4, EC-1 |
| D3 | Three independent tri-state panel modes (`'auto' \| 'open' \| 'closed'`) kept editable on mobile `< lg` | Eliminates hidden `hasCustom*` flags and cross-panel side effects while letting musicians configure desktop defaults from any device. | FR-5, AC-3, EC-2 |

## 4. Verification Strategy

- `cd app && pnpm typecheck && pnpm lint`
- `cd app && pnpm exec vitest run --coverage tests/features/settings/SettingsPage.test.tsx`
- `cd app && pnpm e2e tests/e2e/settings.spec.ts tests/e2e/playback-viewer.spec.ts`
