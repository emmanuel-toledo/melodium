# Tasks — Chord Sheet Detail Live Reading Studio

**Module:** [`chord-sheets`](../../module.md)
**Feature:** `detail`
**Spec:** [`spec.md`](./spec.md)
**Plan:** [`plan.md`](./plan.md)

---

## Phase 1 — Studio Route, Popover & Reader Foundation
- [x] **T1.1** Declare `handle: { layoutMode: 'studio' }` on `/chord-sheets/:chordSheetId` in `routes/chordSheets.routes.tsx` and wire `ChordSheetReader.tsx` with `rem`/`em` `fontScale` (`sm`–`xl`) and `emptyMessage`.  
  Refs: FR-1, FR-4, FR-6 (D1). Done when: Detail renders in full-viewport studio shell with zero global footer and auto-collapsed `PortalSidebar`.
- [x] **T1.2** Migrate `readerFontScale` and `detailChordsPanelMode` (`'auto' | 'open' | 'closed'`) from retired `chordSheetDetail.store.ts` to shared `usePreferencesStore`.  
  Refs: FR-3, FR-6 (D4). Done when: `chordSheetDetail.store.ts` is removed and Detail stays 1:1 synced with `/settings`.

## Phase 2 — Live Reading Studio UI & Multi-Instrument Reading
- [x] **T2.1** Build `components/detail/ChordSheetDetailHeader.tsx` (translucent studio bar, filter-preserving back link, `"Instrumento original"` with `InstrumentIcon`, Piano capo omission, `Acordes (N)` toggle, `Info` `Popover` with same-day/other-day edited timestamps and `"Viendo en"`, compact primary `"Reproducir"` CTA forwarding session state, `"Editar"`, and discrete `"Eliminar"` icon button).  
  Refs: FR-2, AC-1, AC-2 (D1, D5). Done when: header reflows cleanly at `320px` and passes `jest-axe`.
- [x] **T2.2** Build `components/detail/ChordSheetDetailChordsPanel.tsx` (animated left desktop pane + `< lg` left `Sheet` drawer wrapping strictly read-only `UsedChordsPanel` with `useChordAudio`, deleting obsolete `DetailChordsMobileBar.tsx`) and `components/detail/ChordSheetDetailToolbar.tsx` (`ReadingInstrumentSwitcher`, temporary `-11..+11` transposition + key shift preview, persisted `ReaderFontScaleControls`, polite `role="status"`).  
  Refs: FR-3, FR-5, FR-6, AC-3, AC-4 (D6). Done when: `0`-chord sheets omit chord UI cleanly and Piano capo adaptation composes cleanly with transposition.
- [x] **T2.3** Compose `pages/ChordSheetDetailPage.tsx` with keyed `<ChordSheetDetailContent key={sheet.id} />`, `<StrictMode>`-safe `peekPlaybackDetailReturnState` + mount-ref clear (no `F5` persistence), unbounded in-memory `transposeChordSheetContent(..., Number.POSITIVE_INFINITY)`, `useChordAudio` unmount ref-callback cleanup, `ChordSheetNotFound`, retryable transient error `Alert`, and `DeleteChordSheetDialog`.  
  Refs: FR-1..FR-6, AC-5, AC-6 (D2, D3, D6). Done when: `ChordSheetDetailPage.test.tsx` passes 100% with zero `useEffect`.

## Phase 3 — Automated Tests, Quality Gates & Sign-Off
- [x] **T3.1** Verify full unit, audio, accessibility (`jest-axe`), and Playwright E2E coverage in `tests/features/chord-sheets/{ChordSheetDetailPage,chordSheetsAudio}.test.tsx` and `tests/e2e/{chord-sheets,playback-viewer}.spec.ts` (including near-50k diagram parity, `/play` round-trip restoration + `F5` reset, remote `403`/`404` precedence, delete error toast, `320px` reflow).  
  Refs: AC-1..AC-6, EC-1..EC-8. Done when: `pnpm test:coverage` (≥ 90%), `pnpm e2e`, `pnpm typecheck`, `pnpm lint`, and `pnpm build` pass 100%.
- [ ] **T3.2** Record explicit user sign-off on `chord-sheets/detail` to promote status from `Implemented` to `Done`.  
  Refs: Constitution §4. Done when: user signs off and status is updated in `spec.md` and `specs/README.md`.
