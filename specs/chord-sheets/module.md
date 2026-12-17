# Module — `chord-sheets` (Guitar & Piano Chord Sheets)

## 1. Overview & Purpose

The `chord-sheets` module (`app/src/features/chord-sheets/`) is Melodium's core musical composition module. It delivers strictly owner-isolated authoring, browsing, filtering, sorting, live studio reading, intelligent chord/key assistants, and full-screen stage playback for **Guitarra** and **Piano** chord sheets backed by Cloud Firestore.

## 2. Boundaries & Dependencies

- **Layer:** `features` (`app → features → shared`).
- **Public API (`app/src/features/chord-sheets/index.ts`):**
  - Exports **only** `{ chordSheetsRoutes }` (consumed by `app/src/routes/protected.router.tsx`).
  - All internal services, queries, mutations, hooks, utilities, and components stay strictly private.
- **Allowed imports:** `@/shared/*` (`session.store`, `preferences.store`, `constants/preferences`, `constants/instruments`, `types/music.type`, `interfaces/chordDiagram.interface`, `instruments`, `chordTheory`, `chordCatalog`, `chordAudio`, `useChordAudio`, `useMediaQuery`, `cn`, `firebase/firestore`, `firestoreErrors`, `ApiError`, `RouteErrorBoundary`, `InstrumentIcon`, `ChordDiagramCard`, SVG diagrams, `shadcn/ui`) and external libraries (`react-router-dom`, `react-hook-form`, `@hookform/resolvers/zod`, `zod`, `@tanstack/react-query`, `nuqs`, `firebase/firestore` inside `apis/services/` only, `lucide-react`, `sonner`).
- **Forbidden:** Zero cross-feature imports (`auth`, `home`, `chord-library`, `settings`); zero React effects (`useEffect`, `useLayoutEffect`, `useInsertionEffect`, `useEffectEvent`).

## 3. Route Tree & Shell Modes (`routes/chordSheets.routes.tsx`)

All 5 pages are lazy-loaded under `<RequireAuth />`, `RouteErrorBoundary` (mounted on `chordSheets.routes.tsx`), and `ChordSheetsLayout` (owning `<Suspense>`, `<Outlet />`, and zero-`useEffect` orphaned playback-handoff pruning):

| Path | Page | `handle` | Layout |
| :--- | :--- | :--- | :--- |
| `/chord-sheets` | `ChordSheetsListPage` | *(default)* | Portal shell, `max-w-[90rem]`, global footer |
| `/chord-sheets/new` | `ChordSheetCreatePage` | `{ layoutMode: 'studio' }` | Full-width 3-panel studio, auto-collapsed sidebar, no footer |
| `/chord-sheets/:chordSheetId` | `ChordSheetDetailPage` | `{ layoutMode: 'studio' }` | Full-width 2-panel Live Reading Studio, auto-collapsed sidebar, no footer |
| `/chord-sheets/:chordSheetId/edit` | `ChordSheetEditPage` | `{ layoutMode: 'studio' }` | Full-width 3-panel studio, auto-collapsed sidebar, no footer |
| `/chord-sheets/:chordSheetId/play` | `ChordSheetPlaybackPage` | `{ layoutMode: 'playback', hideSidebar: true, hideHeader: true }` | Full-viewport `h-dvh` stage teleprompter, no sidebar/header/footer |

## 4. Domain Data Model & Firestore Security Rules

### 4.1 Unified Firestore Collection: `compositions/{compositionId}`
Documents live in `compositions` discriminated by immutable `type: 'chord-sheet'` so future composition modules aggregate without schema migration. Exact **10 fields**:

