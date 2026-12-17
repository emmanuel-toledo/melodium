# Spec — Account Summary & Preferences Reset

**Module:** [`settings`](../../module.md)
**Feature:** `account-reset`
**Status:** Implemented
**Legacy Origin:** `007-configuration` (`FR-9`, `FR-10`, `AC-8`, `AC-9`, `EC-10`, `EC-17`, `EC-18`), `010-chord-sheet-playback-viewer` (`FR-9`, `AC-9`)

---

## 1. Overview & Goal

Deliver Section 3 (**Cuenta y restablecimiento**) of `/settings`, providing authenticated users a clear summary of their connected Google account with immediate sign-out and a confirmation-guarded **"Restablecer preferencias"** flow restoring all **11 synced preferences** to defaults across all devices with WCAG 2.4.3 keyboard focus handoff and unified offline toast feedback—without affecting saved chord sheets or device-local sidebar state.

## 2. User Stories

- As an authenticated musician in `/settings`, I can view my connected Google account (avatar/fallback, display name, email) and sign out cleanly while seeing all Settings controls disable safely during sign-out.
- As a musician who wants to start fresh with default appearance, reading, studio, and playback settings, I can reset all 11 preferences with confirmation while knowing my chord sheets stay completely untouched.

## 3. Functional Requirements

- **FR-1 (Connected Google Account Card — `AccountResetSection`):**
  - Renders inside `<section aria-labelledby="settings-account-heading">` with focusable section heading `<h2 ref={sectionHeadingRef} id="settings-account-heading" tabIndex={-1}>Cuenta y restablecimiento</h2>`.
  - Powered by `useSessionStore` (`profile`, `signingOut`, `requestLogout`) and shared `AccountAvatar` (`size="md"`) + `resolveAccountName`: displays avatar (or initials/icon fallback), truncated display name (`"Músico"` fallback), optional trimmed email, `"Cuenta de Google"` outline badge, and `"Cerrar sesión"` / `"Cerrando sesión…"` button.
  - While `signingOut === true`, disables sign-out, every Settings preference control, retry button, reset trigger, and open `ResetPreferencesDialog` buttons; if `signOutUser()` fails (`auth-logout-error`) and `signingOut` returns to `false`, all controls re-enable cleanly.
- **FR-2 (Confirmation-guarded 11-field Preferences Reset — `ResetPreferencesDialog`):**
  - Renders bordered **Restablecer preferencias** card beneath the account card:
    - Trigger button `"Restablecer preferencias"` is natively `disabled` when `isDefaultPreferences(state)` is `true` (comparing strictly all **11 visible synced fields** — displaying muted helper `"Ya estás usando los valores predeterminados"`) or while `signingOut === true`.
  - Clicking opens accessible `shadcn/ui` `AlertDialog` (`ResetPreferencesDialog`):
    - Title: `"¿Restablecer tus preferencias?"`
    - Description enumerating defaults across all 11 fields (theme `Sistema`, accent `Violeta Estudio`, text size `100%`, left-handed `desactivado`, studio panels `Automático`, playback viewer `acordes visibles, diagramas ocultos, velocidad 3, resaltado activo`), explicitly reassuring `"Tus hojas de acordes permanecerán intactas."`.
    - Actions: `"Cancelar"` and `"Sí, restablecer"` (both disabled while `signingOut === true`, and `onOpenChange` ignores `Escape` / dismissal while `signingOut === true`).
- **FR-3 (WCAG 2.4.3 Accessible Focus Handoff — zero `useEffect`):**
  - On `"Cancelar"` or `Escape`: closes without mutating state and restores focus naturally to the `"Restablecer preferencias"` trigger button—unless the trigger button has become `disabled` in the meantime (e.g., due to a remote cross-device reset while the dialog was open), in which case `onCloseAutoFocus` falls back cleanly to `<h2 id="settings-account-heading" tabIndex={-1}>`.
  - On `"Sí, restablecer"`: `AlertDialogContent`'s `onCloseAutoFocus` prevents default focus restoration onto the now-disabled trigger and moves focus directly to `<h2 id="settings-account-heading" tabIndex={-1}>Cuenta y restablecimiento</h2>`.
