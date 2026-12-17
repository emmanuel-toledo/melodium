# Tasks — Real-Time Cross-Device Preferences Sync & Security Rules

**Module:** [`settings`](../../module.md)
**Feature:** `preferences-sync`
**Spec:** [`spec.md`](./spec.md)
**Plan:** [`plan.md`](./plan.md)

---

## Phase 1 — Audited 12-Field Firestore Security Rules
- [x] **T1.1** Add `isOwner`, `isValidPlaybackScrollSpeed` (19 discrete values `1..10` step `0.5`), `isValidUserPreferences` (exact 12 fields `hasAll` + `hasOnly` identical on `create` & `update`), and `match /userPreferences/{userId}` (`allow list: if false`, `allow delete: if false`) to `firestore.rules` and complete `firebase-security-rules-auditor` check (`5/5`).  
  Refs: Module §4.2, FR-2 (D1). Done when: rules score `5/5 (Secure)`.
- [x] **T1.2** Implement full 12-field `userPreferences/{userId}` red-team test suite in `app/tests/rules/firestore.rules.test.ts` (valid int/half-step speeds, partial `updateDoc`, cross-user/list/delete/invalid-enum/missing-field denials).  
  Refs: FR-2, AC-6, EC-4. Done when: `pnpm test:rules` passes 100%.

## Phase 2 — Firestore Service, Imperative Sync Engine & Status Badge
- [x] **T2.1** Create `apis/services/preferences.service.ts` (`get`, full 12-field `setDoc`, partial `updateDoc`, `onSnapshot` subscriber computing `needsSchemaBackfill`, field sanitization, `mapFirestoreError`).  
  Refs: FR-3, AC-3 (D4). Done when: `preferences.service.test.ts` passes ≥ 90%.
- [x] **T2.2** Create `utils/initPreferencesSync.ts` (startup `getState()` check, `!loading` cold-start & UID-switch cleanup, `explicitUnauthTheme` + pre-snapshot `theme` edit protection, lazy dynamic import + generation-guarded callbacks, `cleanupSnapshot()` on error + post-Reset auto-resubscribe, non-dirty snapshot merge, reload-persisted `pendingFields` flush, `isCanonicalRemoteDoc` Timestamp validation & `needsSchemaBackfill` full-`setDoc` upgrade, serialized `inFlightWritePromise`/`trailingWaiters` queue with isolated `suppressErrorToast` and `pendingFullWriteRetry`, strict `/settings` route-scoped error toast, read/write retry recovery, sign-out non-theme reset, `resetAndSyncPreferences`), export from `features/settings/index.ts`, and wire into `app/src/app/bootstrap.ts`.  
  Refs: FR-3, AC-1..AC-5, EC-1..EC-3, EC-5..EC-9 (D2..D5). Done when: `initPreferencesSync.test.ts` passes 100% with zero `useEffect`.
- [x] **T2.3** Create `components/SettingsSyncBadge.tsx` (all 5 `syncStatus` states + `"Reintentar"`), `layouts/SettingsLayout.tsx`, `routes/settings.routes.tsx`, `pages/SettingsPage.tsx` (store-driven `role="status"`), and mount `settingsRoutes` in `app/src/routes/protected.router.tsx`.  
  Refs: FR-1, AC-4. Done when: `SettingsPage.test.tsx` verifies all 5 badge states and retry announcements.

## Phase 3 — Verification & Sign-Off
- [x] **T3.1** Run `pnpm typecheck`, `pnpm lint`, zero-`useEffect` & zero cross-feature import audits, `pnpm test:coverage` (≥ 90%), `pnpm test:rules`, `pnpm build && pnpm check:bundle` (verify `< 200 kB` complete `/login` static JS graph & `firebase/firestore` excluded from `/login`), and Playwright E2E (`app/tests/e2e/settings.spec.ts` reload hydration & multi-account isolation).  
  Refs: AC-1..AC-6, Constitution §3–§7. Done when: all automated gates pass 100%.
- [ ] **T3.2** Record explicit user sign-off on `settings/preferences-sync` to promote status from `Implemented` to `Done`.  
  Refs: Constitution §4. Done when: user signs off and status is updated in `spec.md` and `specs/README.md`.