| Field | Type & Constraints | Mutability |
| :--- | :--- | :--- |
| `type` | `'chord-sheet'` | Immutable after create |
| `authorId` | `string` (`request.auth.uid`) | Immutable after create |
| `name` | `string` trimmed, `1–120` chars, non-blank (`data.name == data.name.trim()`), single-line without `\n`, `\r`, or `\t`; duplicate names allowed | Mutable |
| `instrument` | `'guitar' \| 'piano'` (default `'guitar'`; defensive hydration fallback to `'guitar'`) | Mutable |
| `key` | `MusicalKey \| null` (24 canonical sharp keys `C..B`, `Cm..Bm`, or `null`) | Mutable |
| `tempo` | `number \| null` (integer `20–300` BPM, or `null`) | Mutable |
| `capo` | `number` (integer `0–12` when `instrument === 'guitar'`; strictly `0` when `instrument === 'piano'`) | Mutable |
| `content` | `string` (`\r\n?` → `\n` normalized for both `\r\n` and standalone `\r`, no raw `\r`, `1–50,000` chars, non-blank; **never strips leading spaces**) | Mutable |
| `createdAt` | Firestore `Timestamp` (`serverTimestamp() == request.time`) | Immutable after create |
| `updatedAt` | Firestore `Timestamp` (`serverTimestamp() == request.time`) | Updated on every write |

### 4.2 Audited `5/5` Firestore Security Rules (`firestore.rules`)
- Default-deny root (`match /{document=**}`).
- `read` (`get` + `list`): `request.auth != null && resource.data.authorId == request.auth.uid`.
- `create`: `request.auth != null && request.resource.data.authorId == request.auth.uid`, exact 10-field `hasAll` + `hasOnly`, shared `isValidChordSheet(request.resource.data)` (enforcing `.size()` bounds **before** `trim()` and RE2 `(?s)` `matches()`, `isValidInstrument`, `isValidCapoForInstrument`, `!data.name.matches('(?s).*[\\n\\r\\t].*')`, and `!data.content.matches('(?s).*\\r.*')`), `createdAt == request.time && updatedAt == request.time`.
- `update`: `request.auth != null && resource.data.authorId == request.auth.uid && resource.data.type == 'chord-sheet'`, immutable guards (`authorId`, `type`, `createdAt`), identical `isValidChordSheet(request.resource.data)`, `updatedAt == request.time`.
- `delete`: `request.auth != null && resource.data.authorId == request.auth.uid && resource.data.type == 'chord-sheet'`.

### 4.3 Data Layer, Non-Enumerable Errors & Permanent Delete
- `apis/services/chordSheet.service.ts`: Owner-scoped list (`where('authorId', '==', authorId)` + `where('type', '==', 'chord-sheet')`), single-doc verification (`snap.exists() && data.type === 'chord-sheet' && data.authorId === authorId`), `snap.data({ serverTimestamps: 'estimate' })` pending-timestamp safety, defensive hydration (`instrument` validated against `INSTRUMENT_IDS` defaulting to `'guitar'`, `key` validated against `MUSICAL_KEYS` else `null`, `tempo` validated via `sanitizeTempo` as integer `20..300` else `null`, `capo` validated via `sanitizeCapo` as integer `0..12` for Guitar falling back to `0` on out-of-range/non-integer values and coerced to `0` for Piano), and `mapFirestoreError` normalization.
- `apis/queries/chordSheet.queries.ts`: User-scoped `chordSheetKeys` (`['chord-sheets', 'list' | 'detail', authorId, ...]`), gated by `enabled: Boolean(authorId)`.
- `apis/mutations/chordSheet.mutations.ts`: `useCreateChordSheet`, `useUpdateChordSheet`, `useDeleteChordSheet` with targeted cache invalidation/removal (zero toasts inside mutation hooks per `react-data`).
- **Non-enumerable `403`/`404` (`ChordSheetNotFound.tsx`):** Missing IDs, wrong-`type` docs, and unauthorized other-user IDs render the exact same neutral Spanish view (`"No encontramos esta hoja de acordes o no tienes permiso para verla."`); transient errors (`0` / `>= 500`) render a retryable error `Alert`.
- **Permanent delete (`DeleteChordSheetDialog.tsx`):** Shared across List and Detail (`"¿Eliminar «<Nombre>»?"`, pending `"Eliminando…"`, toast `"Hoja de acordes eliminada."`).

## 5. Module-Internal Shared Contracts