- **FR-4 (Execution, Unified Online/Offline Toast & Scope Boundary):**
  - Confirming applies all 11 defaults locally in `0ms` (`resetPreferences()`) and awaits `resetAndSyncPreferences()` (full 12-field `setDoc` to Firestore):
    - Sync succeeds → fires single Spanish Sonner toast `"Preferencias restablecidas."` (`id: 'settings-reset-success'`).
    - Offline / Firestore write fails → local defaults stay active, `syncStatus` becomes `'error'`, and fires a **single** combined toast `"Preferencias restablecidas en este dispositivo. Se sincronizarán al recuperar conexión."` (`id: 'settings-reset-offline'`) — suppressing the regular sync-error toast so contradictory toasts never appear simultaneously.
  - Emits polite status announcement `"Preferencias restablecidas"`.
  - **Scope boundary:** Never touches Firestore `compositions` and never modifies device-local `useSidebarStore` (`melodium:sidebar-ui`).

## 4. Non-Functional Requirements

- **Performance (`Constitution §6`):** Lazy route chunk keeping initial entry bundle `< 200 kB` gzipped; `LCP < 2.5s`, `INP < 200ms`, `CLS < 0.1`; `0ms` optimistic local reset before async Firestore commit.
- **Accessibility (WCAG 2.2 AA):** Focus trap, `Escape` close, deterministic post-reset focus handoff to section heading (`2.4.3`), polite status announcements, `320px` reflow with long names/emails, zero `jest-axe` violations.
- **Engineering & Language:** Zero `useEffect`; zero cross-feature imports; Spanish UI copy; coverage `≥ 90%`.

## 5. UI/UX & Canonical Spanish Copy

- **Section:** `"Cuenta y restablecimiento"`
- **Account card:** `"Cuenta conectada"`, `"Cuenta de Google"`, `"Cerrar sesión"`, `"Cerrando sesión…"`
- **Reset card:** `"Restablecer preferencias"`, `"Ya estás usando los valores predeterminados"`
- **Reset dialog:** `"¿Restablecer tus preferencias?"`, `"Cancelar"`, `"Sí, restablecer"`
- **Toasts:** `"Preferencias restablecidas."` (`settings-reset-success`), `"Preferencias restablecidas en este dispositivo. Se sincronizarán al recuperar conexión."` (`settings-reset-offline`)
- **Announcement:** `"Preferencias restablecidas"`

## 6. Acceptance Criteria

- **AC-1:** Account card displays avatar/fallback, display name, optional email, `"Cuenta de Google"`, and triggers immediate sign-out while disabling all Settings controls (including open reset dialog) during `signingOut` and re-enabling on sign-out error.
- **AC-2:** `"Restablecer preferencias"` is natively disabled when all 11 visible preferences match defaults; when modified, opens `ResetPreferencesDialog`.
- **AC-3:** Canceling restores focus to `"Restablecer preferencias"`; confirming resets all 11 preferences across all devices, moves focus to `<h2 id="settings-account-heading">`, fires `"Preferencias restablecidas."` (or single unified offline toast), and leaves chord sheets and sidebar state untouched.

## 7. Edge Cases

- **EC-1:** Offline confirmation fires strictly `settings-reset-offline` (never both success and error toasts).
- **EC-2:** Sign-out initiated while `ResetPreferencesDialog` is open disables dialog buttons and blocks `Escape` dismissal cleanly; if a remote reset disables the trigger while the dialog is open, canceling moves focus safely to `<h2 id="settings-account-heading">`.
- **EC-3:** Unbreakable long email or display name truncates cleanly at `320px` with zero horizontal overflow.
- **EC-4:** Confirming Reset while `initialSnapshotSettled === false` or before `loadedService` finishes lazy import still applies all 11 local defaults immediately (`0ms`) and resolves cleanly (`settings-reset-offline` when authenticated without a loaded service, never throwing).

## 8. Test Plan

- **Unit & integration (Vitest):** `tests/features/settings/SettingsPage.test.tsx` covering `AccountResetSection` profile fallback, immediate sign-out & `signingOut` disabled propagation (including open dialog + re-enable on logout error), `isDefaultPreferences` native disabled button, `ResetPreferencesDialog` cancel focus restore vs confirm WCAG 2.4.3 heading focus handoff, online (`settings-reset-success`) vs offline (`settings-reset-offline`) single-toast behavior, and sidebar/compositions isolation (`≥ 90%` coverage).
- **Accessibility (`jest-axe`):** Zero violations on `AccountResetSection`, `ResetPreferencesDialog`, and `320px` reflow.
- **E2E (Playwright):** `tests/e2e/settings.spec.ts` verifying Reset across all 11 preferences, reload persistence, and sign-out redirect to `/login`.

## 9. Out of Scope

- Account deletion, Google OAuth re-authentication, or resetting user compositions.
