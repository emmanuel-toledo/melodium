# Spec — Real-Time Cross-Device Preferences Sync & Security Rules

**Module:** [`settings`](../../module.md)
**Feature:** `preferences-sync`
**Status:** Implemented
**Legacy Origin:** `007-configuration` (`FR-1` sync badge, `FR-11`, `FR-12`, `AC-2`, `AC-10`..`AC-12`, `EC-1`..`EC-15`, `EC-24`), `010-chord-sheet-playback-viewer` (`FR-9`, `AC-9`, `EC-12`)

---

## 1. Overview & Goal

Provide Melodium's zero-`useEffect` real-time cross-device preference synchronization engine (`initPreferencesSync.ts` + `preferences.service.ts`), compact status indicator (`SettingsSyncBadge`), and least-privilege `5/5` audited Firestore Security Rules on `userPreferences/{userId}`:

- **Lazy Firestore code-splitting:** Dynamically imports `preferences.service.ts` only when authenticated, keeping `firebase/firestore` completely out of `/login`'s initial entry chunk (`< 200 kB` gzipped).
- **Optimistic conflict-safe synchronization:** Real-time `onSnapshot` hydration protecting pre-snapshot edits, in-flight edits, and reload-persisted `pendingFields`, paired with a single-writer field-level `updateDoc` queue (using full 12-field `setDoc` only for initial seed, explicit Reset, and `needsSchemaBackfill` upgrades of legacy 8-field/11-field docs).
- **Strict multi-account isolation & offline resilience:** Sign-out, cold-start expired sessions (`!loading && !isAuthenticated && ownerUid !== null`), and direct `uid-A → uid-B` transitions clear authenticated preferences and `ownerUid`; brand-new accounts seed `theme: 'system'` unless the user explicitly toggled `ThemeToggle` while signed out (`explicitUnauthTheme === true`); route-scoped offline error toast notifies strictly inside `/settings`, and `SettingsSyncBadge` exposes all 5 states including one-click `"Reintentar"`.

## 2. User Stories

- As an authenticated musician using a laptop, tablet, and phone, any preference I change in `/settings`, `ThemeToggle`, Detail, Editor, or `/chord-library` applies immediately (`0ms`) and syncs automatically to my other signed-in devices.
- As a musician rehearsing offline, my local preference changes stay active without disruptive error toasts on live reading screens, and inside `/settings` I see `"Sin sincronizar"` with a `"Reintentar"` button to flush pending changes once back online.
- As a user on a shared browser, signing out clears my account's preferences (preserving only theme visually on `/login`) so zero private settings leak into another account.

## 3. Functional Requirements

- **FR-1 (5-state sync status pill — `SettingsSyncBadge`):**
  - Renders in `/settings`'s page header reflecting `usePreferencesStore.syncStatus`:
    - `'idle'`: renders nothing.
    - `'loading'`: muted pill with `<Spinner aria-hidden="true" />` + `"Cargando preferencias…"` (controls remain immediately interactive via local cache).
    - `'saving'`: subtle pill with `<Spinner aria-hidden="true" />` + `"Guardando…"`.
    - `'synced'`: subtle pill with `<Check aria-hidden="true" />` + `"Sincronizado"`.
    - `'error'`: subtle destructive pill `"Sin sincronizar"` paired with accessible `"Reintentar"` button invoking `requestRetrySync()` (disabled while `signingOut === true`).
- **FR-2 (Least-privilege 12-field Firestore Security Rules — `firestore.rules`):**
  - Enforces `match /userPreferences/{userId}` with `isOwner(userId)` (`request.auth != null && request.auth.uid == userId`):
    - `allow get: if isOwner(userId);`
    - `allow list: if false;`
    - `allow delete: if false;`
    - Identical `isValidUserPreferences(request.resource.data)` validator on both `create` and `update`: exact 12 fields (`hasAll` + `hasOnly`), closed enum membership (`theme`, `accentColor`, `readerFontScale`, `detailChordsPanelMode`, `editorLeftPanelMode`, `editorRightPanelMode`), strict `is bool` (`leftHandedChords`, `playbackShowChords`, `playbackShowChordDiagrams`, `playbackHighlightEnabled`), 19-value `isValidPlaybackScrollSpeed(data.playbackScrollSpeed)` (`1..10` in `0.5` steps), and `updatedAt is timestamp && updatedAt == request.time`.
  - Audited **5/5 (Secure)** against `firebase-security-rules-auditor`.
