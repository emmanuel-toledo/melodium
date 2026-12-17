# Plan — Account Summary & Preferences Reset

**Module:** [`settings`](../../module.md)
**Feature:** `account-reset`
**Spec:** [`spec.md`](./spec.md)

---

## 1. Architecture & Boundaries

- Strictly inside `app/src/features/settings/`, consuming `@/shared/*` (`useSessionStore`, `usePreferencesStore`, `isDefaultPreferences`, `AccountAvatar`, `resolveAccountName`, `alert-dialog.tsx`, `button.tsx`, `badge.tsx`, `card.tsx`) and delegating Firestore reset persistence to `utils/initPreferencesSync.ts` (`resetAndSyncPreferences`). Zero `useEffect`, zero cross-feature imports.

## 2. File Layout

### Components & Constants (`app/src/features/settings/`)
- `components/AccountResetSection.tsx` — Section 3 heading (`ref={sectionHeadingRef}`, `tabIndex={-1}`), connected Google account card, and `"Restablecer preferencias"` action card gated by `isDefaultPreferences` (11 fields) & `signingOut`.
- `components/ResetPreferencesDialog.tsx` — Accessible `shadcn/ui` `AlertDialog` with `onCloseAutoFocus` handing focus to `focusAfterResetRef` (`sectionHeadingRef`) on confirm and back to trigger on cancel.
- `utils/settingsConstants.ts` — Canonical 11-field reset descriptions, dialog copy, and unified toast IDs (`settings-reset-success`, `settings-reset-offline`).
- `pages/SettingsPage.tsx` — Orchestrates `resetAndSyncPreferences()` promise and unified online/offline Sonner toast dispatch.

### Tests (`app/tests/`)
- `app/tests/features/settings/SettingsPage.test.tsx` (account card, `signingOut` disable/recovery, 11-field disabled defaults, cancel vs confirm focus handoff, unified offline reset toast, `jest-axe`)
- `app/tests/e2e/settings.spec.ts` & `app/tests/e2e/playback-viewer.spec.ts`

## 3. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | `AlertDialogContent` `onCloseAutoFocus` moving focus to `<h2 id="settings-account-heading" tabIndex={-1}>` on confirm | Prevents focus from dropping to `document.body` when the `"Restablecer preferencias"` trigger transitions to native `disabled` (WCAG 2.4.3, zero `useEffect`). | FR-3, AC-3 |
| D2 | `isDefaultPreferences` evaluating strictly the 11 visible synced preferences | Eliminates stale/hidden flag bugs that previously left `"Restablecer preferencias"` falsely enabled. | FR-2, AC-2 |
| D3 | Unified reset sync promise (`resetAndSyncPreferences()`) suppressing generic sync-error toast | Guarantees a single coherent toast (`settings-reset-success` vs `settings-reset-offline`) instead of contradictory simultaneous toasts when offline. | FR-4, EC-1 |

## 4. Verification Strategy

- `cd app && pnpm typecheck && pnpm lint`
- `cd app && pnpm exec vitest run --coverage tests/features/settings/SettingsPage.test.tsx`
- `cd app && pnpm e2e tests/e2e/settings.spec.ts tests/e2e/playback-viewer.spec.ts`
