# Plan — Real-Time Cross-Device Preferences Sync & Security Rules

**Module:** [`settings`](../../module.md)
**Feature:** `preferences-sync`
**Spec:** [`spec.md`](./spec.md)

---

## 1. Architecture & Boundaries

- Mirrors Melodium's proven `features/auth/utils/initAuthSession.ts` imperative bootstrap pattern (zero `useEffect`): `initPreferencesSync()` lives in `app/src/features/settings/utils/`, is exported from `app/src/features/settings/index.ts`, and is wired into `app/src/app/bootstrap.ts`.
- Dynamically imports `apis/services/preferences.service.ts` only when authenticated so `firebase/firestore` never enters `/login`'s entry JS chunk.

## 2. File Layout

### Security Rules, Service, Sync Engine & Status UI
- `firestore.rules` — `isOwner`, `isValidPlaybackScrollSpeed` (19 discrete values), `isValidUserPreferences` (exact 12 fields, `hasAll` + `hasOnly`), `match /userPreferences/{userId}` with `allow list: if false` and `allow delete: if false` (`5/5` audited).
- `app/src/features/settings/apis/services/preferences.service.ts` — Direct `getDoc`, full 12-field `setDoc`, sanitized partial field-level `updateDoc`, real-time `onSnapshot` subscriber computing strict `needsSchemaBackfill` via `isCanonicalRemoteDoc`, field sanitization, and `mapFirestoreError` normalization.
- `app/src/features/settings/utils/initPreferencesSync.ts` — Zero-`useEffect` auth-aware sync engine (startup `getState()` check, `!loading` cold-start & direct `uid-A → uid-B` cleanup, `explicitUnauthTheme` + pre-snapshot `theme` edit protection, generation-guarded async callbacks, `cleanupSnapshot()` on error with automatic re-attach after successful Reset full write, `pendingFields` non-dirty merge & reload flush, `isCanonicalRemoteDoc` Timestamp validation + `needsSchemaBackfill` full-`setDoc` upgrade, serialized `inFlightWritePromise`/`trailingWaiters` single-writer queue with isolated `suppressErrorToast` and `pendingFullWriteRetry`, strict `/settings` route-scoped toast, `requestRetrySync`, sign-out non-theme reset, `resetAndSyncPreferences`).
- `app/src/features/settings/components/SettingsSyncBadge.tsx` — Header pill rendering all 5 `syncStatus` states (`idle`, `loading`, `saving`, `synced`, `error` + `"Reintentar"`).
- `app/src/features/settings/layouts/SettingsLayout.tsx`, `routes/settings.routes.tsx`, `pages/SettingsPage.tsx`, `index.ts` — Lazy `/settings` feature shell and minimal public barrel `{ settingsRoutes, initPreferencesSync }`.

### Tests (`app/tests/`)
- `app/tests/rules/firestore.rules.test.ts` (12-field `userPreferences/{userId}` red-team audit suite)
- `app/tests/features/settings/preferences.service.test.ts`
- `app/tests/features/settings/initPreferencesSync.test.ts`
- `app/tests/features/settings/SettingsPage.test.tsx` (`SettingsSyncBadge` all 5 states & retry)
- `app/tests/e2e/settings.spec.ts` (cross-session Firestore reload hydration)

## 3. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | Deterministic `userPreferences/{userId}` with `allow list: if false` & `allow delete: if false` | O(1) direct reads/writes (zero composite indexes), UID enumeration prevention, and deletion ban eliminating `localStorage` resurrection loops (`5/5` audited). | FR-2, AC-6 |
| D2 | Lazy dynamic `import('../apis/services/preferences.service')` guarded by `sessionGeneration` | Keeps `firebase/firestore` out of `/login` (`< 200 kB` gzipped) and cancels stale imports cleanly on rapid sign-out. | FR-3, EC-2 |
| D3 | Persisted `pendingFields` + non-dirty snapshot merging + field-level `updateDoc` single-writer queue | Prevents echo loops, protects pre-snapshot/in-flight/reload-mid-save edits, and avoids cross-device field clobbering. | FR-3, AC-1, AC-2, EC-1 |
| D4 | Strict `isCanonicalRemoteDoc` `needsSchemaBackfill` check upgrading next write to full 12-field `setDoc` | Migrates legacy 8/11-field, extra-key, missing-`updatedAt`, or invalid-value docs cleanly after `initialSnapshotSettled` without masking genuine `403 permission-denied` errors. | FR-3, AC-3 |
| D5 | Route-scoped error toast (`/settings` only) + sign-out/expired-session/UID-switch reset + `explicitUnauthTheme` seeding guard | Never disrupts live stage reading when offline and eliminates cross-account preference (and stale theme) leakage on shared browsers. | FR-3, AC-4, AC-5, EC-8, EC-9 |

## 4. Verification Strategy

- `cd app && pnpm typecheck && pnpm lint`
- `cd app && pnpm exec vitest run --coverage tests/features/settings/preferences.service.test.ts tests/features/settings/initPreferencesSync.test.ts tests/features/settings/SettingsPage.test.tsx`
- `cd app && pnpm test:rules`
- `cd app && pnpm build && pnpm check:bundle` (verify `< 200 kB` complete `/login` static JS graph & Firestore code-split)
- `cd app && pnpm e2e tests/e2e/settings.spec.ts`
