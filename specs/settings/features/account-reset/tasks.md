# Tasks — Account Summary & Preferences Reset

**Module:** [`settings`](../../module.md)
**Feature:** `account-reset`
**Spec:** [`spec.md`](./spec.md)
**Plan:** [`plan.md`](./plan.md)

---

## Phase 1 — Account & Reset UI
- [x] **T1.1** Create `components/AccountResetSection.tsx` (focusable `<h2 id="settings-account-heading" tabIndex={-1}>`, connected Google account card using shared `AccountAvatar` + `resolveAccountName` + `requestLogout`, and `"Restablecer preferencias"` card disabled when `isDefaultPreferences` across all 11 fields or `signingOut`).  
  Refs: FR-1, FR-2, AC-1, AC-2 (D2). Done when: account & reset cards compile and propagate `signingOut` disabled states cleanly.
- [x] **T1.2** Create `components/ResetPreferencesDialog.tsx` (`AlertDialog` enumerating all 11 preference defaults, `signingOut` disabled guards, and `onCloseAutoFocus` moving focus to `sectionHeadingRef` on confirm vs restoring to trigger on cancel) and wire unified online/offline toast handling (`settings-reset-success` / `settings-reset-offline`) in `pages/SettingsPage.tsx`.  
  Refs: FR-2..FR-4, AC-3, EC-1 (D1, D3). Done when: focus handoff and unified offline toast pass unit and E2E tests with zero `useEffect`.

## Phase 2 — Automated Tests, Quality Gates & Sign-Off
- [x] **T2.1** Verify full unit, accessibility (`jest-axe`), and Playwright E2E coverage in `tests/features/settings/SettingsPage.test.tsx`, `tests/e2e/settings.spec.ts`, and `tests/e2e/playback-viewer.spec.ts` (11-field reset, focus handoff, offline reset toast, sign-out disable/recovery, chord sheets preserved).  
  Refs: AC-1..AC-3, EC-1..EC-3. Done when: `pnpm test:coverage` (≥ 90%), `pnpm e2e`, `pnpm typecheck`, `pnpm lint`, and `pnpm build` pass 100%.
- [ ] **T2.2** Record explicit user sign-off on `settings/account-reset` to promote status from `Implemented` to `Done`.  
  Refs: Constitution §4. Done when: user signs off and status is updated in `spec.md` and `specs/README.md`.
