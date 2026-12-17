# Plan — Chord Detail Modal, Theory & Cross-Instrument Comparison

**Module:** [`chord-library`](../../module.md)
**Feature:** `chord-detail-comparison`
**Spec:** [`spec.md`](./spec.md)

---

## 1. Architecture & Boundaries

- Lives strictly inside `app/src/features/chord-library/`, consuming shared `@/shared/*` (`INSTRUMENT_LIST`, `getChordTheoryInfo`, `resolveChordDiagram`, `getVoicingStorageKey`, `useChordAudio`, `usePreferencesStore`, `GuitarChordDiagram`, `PianoChordDiagram`, `InstrumentIcon`, `dialog.tsx`, `switch.tsx`) with zero cross-feature imports and zero `useEffect`.

## 2. File Layout

### Modal & Comparison Components (`app/src/features/chord-library/`)
- `hooks/useChordLibraryFilters.ts` — Manages `?chord=` via React Router `navigate({ pathname, search }, { replace: false, preventScrollReset: true })` with `pushedFromState` (`{ fromKey, chord }`) choosing `navigate(-1)` for in-session pushes vs `navigate(..., { replace: true, preventScrollReset: true })` for external deep-links.
- `components/ChordDetailDialog.tsx` — Sticky-header `shadcn/ui` `Dialog` (`max-w-3xl lg:max-w-4xl`), keyed inner body (`${instrument}:${displaySymbol}`), flat-preserving title/Spanish name, local view switcher (`INSTRUMENT_LIST` + `Comparar`), contextual `Modo zurdo` switch on Guitarra with independent modal-scoped `modalLeftHandedAnnouncement` live region (`aria-atomic="true"`), simultaneous all-voicings grid with strictly non-nested sibling selection and strum/arpeggio audio `<button>`s, inner ref-callback `stopChordAudio()` cleanup covering browser Back `POP`, and `prevChordKey`-tracked `returnFocusToRef` / `<main id="main-content">` focus restoration.
- `components/ChordTheoryStrip.tsx` — Canonical `#` note chips (root & slash-bass degree/external badges) + musical interval formula strip.
- `components/ChordInstrumentComparison.tsx` — Dynamic multi-instrument comparison grid driven by `INSTRUMENT_LIST`, synchronized with `voicingByKey`, with per-instrument `< 1/N >` cycler and strum/arpeggio audio.

### Tests (`app/tests/`)
- `app/tests/features/chord-library/ChordDetailDialog.test.tsx`
- `app/tests/features/chord-library/ChordLibraryPage.test.tsx`
- `app/tests/e2e/chord-library.spec.ts`

## 3. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | `pushedFromState`-verified `navigate(-1)` vs `navigate(..., { replace: true, preventScrollReset: true })` paired with `RootLayout` `${pathnameVisitId}:${location.key}` | Prevents ghost modal reopens, keeps Back→Forward navigation safely inside Melodium, preserves exact grid scroll offset, and keeps deep-link visitors inside Melodium. | FR-1, AC-5, EC-2 |
| D2 | Keyed modal body `${instrument}:${displaySymbol}` + inner React 19 ref-callback `stopChordAudio()` | Resets local view tab cleanly across chord switches and guarantees audio stops on browser Back `POP` unmount with zero `useEffect`. | FR-2, FR-6 |
| D3 | Strictly non-nested sibling `<button>` controls inside every voicing tile (`"Usar"`/`"Activa"` + `"Escuchar"` + `"Arpegio"`) + deterministic `playId` | Eliminates `nested-interactive` accessibility violations and keeps active voicing selection and `"Detener"` states unambiguously synchronized without redundant header audio buttons. | FR-4, AC-2 |
| D4 | Contextual `Modo zurdo` switch inside modal whenever `supportsLeftHanded === true` is visible | Lets users arriving from Piano inspect and flip Guitar orientation in `Guitarra` or `Comparar` tab directly. | FR-2, AC-4 |

## 4. Verification Strategy

- `cd app && pnpm typecheck && pnpm lint`
- `cd app && pnpm exec vitest run --coverage tests/features/chord-library/ChordDetailDialog.test.tsx`
- `cd app && pnpm build`
- `cd app && pnpm e2e tests/e2e/chord-library.spec.ts`
