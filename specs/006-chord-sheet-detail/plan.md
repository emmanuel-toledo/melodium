# Plan — 006 Chord Sheet Detail Live Reading Studio

## 1. Architecture & Boundaries
- Strictly `app → features → shared`; zero cross-feature imports; zero React effects (`useEffect`, `useLayoutEffect`, `useInsertionEffect`, `useEffectEvent`).
- Reuses existing decoupled components from `features/chord-sheets/components/`:
  - `ChordSheetReader` (extended cleanly with optional `fontScale` + `emptyMessage`)
  - `ChordPreviewHoverCard`
  - `ChordDiagramModal`
  - `UsedChordsPanel`
  - `DeleteChordSheetDialog`
  - `ChordSheetNotFound`
- Adds `shadcn/ui` `Popover` in `app/src/shared/components/shadcn/ui/popover.tsx` (zero new npm dependencies).
- Adds feature-scoped Zustand store `useChordSheetDetailStore` (`melodium:chord-sheet-detail-ui`) for persisted panel visibility and `A− / A+` font scale.
- Removes obsolete `DetailChordsMobileBar.tsx` cleanly.

## 2. File Layout
- `app/index.html` — add `<meta name="text-scale" content="scale" />`
- `app/src/index.css` — update reduced-transparency selector to `[data-slot='detail-studio-bar']`
- `app/src/shared/components/shadcn/ui/popover.tsx` — [NEW] `shadcn` `Popover` primitive
- `app/src/features/chord-sheets/routes/chordSheets.routes.tsx` — add `handle: { layoutMode: 'studio' }` on `:chordSheetId`
- `app/src/features/chord-sheets/types/chordSheet.type.ts` — add `ChordSheetReaderFontScale`
- `app/src/features/chord-sheets/utils/chordSheetConstants.ts` — add font scale definitions & detail studio copy
- `app/src/features/chord-sheets/stores/chordSheetDetail.store.ts` — [NEW] persisted Detail Studio UI store
- `app/src/features/chord-sheets/components/ChordSheetReader.tsx` — add optional `fontScale` (`rem`/`em`) & `emptyMessage`
- `app/src/features/chord-sheets/components/ChordSheetDetailHeader.tsx` — [NEW] compact musical studio bar + `Info` popover + discrete `Eliminar`
- `app/src/features/chord-sheets/components/ChordSheetDetailChordsPanel.tsx` — [NEW] collapsible left read-only `UsedChordsPanel` + `< lg` left `Sheet`
- `app/src/features/chord-sheets/components/ChordSheetDetailToolbar.tsx` — [NEW] temporary transposition (`-11..+11`) + persisted `A− / A+` controls + `role="status"`
- `app/src/features/chord-sheets/pages/ChordSheetDetailPage.tsx` — compose 2-panel Live Reading Studio (`key={sheet.id}`)
- `app/src/features/chord-sheets/components/DetailChordsMobileBar.tsx` — [DELETE]

## 3. Key Technical Decisions
| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | Opt `:chordSheetId` into `handle: { layoutMode: 'studio' }` | Reuses `RootLayout`'s zero-`useEffect` `PortalSidebar` auto-collapse, `lg:h-dvh`, and footer omission for maximum reading space. | FR-1, AC-1 |
| D2 | 2-panel studio + header musical badges + on-demand `Info` popover | Frees ~320px horizontal space vs 3-panel form layout while keeping key/BPM/capo always scannable and dates one click away (`content-first-noise-reduction`). | FR-2, AC-2 |
| D3 | Left `Sheet` drawer on `< lg` replacing `DetailChordsMobileBar` | Prevents stacking multiple sticky bars over lyrics on small phones and mirrors editor spatial ergonomics. | FR-3, AC-7 |
| D4 | Temporary transposition in local keyed state (`key={sheet.id}`) | Strictly non-destructive, resets cleanly on song change or reload with zero `useEffect` and zero Firestore writes. | FR-6, AC-5, EC-4 |
| D5 | `rem` scale steps + `em` chord/section scaling + `<meta name="text-scale" content="scale" />` | Honors OS/browser text scaling and WCAG 1.4.4 / 1.4.12 without clipping or fixed text heights (`typography`, `respect-os-text-scale`). | FR-7, AC-6, EC-6 |
| D6 | Discrete `size-9` icon `Eliminar` button with `Tooltip` | Prevents accidental destructive taps during live performance while keeping `aria-label="Eliminar"` clear for keyboard/AT users. | FR-2, AC-8 |
