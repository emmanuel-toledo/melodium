# Plan — 005 Chord Sheets List Redesign

## 1. Architecture & Layer Compliance

```text
app/RootLayout (PortalSidebar + compact header + footer)
  └── features/chord-sheets/pages/ChordSheetsListPage
        ├── components/ChordSheetCreateBanner.tsx      # [NEW] Prominent Melodium violet CTA banner-card
        ├── components/ChordSheetToolbar.tsx           # [MODIFY] Full-width search + compact Tonalidad filter (no desktop sort select)
        ├── components/ChordSheetsTable.tsx            # [NEW] Sortable 6-column md+ Table + adaptive < md stacked rows + status announcer
        ├── components/ChordSheetEmptyState.tsx        # [MODIFY] Integrated table empty states (no duplicate create CTA)
        ├── components/DeleteChordSheetDialog.tsx      # [UNCHANGED]
        ├── hooks/useChordSheetFilters.ts              # [MODIFY] 12 column sort modes, updated-desc default, toggleColumnSort
        └── utils/
              ├── chordSheetConstants.ts               # [MODIFY] DEFAULT_SORT='updated-desc', column metadata, table/banner copy
              ├── extractUsedChords.ts                 # [MODIFY] Export lightweight extractUsedChordSymbols(content)
              └── filterAndSortChordSheets.ts          # [MODIFY] 6-column typed sorting, null-last, parse/toggle helpers
shared/
  ├── components/shadcn/ui/table.tsx                   # [NEW] shadcn radix-maia Table primitives
  └── hooks/useMediaQuery.ts                           # [REUSED] md+ (min-width: 768px) switch without useEffect
```

Deleted dead code:
- `app/src/features/chord-sheets/components/ChordSheetCard.tsx` (replaced by `ChordSheetsTable.tsx`, zero remaining imports).

---

## 2. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | Expand list page container to `w-full max-w-[90rem]` with responsive padding | Eliminates excessive side whitespace on wide displays beside `PortalSidebar` without stretching ultrawide tables awkwardly. | FR-1 |
| D2 | Hero Create Banner-Card (`<Link>`) with phrasing `<span>` children and ~`112–128px` height | Delivers strong visual prominence in Melodium's brand violet gradient while keeping search and initial rows above the fold and preserving valid HTML5 semantics. | FR-2 |
| D3 | Lightweight `extractUsedChordSymbols(content)` for row previews | Extracts up to 5 unique written chords without resolving 132 SVG fretboard diagrams per row, protecting `INP < 200ms`. | FR-4, EC-2 |
| D4 | Semantic `<th scope="col" aria-sort>` + inner `<button type="button">` + external `role="status"` | Strictly satisfies `modern-web-guidance: sortable-table` and WCAG 2.2 without verbose `aria-live` chatter on `<table>`. | FR-4, FR-5 |
| D5 | Nulls (`tempo === null`, `key === null`) always sorted last in both `asc` and `desc` | Keeps incomplete rows from crowding the top of numeric/key sorts; compares raw `updatedAt.getTime()`, numeric `tempo`/`capo`, `MUSICAL_KEYS` index, and Spanish `Intl.Collator`. | FR-6, EC-1 |
| D6 | Single-mounted `md+` Table vs `< md` stacked rows via `useMediaQuery('(min-width: 768px)')` | Prevents duplicate DOM controls/buttons in browsers and tests while providing native mobile readability with zero `useEffect`. | FR-8 |
| D7 | Integrated empty-library state without duplicate large CTA button | Avoids competing CTAs since `ChordSheetCreateBanner` already occupies prime real estate directly above. | FR-9 |

---

## 3. Verification Strategy
- `pnpm --dir app typecheck`
- `pnpm --dir app lint`
- `pnpm --dir app exec vitest run --coverage tests/features/chord-sheets/ChordSheetsListPage.test.tsx tests/features/chord-sheets/ChordSheetsTable.test.tsx tests/features/chord-sheets/filterAndSortChordSheets.test.ts tests/features/chord-sheets/extractUsedChords.test.ts`
- `pnpm --dir app build`
- `pnpm --dir app exec playwright test tests/e2e/portal-navigation.spec.ts tests/e2e/chord-sheets.spec.ts`
- Real browser screenshots across desktop light/dark (populated table + sorted column + empty library) and mobile (`375px` stacked rows).
