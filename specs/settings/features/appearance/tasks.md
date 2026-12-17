# Tasks — Appearance Settings (Theme Cards & OKLCH Accent Palettes)

**Module:** [`settings`](../../module.md)
**Feature:** `appearance`
**Spec:** [`spec.md`](./spec.md)
**Plan:** [`plan.md`](./plan.md)

---

## Phase 1 — Appearance Components & Copy
- [x] **T1.1** Define `ThemeCardOption` & `AccentColorOption` in `interfaces/settings.interface.ts` and canonical Spanish appearance copy + polite announcement templates in `utils/settingsConstants.ts`.  
  Refs: §5. Done when: all copy matches `spec.md` verbatim.
- [x] **T1.2** Create `components/ThemePreferenceCards.tsx` (full-card `RadioGroupItem`, 3 Melodium mini-mockups tinted with active accent, `Sistema` subtext reading `systemTheme`, non-color-only active check badge, `disabled` while `signingOut`).  
  Refs: FR-1, AC-1, AC-2, EC-1 (D1, D2). Done when: keyboard arrow navigation and `jest-axe` pass with zero `nested-interactive` violations.
- [x] **T1.3** Create `components/AccentColorPicker.tsx` (5 curated OKLCH swatches: `Violeta Estudio`, `Índigo Eléctrico`, `Esmeralda Acústica`, `Ámbar Vintage`, `Coral Escenario`, `min-h-11`, visible `Check` badge) and mount Section 1 (**Apariencia**) inside `pages/SettingsPage.tsx`.  
  Refs: FR-2, AC-3, AC-4 (D3). Done when: accent selection updates `data-accent` and all authenticated surfaces immediately.

## Phase 2 — Tests, Quality Gates & Sign-Off
- [x] **T2.1** Verify unit, accessibility (`jest-axe`), and Playwright E2E coverage in `tests/features/settings/SettingsPage.test.tsx` and `tests/e2e/settings.spec.ts` (theme cards ↔ `ThemeToggle` bidirectional sync, `systemTheme` accuracy, accent propagation across `/settings`/`/`/`/chord-sheets`, `/login` violet preservation, `320px` reflow).  
  Refs: AC-1..AC-4, EC-1..EC-3. Done when: `pnpm test:coverage` (≥ 90%), `pnpm e2e tests/e2e/settings.spec.ts`, `pnpm typecheck`, `pnpm lint`, and `pnpm build` pass 100%.
- [ ] **T2.2** Record explicit user sign-off on `settings/appearance` to promote status from `Implemented` to `Done`.  
  Refs: Constitution §4. Done when: user signs off and status is updated in `spec.md` and `specs/README.md`.
