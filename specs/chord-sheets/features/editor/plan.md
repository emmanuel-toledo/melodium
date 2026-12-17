# Plan — Chord Sheet Studio Editor (Create & Edit)

**Module:** [`chord-sheets`](../../module.md)
**Feature:** `editor`
**Spec:** [`spec.md`](./spec.md)

---

## 1. Architecture & Boundaries

- Strictly inside `app/src/features/chord-sheets/` (`app → features/chord-sheets → shared`), consuming shared chord engine, diagrams, audio (`@/shared/utils/chordCatalog`, `@/shared/hooks/useChordAudio`, `@/shared/components/ui/*`), `usePreferencesStore`, `useMediaQuery`, and `shadcn/ui` primitives.
- Zero React effects (`useEffect`, `useLayoutEffect`, `useInsertionEffect`, `useEffectEvent`): Edit hydration uses keyed `<ChordSheetForm key={chordSheet.id} />`, panel/drawer responsiveness uses `useMediaQuery`, audio teardown uses React 19 ref callbacks, and unsaved navigation uses `useBlocker` + `useBeforeUnload`.
- `ChordSheetContentEditor` and `ChordSheetReader` stay decoupled from chord catalogs/modals, communicating strictly via callback props.

## 2. File Layout

### Pages, Forms & Editor Components (`app/src/features/chord-sheets/`)
- `pages/ChordSheetCreatePage.tsx` — `/chord-sheets/new` create mutation, synchronous post-save blocker bypass, toast, and redirect to Detail.
- `pages/ChordSheetEditPage.tsx` — `/chord-sheets/:chordSheetId/edit` query, loading 3-panel skeleton, neutral `ChordSheetNotFound`, retryable transient error `Alert`, keyed `<ChordSheetForm key={chordSheet.id} />`, update mutation, and concurrent-delete `404` handling.
- `components/editor/ChordSheetForm.tsx` — Master 3-panel studio orchestrator (RHF + Zod `<Controller>` inputs, `usePreferencesStore` tri-state panels, `< lg` dual `Sheet` drawers, auto-open on metadata validation errors, ref-merged cursor insertion, `useChordAudio` unmount cleanup, `GuitarToPianoCapoDialog`, `ApplyTranspositionDialog`, `UnsavedChangesDialog`, and atomic 3-stage submit chain).
- `components/editor/ChordSheetEditorHeader.tsx` — Fixed studio top bar (back link, live `<h1>`, collapsed metadata HUD, paired `Acordes` + `Información` toggles, `Cancelar`, submit).
- `components/editor/ChordSheetMetadataPanel.tsx` — Single-mounted RHF `<Controller>` inspector (`Nombre`, `Instrumento original`, `Tonalidad` + inline `KeyDetectionBanner`, `Tempo (BPM)`, conditional `Capotraste`).
- `components/editor/ChordSheetsSidebar.tsx` — Left tabbed WAI-ARIA `tablist` (`En esta hoja` | `Biblioteca`) + `< lg` `Sheet side="left"`.
- `components/editor/ChordLibraryPanel.tsx` — Instrument-scoped local chord browser (`24`-card batching, `grid-cols-2` guitar / `grid-cols-1` piano, click-to-insert, click-to-listen audio).
- `components/editor/ChordSheetContentEditor.tsx` — Decoupled Write (`<Textarea />` + 7 quick section buttons) & Read (`ChordSheetReader` + `ReadingInstrumentSwitcher` + transposition bar + `ReaderFontScaleControls`) canvas.
- `components/editor/GuitarToPianoCapoDialog.tsx` — Accessible 3-action Guitar-with-capo → Piano `AlertDialog`.
- `components/editor/ApplyTranspositionDialog.tsx` — Explicit apply & submit-time pending transposition `AlertDialog`.
- `components/editor/UnsavedChangesDialog.tsx` — Dirty navigation blocker `AlertDialog`.

### Shared Internal Components, Hooks & Schemas (`app/src/features/chord-sheets/`)
- `components/chords/{ChordSheetReader,UsedChordsPanel,ChordPreviewHoverCard,ChordDiagramModal,ReaderFontScaleControls,ReadingInstrumentSwitcher}.tsx`
- `hooks/useUnsavedChanges.ts` — React Router v7 `useBlocker` (with synchronous `allowNavigationRef` + `!isAuthenticated` release) + `useBeforeUnload`.
- `types/chordSheet.type.ts`, `types/chordSheet.form.type.ts`, `interfaces/chordSheet.interface.ts`
- `utils/{chordSheet.schema,chordSheetConstants,chordSheetContent,extractUsedChords}.ts`
- `apis/{services/chordSheet.service,mutations/chordSheet.mutations}.ts`

