# Tasks — Reading, Musical Studio & Playback Viewer Preferences

**Module:** [`settings`](../../module.md)
**Feature:** `reading-studio`
**Spec:** [`spec.md`](./spec.md)
**Plan:** [`plan.md`](./plan.md)

---

## Phase 1 — Self-Contained Previews & Section Controls
- [x] **T1.1** Create `components/SettingsMusicalPreview.tsx` (self-contained `[Coro]` ChordPro snippet scaled via `rem`/`em` + asymmetric `C` major `x32010` accessible `<svg role="img">` supporting right/left-handed orientation with zero `chord-sheets` imports).  
  Refs: FR-3, AC-1, AC-2 (D1). Done when: snippet and SVG react live to `readerFontScale`, `leftHandedChords`, `theme`, and `accentColor`.
- [x] **T1.2** Create `components/PlaybackSettingsPreview.tsx` (self-contained `"Vista previa del visor"` reacting live to `playbackShowChords`, `playbackShowChordDiagrams` with left-handed-aware mini `Em`/`Bm` diagrams, `playbackHighlightEnabled`, `readerFontScale`, `theme`, and `accentColor`).  
  Refs: FR-4, AC-4 (D1). Done when: `SettingsMusicalPreview` stays strictly focused on Reading/Studio while `PlaybackSettingsPreview` reflects all 4 playback toggles/scales.
- [x] **T1.3** Build `components/ReadingStudioSection.tsx` wiring font scale `RadioGroup` (`88%–138%`), left-handed `Switch`, `SettingsMusicalPreview`, **Visor de reproducción** subsection (3 switches + `shadcn/ui` `Slider` with base-keyed `draftSpeed`, `onValueCommit`, `"Moderado"` at `3`, and `PlaybackSettingsPreview`), and module-grouped `Hojas de acordes` 3-row tri-state desktop panel controls (`Automático` · `Abierto` · `Cerrado`, visible on all viewports), plus Spanish copy/announcements in `utils/settingsConstants.ts`.  
  Refs: FR-1..FR-5, AC-1..AC-5, EC-1..EC-3 (D2, D3). Done when: `SettingsPage.test.tsx` passes all Reading, Studio, and Playback controls tests with zero `jest-axe` violations.

## Phase 2 — Automated Tests, Quality Gates & Sign-Off
- [x] **T2.1** Verify unit, accessibility, and Playwright E2E coverage across `tests/features/settings/SettingsPage.test.tsx`, `tests/e2e/settings.spec.ts`, and `tests/e2e/playback-viewer.spec.ts` (live previews, Detail left-handed fretboard verification, tri-state panels, playback defaults & reload persistence, `320px` reflow).  
  Refs: AC-1..AC-5, EC-1..EC-3. Done when: `pnpm test:coverage` (≥ 90%), `pnpm e2e`, `pnpm typecheck`, `pnpm lint`, and `pnpm build` pass 100%.
- [ ] **T2.2** Record explicit user sign-off on `settings/reading-studio` to promote status from `Implemented` to `Done`.  
  Refs: Constitution §4. Done when: user signs off and status is updated in `spec.md` and `specs/README.md`.
