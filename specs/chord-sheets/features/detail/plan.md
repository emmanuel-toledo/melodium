# Plan — Chord Sheet Detail Live Reading Studio

**Module:** [`chord-sheets`](../../module.md)
**Feature:** `detail`
**Spec:** [`spec.md`](./spec.md)

---

## 1. Architecture & Boundaries

- Strictly inside `app/src/features/chord-sheets/` (`app → features/chord-sheets → shared`), zero cross-feature imports, zero React effects (`useEffect`).
- Reuses shared `@/shared/*` (`usePreferencesStore`, `useChordAudio`, `useMediaQuery`, `popover.tsx`, `sheet.tsx`, `dialog.tsx`, `tooltip.tsx`, `ChordDiagramCard`, `InstrumentIcon`) and module-internal `components/chords/*` & `components/common/*`.

## 2. File Layout

### Detail Page & Components (`app/src/features/chord-sheets/`)
- `pages/ChordSheetDetailPage.tsx` — Lazy-loaded `:chordSheetId` page (`handle: { layoutMode: 'studio' }`), keyed `<ChordSheetDetailContent key={sheet.id} />`, `<StrictMode>`-safe `peekPlaybackDetailReturnState` + mount-ref clear, `useChordAudio` unmount cleanup, unbounded in-memory `transposeChordSheetContent(..., Number.POSITIVE_INFINITY)`, `computeReadingInstrumentState`, and `DeleteChordSheetDialog`.
- `components/detail/ChordSheetDetailHeader.tsx` — Translucent studio bar (`data-slot="detail-studio-bar"`), filter-preserving back link, musical badges, `Acordes (N)` toggle, `Info` `Popover` (with `"Instrumento original"`, `"Viendo en"`, creation/edited timestamps), `"Reproducir"` CTA, `"Editar"` link, and discrete `"Eliminar"` icon button.
- `components/detail/ChordSheetDetailToolbar.tsx` — `ReadingInstrumentSwitcher` (`size="default"`), temporary `-11..+11` transposition controls + combined capo/transpose key preview, persisted `ReaderFontScaleControls` (`size="default"`), and polite `role="status"` announcer.
- `components/detail/ChordSheetDetailChordsPanel.tsx` — Animated collapsible desktop left pane (backed by `usePreferencesStore.detailChordsPanelMode`) and `< lg` left `Sheet` drawer wrapping read-only `UsedChordsPanel` with Web Audio.

### Shared Internal Dependencies (`app/src/features/chord-sheets/`)
- `components/chords/{ChordSheetReader,UsedChordsPanel,ChordPreviewHoverCard,ChordDiagramModal,ReaderFontScaleControls,ReadingInstrumentSwitcher}.tsx`
- `components/common/{ChordSheetNotFound,DeleteChordSheetDialog}.tsx`
- `utils/{chordSheetContent,playbackDetailHandoff,formatChordSheet,chordSheetConstants}.ts`
- `apis/{queries/chordSheet.queries,mutations/chordSheet.mutations}.ts`

### Tests (`app/tests/`)
- `app/tests/features/chord-sheets/ChordSheetDetailPage.test.tsx`
- `app/tests/features/chord-sheets/chordSheetsAudio.test.tsx`
- `app/tests/e2e/chord-sheets.spec.ts` & `app/tests/e2e/playback-viewer.spec.ts`

## 3. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | `handle: { layoutMode: 'studio' }` + 2-panel layout + `Info` `Popover` | Maximizes stage reading area, auto-collapses `PortalSidebar` without `useEffect`, and keeps timestamps accessible without header clutter. | FR-1, FR-2 |
| D2 | Keyed `<ChordSheetDetailContent key={sheet.id} />` + `peekPlaybackDetailReturnState` in `useState` + mount-ref `clear` | Resets temporary transposition/instrument cleanly on song change and `F5` reload while restoring `/play` round-trips cleanly under React 19 `<StrictMode>` with zero `useEffect`. | FR-5, AC-5, EC-4 |
| D3 | Unbounded in-memory `transposeChordSheetContent(..., Number.POSITIVE_INFINITY)` for diagram extraction | Prevents near-`50,000`-char natural-to-sharp expansion from desynchronizing displayed chords and visual chord diagrams across Detail and `/play`. | FR-5, AC-4 |
| D4 | Tri-state `detailChordsPanelMode` (`'auto' \| 'open' \| 'closed'`) and `readerFontScale` in `usePreferencesStore` | Synchronizes reading ergonomics across devices and `/settings` while replacing retired feature-local `chordSheetDetail.store.ts`. | FR-3, FR-6 |
| D5 | Discrete `size-9` `"Eliminar"` icon button with `Tooltip` | Prevents accidental destructive taps during live rehearsal/performance while keeping keyboard/AT access clear. | FR-2 |
| D6 | Web Audio enabled on persistent `UsedChordsPanel` & `ChordDiagramModal` (omitted on `ChordPreviewHoverCard`) with ref-callback unmount teardown | Gives musicians reliable click-to-listen audio without ephemeral hover cutoffs or `useEffect`. | FR-3, FR-4 |

## 4. Verification Strategy

- `cd app && pnpm typecheck && pnpm lint`
- `cd app && pnpm exec vitest run --coverage tests/features/chord-sheets/ChordSheetDetailPage.test.tsx tests/features/chord-sheets/chordSheetsAudio.test.tsx`
- `cd app && pnpm build && pnpm check:bundle`
- `cd app && pnpm e2e tests/e2e/chord-sheets.spec.ts tests/e2e/playback-viewer.spec.ts`