### Tests (`app/tests/`)
- `app/tests/features/chord-sheets/{ChordSheetCreatePage,ChordSheetEditPage,useUnsavedChanges,chordSheetsAudio}.test.tsx`
- `app/tests/features/chord-sheets/{chordSheet.schema,chordSheet.service,chordSheet.queries,chordSheet.mutations,chordSheetContent,extractUsedChords}.test.ts`
- `app/tests/features/chord-sheets/components/editor/{ChordSheetForm,ChordSheetContentEditor,ChordSheetsSidebar,GuitarToPianoCapoDialog}.test.tsx`
- `app/tests/rules/firestore.rules.test.ts`
- `app/tests/e2e/chord-sheets.spec.ts`

## 3. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | Single `<ChordSheetForm />` keyed on `chordSheet.id` in Edit mode | Guarantees identical validation, studio layout, and chord tools across Create/Edit while hydrating Edit cleanly with zero `useEffect`. | FR-2 |
| D2 | Edge-to-edge `layoutMode: 'studio'` + animated CSS panel tracks (`inert` + `aria-hidden`) + single-mounted `<Controller>` metadata via `useMediaQuery` | Eliminates duplicate DOM IDs, preserves entered metadata across collapse/expand and viewport resizes, auto-opens on metadata errors, and avoids double page scrollbars. | FR-1, AC-1, AC-3 |
| D3 | Tri-state `editorLeftPanelMode` & `editorRightPanelMode` (`'auto' \| 'open' \| 'closed'`) in `usePreferencesStore` | Independently syncs desktop panel preferences across devices with zero hidden `hasCustom*` flags or cross-panel side effects. | FR-1 |
| D4 | `<Input type="text" inputMode="numeric" />` for BPM + `'none'` Radix `<Select>` sentinel + leading-space-preserving `\r\n` normalization | Prevents browser silent-empty `"12e"` bug, prevents Radix empty-string crash, and preserves line-1 chord-over-lyric alignment. | FR-2, EC-1 |
| D5 | Event-driven `handleInstrumentChange` + `GuitarToPianoCapoDialog` | Intercepts Guitar→Piano before mutating RHF state so Cancel leaves form state and `isDirty` untouched with zero rollback `useEffect`. | FR-4, AC-5 |
| D6 | Decoupled `ChordSheetContentEditor` / `ChordSheetReader` + parent-owned `ChordPreviewHoverCard` & `ChordDiagramModal` sharing `voicingBySymbol` | Reuses reader cleanly across Editor and Detail, mounts 1 hovercard/modal at a time (`INP < 200ms`), and keeps voicing choices synchronized across sidebar and overlays. | FR-5, AC-6 |
| D7 | `useUnsavedChanges` with synchronous `allowNavigationRef` bypass and `!isAuthenticated` release | Eliminates React 19 batched `reset()` vs `navigate()` race condition after Create and allows `RequireAuth` redirects on external session expiry. | FR-6, AC-7 |
| D8 | Atomic 3-stage submit dialog chain (`UnbracketedChords → ApplyTransposition → KeyDetection`) gated by `!unsaved.isBlocked` | Prevents dialog stacking and ensures cancelling at any stage leaves `content`, `key`, and `transposeSemitones` completely unmutated. | FR-7 |

## 4. Verification Strategy

- `cd app && pnpm typecheck && pnpm lint`
- `cd app && pnpm exec vitest run --coverage tests/features/chord-sheets/ChordSheetCreatePage.test.tsx tests/features/chord-sheets/ChordSheetEditPage.test.tsx tests/features/chord-sheets/components/editor/ChordSheetForm.test.tsx tests/features/chord-sheets/components/editor/ChordSheetContentEditor.test.tsx tests/features/chord-sheets/components/editor/ChordSheetsSidebar.test.tsx tests/features/chord-sheets/components/editor/GuitarToPianoCapoDialog.test.tsx tests/features/chord-sheets/chordSheet.schema.test.ts tests/features/chord-sheets/chordSheetContent.test.ts tests/features/chord-sheets/useUnsavedChanges.test.tsx tests/features/chord-sheets/chordSheetsAudio.test.tsx`
- `cd app && pnpm test:rules` (`5/5` audited `firestore.rules`)
- `cd app && pnpm build`
- `cd app && pnpm e2e tests/e2e/chord-sheets.spec.ts`