- **FR-3 (Imperative zero-`useEffect` real-time sync engine — `initPreferencesSync.ts` & `preferences.service.ts`):**
  - Exported via `@/features/settings` and wired in `app/src/app/bootstrap.ts`.
  - Inspects initial `useSessionStore.getState()` immediately upon init AND subscribes to subsequent auth transitions, gating cold-start cleanup on `!loading` so authenticated reloads never flash away local preferences, while clearing stale authenticated preferences when a session resolves signed-out (`ownerUid !== null`) or transitions directly from `uid-A` to `uid-B`.
  - Guards lazy dynamic `await import('../apis/services/preferences.service')` and **every** async closure mutation (`try`, `catch`, `.then`) with a monotonic `sessionGeneration` counter incremented on every auth change and `dispose()` (preventing orphaned listeners or stale state mutations on rapid sign-out); if the dynamic import rejects (e.g., offline chunk load failure), sets `syncStatus: 'error'`, `failedPhase: 'subscribe'`, `syncError: { status: 0, message: 'No pudimos cargar el servicio de sincronización.' }`, flushes any pending retry announcement (`announceNextSyncOutcome`), and shows the scoped `/settings` error toast.
  - **Real-time `onSnapshot` subscription:**
    - Sets `syncStatus: 'loading'` until first snapshot settles (`initialSnapshotSettled`).
    - Ignores local latency-compensated echoes (`snap.metadata.hasPendingWrites`).
    - If remote doc exists: validates strict canonical shape via `isCanonicalRemoteDoc(rawData)` (exact 12 keys, valid enums/types/ranges, and Firestore Timestamp-shaped `updatedAt` exposing `toMillis()` — setting `needsSchemaBackfill: !isCanonicalRemoteDoc(rawData)`), sanitizes fields, merges **only non-dirty keys** (protecting `pendingFields` and in-flight writes), and flushes reload-persisted `pendingFields` for the matching `ownerUid`.
    - If remote doc does not exist: if `store.ownerUid !== uid && !store.explicitUnauthTheme && !store.pendingFields.includes('theme') && store.theme !== 'system'`, resets `theme` to `'system'` internally via `usePreferencesStore.setState({ theme: 'system' })` (without tainting `pendingFields`) before seeding so a previous account's `/login` theme never bleeds into a brand-new account while protecting pre-snapshot user `theme` edits; clears `explicitUnauthTheme`, marks `needsSeed: true`, and seeds `userPreferences/{uid}` once via full 12-field `setDoc`.
    - On `onSnapshot` error: invokes `cleanupSnapshot()` (so `unsubscribeSnapshot` resets to `null` and a subsequent `"Reintentar"` always re-subscribes), sets `syncStatus: 'error'`, `failedPhase: 'subscribe'`, `syncError: mapFirestoreError(err)`. If a subsequent full write (`resetAndSyncPreferences()`) succeeds while `unsubscribeSnapshot === null`, it sets `initialSnapshotSettled = true` and automatically re-attaches `onSnapshot` so live cross-device sync and all subsequent edits resume cleanly. Note: Firestore web persistence may emit cached `onSnapshot` events while offline without immediately raising an error; sync errors surface whenever a network/permission write or subscription failure occurs.
  - **Serialized single-writer optimistic write queue & schema backfill:**
    - All preference mutators in `usePreferencesStore` short-circuit on equality (`value === current`) to eliminate redundant no-op Firestore writes.
    - First user mutation writes immediately; concurrent bursts and overlapping `resetAndSyncPreferences()` calls serialize cleanly via `inFlightWritePromise` + `trailingWaiters` isolating per-batch `fullWrite` and `suppressErrorToast` flags (so Reset's `suppressErrorToast: true` never leaks into a trailing normal edit, and Reset resolves with its own write outcome). If a pre-snapshot full write fails, `pendingFullWriteRetry` ensures a subsequent `requestRetrySync()` executes a full write instead of short-circuiting.
    - Uses sanitized field-level `updateDoc` (sanitized changed keys + `updatedAt: serverTimestamp()`) on canonical 12-field docs so Device A's `theme` edit never clobbers Device B's concurrent `leftHandedChords` edit; if `updateDoc` returns `404` (e.g., document deleted externally), transparently falls back to a full 12-field `setUserPreferences` (`setDoc`).
    - Uses full 12-field `setDoc` for initial seed (`needsSeed`), explicit Reset (`resetAndSyncPreferences()`), and upgrading legacy/malformed docs (`needsSchemaBackfill`, without masking genuine `403 permission-denied` errors). When `resetAndSyncPreferences()` runs while authenticated before `loadedService` resolves, it sets `syncStatus: 'error'` (`failedPhase: 'write'`) and returns `'offline'`; `SettingsPage` guards the post-Reset toast on `useSessionStore.getState().isAuthenticated` so signing out mid-Reset never shows a stale toast on `/login`.
  - **Route-scoped offline error feedback & retry:**
    - Fires non-stacking Spanish error toast (`id: 'settings-sync-error'`, `"No pudimos sincronizar tus preferencias. Tus cambios siguen activos en este dispositivo."`) **strictly when the active route is `/settings`** (`pathname === '/settings' || pathname.startsWith('/settings/')`, silent on `/chord-sheets/:id` and other routes) and suppresses it during Reset.
    - `requestRetrySync()` re-subscribes `onSnapshot` if `failedPhase === 'subscribe'` or `unsubscribeSnapshot === null` AND flushes `pendingFullWriteRetry || needsSeed` / `pendingFields`, emitting polite announcements (`"Reintentando sincronización…"`, `"Preferencias sincronizadas."`, `"Error al sincronizar preferencias."`) and clearing `announceNextSyncOutcome` on sign-out, direct UID switches, or completion even when a write is already in flight.
  - **Sign-out teardown & multi-account isolation:**
    - Increments `sessionGeneration`, unsubscribes `onSnapshot`, cancels queued work, resets sync status, clears `ownerUid: null`, `pendingFields: []`, `needsSeed: false`, `lastAnnouncement: null`, `explicitUnauthTheme: false`, and resets all non-theme preferences to `DEFAULT_PREFERENCES` (preserving only `theme` visually on `/login`).

## 4. Non-Functional Requirements

- **Security (`Constitution §7`):** `5/5 (Secure)` audited `firestore.rules`; red-team unit tests (`pnpm test:rules`) passing 100%.
- **Performance (`Constitution §6`):** Lazy Firestore import keeps `/login` initial entry chunk `< 200 kB` gzipped; `LCP < 2.5s`, `INP < 200ms`, `CLS < 0.1`; `0ms` optimistic UI updates; zero React effects (`useEffect`).
- **Engineering & Language:** Strictly `app → features/settings → shared`; Spanish UI copy; coverage `≥ 90%`.

## 5. UI/UX & Canonical Spanish Copy

- **Sync badge states:** `"Cargando preferencias…"`, `"Guardando…"`, `"Sincronizado"`, `"Sin sincronizar"`, `"Reintentar"`
- **Scoped error toast (`settings-sync-error`):** `"No pudimos sincronizar tus preferencias. Tus cambios siguen activos en este dispositivo."`
- **Service chunk load error:** `"No pudimos cargar el servicio de sincronización."`
- **Retry announcements:** `"Reintentando sincronización…"`, `"Preferencias sincronizadas."`, `"Error al sincronizar preferencias."`

## 6. Acceptance Criteria

- **AC-1:** Authenticated changes from `/settings`, `ThemeToggle`, Detail, Editor, or `/chord-library` persist to `userPreferences/{uid}` via partial `updateDoc` (or full `setDoc` on seed/reset/backfill) and propagate in real time to other devices without echo loops.
- **AC-2:** Pre-snapshot edits, in-flight edits, and reload-mid-save changes are protected by persisted `pendingFields` and flushed reliably on reconnect/reload.
- **AC-3:** Pre-existing 8-field and 11-field Firestore documents upgrade cleanly to 12 fields via `needsSchemaBackfill` full `setDoc` without masking genuine `403` errors.
- **AC-4:** Offline errors show `"Sin sincronizar"` + `"Reintentar"` and fire `settings-sync-error` strictly on `/settings` (silent on other routes); `"Reintentar"` recovers both failed subscriptions and failed writes.
- **AC-5:** Sign-out tears down listeners cleanly (even mid-dynamic-import via `sessionGeneration`) and resets non-theme preferences to isolate shared-browser accounts.
- **AC-6:** `firestore.rules` passes 100% of red-team tests (`pnpm test:rules`, `5/5`) and `firebase/firestore` stays absent from `/login`'s entry chunk.

## 7. Edge Cases

- **EC-1:** Concurrent edits on Device A (`theme`) and Device B (`leftHandedChords`) merge cleanly without overwriting each other via field-level `updateDoc`.
- **EC-2:** User signs out or `dispose()` runs while `await import('../apis/services/preferences.service')` is still pending → `sessionGeneration` mismatch aborts cleanly with zero orphaned listeners.
- **EC-3:** `initPreferencesSync()` invoked when session is already authenticated immediately attaches sync via startup `getState()` check.
- **EC-4:** Cross-user access, `list`, `delete`, invalid speed (`0.5`, `3.25`, `"3"`, `10.5`), missing fields (8-field/11-field partial payload), extra fields, or forged `updatedAt` are all denied by `firestore.rules`.
- **EC-5:** External deletion of `userPreferences/{uid}` before an `updateDoc` returns `404` and transparently recovers via full 12-field `setDoc`.
- **EC-6:** Dynamic `import('../apis/services/preferences.service')` failing offline sets `failedPhase: 'subscribe'` with `"No pudimos cargar el servicio de sincronización."`, allowing `"Reintentar"` to re-attempt once online.
- **EC-7:** Two offline tabs of the same browser editing distinct fields synchronize `melodium:preferences` via `window.storage` (and `localStorage.clear()` / `event.key === null` resets safely) while `pendingFields` preserves unsynced keys until flush.
- **EC-8:** User A signs out while using `dark` theme and User B signs in for the first time (no remote doc) without touching `ThemeToggle` on `/login` → User B seeds `theme: 'system'`; if User B explicitly clicked `ThemeToggle` while signed out (`explicitUnauthTheme === true`), User B seeds their chosen theme.
- **EC-9:** Cold start with an expired session (`!loading && !isAuthenticated` while stale `ownerUid` exists in `localStorage`) or direct `uid-A → uid-B` transition immediately clears User A's non-theme preferences and `ownerUid`.

## 8. Test Plan

- **Unit & integration (Vitest):** `tests/features/settings/{preferences.service,initPreferencesSync,SettingsPage}.test.ts(x)` covering immediate startup check, lazy dynamic import & offline chunk error, `sessionGeneration` race protection, `onSnapshot` hydration + `hasPendingWrites` suppression, pre-snapshot/in-flight/reload `pendingFields` protection, `needsSchemaBackfill` 8-field/11-field upgrades, `updateDoc` `404` → `setDoc` recovery, route-scoped `/settings` error toast, `"Reintentar"` recovery, and sign-out non-theme reset (`≥ 90%` coverage).
- **Security rules (`pnpm test:rules`):** `tests/rules/firestore.rules.test.ts` running red-team suite across `get`, `list` (denied), `delete` (denied), `create`, and `update` on `userPreferences/{userId}` (`5/5 Secure`).
- **Build & E2E (Playwright):** `pnpm build && pnpm check:bundle` verifying `firebase/firestore` stays out of `/login`'s complete static JS graph (`< 200 kB`), plus `tests/e2e/settings.spec.ts` verifying Firestore Emulator round-trip sync & User A → User B multi-account isolation.

## 9. Out of Scope

- Syncing device-local `useSidebarStore` (`melodium:sidebar-ui`) to Firestore.
- Deleting `userPreferences/{uid}` documents (`allow delete: if false`).