- **Bracketed chord & section syntax (`detectMusicalKey.ts`, `chordSheetContent.ts`, `extractUsedChords.ts`):**
  - Chords recognized exclusively inside square brackets `[Am]`, `[D/F#]`, `[Bb]` (case-sensitive American notation `A–G`, no inner whitespace, matching `isValidChordToken`), both on chord lines and inline within lyrics (`[Em]Me quieren [Bm]agitar`); section markers `[Intro]`, `[Verso]`, `[Coro]` ignored by chord extraction and transposition.
  - All transposition outputs canonical `#` notation via `transposeChordSheetContent` and `transposeMusicalKey`.
- **Viewing-instrument & Guitar-capo → Piano real-pitch adaptation (`computeReadingInstrumentState` in `chordSheetContent.ts`):**
  - Shared by Detail, Editor `Lectura`, and Playback Viewer:
    - `capoSemitoneShift = originalInstrument === 'guitar' && originalCapo > 0 ? originalCapo % 12 : 0`
    - `isCapoAdaptedToPiano = hasChords && originalInstrument === 'guitar' && capoSemitoneShift > 0 && viewInstrument === 'piano'`
    - `effectiveDiagramCapo = originalInstrument === 'guitar' && viewInstrument === 'guitar' ? originalCapo : 0`
    - `totalDisplaySemitones = hasChords ? capoAdaptationSemitones + transposeSemitones : 0`
    - Suppresses redundant key shift arrows (`Am → Am`) whenever `effectivePitchShiftMod12 === 0`.
- **Shared internal components:**
  - `components/chords/`: `ChordSheetReader`, `UsedChordsPanel`, `ChordDiagramModal`, `ChordPreviewHoverCard`, `ReaderFontScaleControls`, `ReadingInstrumentSwitcher`.
  - `components/common/`: `ChordSheetNotFound`, `DeleteChordSheetDialog`.
- **Navigation & handoff contracts:**
  - `fromSearch` forwarded via React Router state between List ↔ Detail ↔ Edit ↔ Playback so back links restore active filters.
  - `utils/playbackDetailHandoff.ts`: `<StrictMode>`-safe ephemeral in-memory handoff restoring temporary `transposeSemitones` and `viewInstrument` on direct `/play` → Detail return without surviving `F5` reload, pruned automatically in `ChordSheetsLayout` and `ChordSheetPlaybackPage` unmount when navigating elsewhere.

## 6. Features Index

| Feature | Summary | Status |
| :--- | :--- | :--- |
| [`list`](./features/list/spec.md) | `/chord-sheets` wide library table (`md+`), mobile stacked rows, create banner, URL-synced search/instrument/key filters, 12-mode column sorting, quick actions. | Implemented |
| [`editor`](./features/editor/spec.md) | `/chord-sheets/new` & `/chord-sheets/:id/edit` 3-panel collapsible studio, Write/Read modes, chord panels with insert & audio, Guitar→Piano capo conversion, transposition, unsaved guard. | Implemented |
| [`key-detection`](./features/key-detection/spec.md) | Automatic client-side opt-in musical key detection (`detectMusicalKey`, `KeyDetectionBanner`, `KeyDetectionDialog`). | Implemented |
| [`unbracketed-chords-detection`](./features/unbracketed-chords-detection/spec.md) | Lyric-safe unbracketed chord-line detection, 1-click `[Chord]` wrapping with 8s guarded Undo, smart `"Ignorar"`, and atomic submit dialog chain. | Implemented |
| [`detail`](./features/detail/spec.md) | `/chord-sheets/:chordSheetId` 2-panel Live Reading Studio, musical header + `Info` popover, interactive `ChordSheetReader`, hover/click diagrams + audio, temporary transposition, viewing switcher, `A−/A+`. | Implemented |
| [`playback-viewer`](./features/playback-viewer/spec.md) | `/chord-sheets/:chordSheetId/play` full-viewport stage teleprompter, rAF auto-scroll with inertia-safe manual handoff, silent chord diagrams, live transposition & instrument switcher, Wake Lock, Fullscreen. | Implemented |
