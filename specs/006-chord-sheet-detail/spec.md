# Spec 006 — Chord Sheet Detail Live Reading Studio

**Status:** Draft
**Version:** 1.0.0
**Amends / Supersedes:**
- `specs/003-chord-sheets-mvp/spec.md` (`FR-1` Detail studio mode, `FR-10`, `FR-23`, `§5 UI/UX — Detail view`, `§7 Out of Scope`, `AC-2`, `AC-7`, `AC-18`, `EC-39`) — upgrades `/chord-sheets/:chordSheetId` from a narrow static `<pre>` view with global footer and sticky mobile bar into a full-viewport 2-panel Live Reading Studio (`handle: { layoutMode: 'studio' }`) with collapsible left used-chords diagrams panel + `< lg` left `Sheet` drawer, interactive read-only `ChordSheetReader` with hover/click chord diagrams, temporary in-memory transposition (`-11..+11`), persisted `rem`/`em` reading font scaling (`A− / A+`), live musical badges + on-demand `Info` popover, and a discrete `Eliminar` icon action.
- `specs/004-portal-sidebar/spec.md` (`FR-5`, `AC-6`) — extends `handle: { layoutMode: 'studio' }` auto-collapse of `PortalSidebar` to include `/chord-sheets/:id` (Detail) alongside Create and Edit.

## 1. Overview & Goal
Redesign the authenticated **Chord Sheet Detail** screen (`/chord-sheets/:chordSheetId`) as a full-screen, stage-ready **Live Reading Studio** built specifically for musicians performing or practicing from a laptop, tablet, or phone:

1. **Maximum screen real estate (`handle: { layoutMode: 'studio' }`):** Edge-to-edge workspace (`lg:h-dvh lg:overflow-hidden`), omitting the global footer and automatically collapsing `PortalSidebar` to its mini-rail without overwriting the user's saved sidebar preference (zero `useEffect`).
2. **2-panel reading studio (strictly read-only):**
   - **Left collapsible panel (`Acordes en esta hoja`):** Animated collapsible desktop `<aside>` (`lg+`) and left slide-over `Sheet` drawer (`< lg`) rendering only the chords detected in the song (never `"Biblioteca de acordes"`, never `"+ Insertar"`), synced live with temporary transposition, `sheet.capo`, and voicing selection (`< 1/N >`). Cleanly omitted when the sheet has `0` bracketed chords.
   - **Full-width center reading canvas (`ChordSheetReader`):** Read-only monospace hybrid ChordPro view with section styling, interactive chord pills (mouse hover → `ChordPreviewHoverCard`; click/tap/keyboard → `ChordDiagramModal` synced with the chords panel), temporary transposition controls (`-11..+11` + `Restablecer`, never `"Aplicar"`), and persisted reading font scaling (`A− / A+`).
3. **Compact musical header + on-demand `Info` disclosure:** Keeps key performance metadata (`Tonalidad` with live transposed preview, `BPM`, `Capotraste`, `Guitarra`) scannable at a glance, moves creation/edit timestamps and complete read-only details behind an accessible `Info` popover (`content-first-noise-reduction`), and protects `Eliminar` as a discrete icon button with tooltip to prevent accidental live-stage taps.

## 2. User Stories
- As a musician playing live, I open a chord sheet in a full-screen read-only studio that maximizes space for lyrics and chords while keeping the song's key, BPM, and capo immediately visible.
- As a guitarist unsure of a chord fingering mid-rehearsal, I hover (desktop) or tap/click (any device) any chord in the sheet—or open the collapsible **Acordes** panel—to inspect its fretboard diagram reflecting active capo and voicing positions.
- As a singer or guitarist adjusting to another vocal range on the fly, I transpose the sheet temporarily (`-11..+11` semitones) without altering the saved document, seeing chords, key badge (`Em → F#m`), and fretboard diagrams update immediately and reset cleanly on reload or song change.
- As a musician reading from a music stand or tablet at arm's length, I scale the reading text size (`A− / A+`) and have my preferred size remembered across songs.

## 3. Functional Requirements
- **FR-1 (Full-viewport Studio Shell on Detail route):**
  - `/chord-sheets/:chordSheetId` declares `handle: { layoutMode: 'studio' }` in `chordSheets.routes.tsx`.
  - `RootLayout` automatically locks desktop viewport height (`lg:h-dvh lg:overflow-hidden`), omits the global footer, and auto-collapses `PortalSidebar` to its mini-rail per `location.key` (zero `useEffect`).
  - Handles all async states cleanly: accessible loading skeleton (`aria-busy="true"`), neutral `ChordSheetNotFound` on `403`/`404`, and retryable destructive `Alert` (`"No pudimos cargar esta hoja de acordes."`) on transient errors (`0` / `>= 500`).
- **FR-2 (Compact Studio Header with Musical Strip & On-Demand `Info` Popover — `ChordSheetDetailHeader`):**
  - Translucent full-width studio bar (`data-slot="detail-studio-bar"`, with solid fallback under `prefers-reduced-transparency: reduce`).
  - Left cluster:
    - `"Volver a hojas de acordes"` link preserving `fromSearch` from router state (text visible on `xl+`, `sr-only` on smaller viewports).
    - `<h1>` song title (`break-words` safe at `320px`).
    - Scannable musical badges: `Tonalidad` (omitted when `null`; displays `Tonalidad: <Key>` at `0 st` or `<Key> → <TransposedKey>` when transposed), `Guitarra`, `Tempo` (`<N> BPM`, omitted when `null`), and `Capotraste` (`Capotraste: Traste N` or `Capotraste: Sin capo`). *(Amended by Spec `008-piano-instrument` `FR-8`: displays `"Instrumento original: Guitarra|Piano"` with dynamic icon and omits `Capotraste` when `sheet.instrument === 'piano'`.)*
  - Right cluster:
    - `Acordes (N)` toggle button *(rendered only when `usedChords.length > 0`)* exposing `aria-expanded`, `aria-controls` on desktop, and accessible labels `"Ocultar acordes"` / `"Mostrar acordes (N)"`.
    - `Info` button (`aria-label="Información de la hoja de acordes"`) opening an accessible `shadcn` `Popover` (light-dismiss + `Escape`) displaying complete read-only metadata: title, instrument, original key (plus active transposed key if transposed), tempo (`<N> BPM` or `Sin tempo`), capo (`Sin capo` / `Traste N`), detected chord count, creation date (`"Creada el <fecha>"`), and edited timestamp when `updatedAt > createdAt` (`"Editada el <fecha>"` or `"Editada el <fecha>, HH:mm"` on same local calendar day). *(Amended by Spec `008-piano-instrument` `FR-8`: labels instrument as `"Instrumento original"`, omits `Capotraste` for piano sheets, and adds `"Viendo en"` whenever the active viewing instrument differs from the original.)*
    - Compact `"Editar"` link forwarding `navState` to `/chord-sheets/:id/edit`.
    - Discrete `"Eliminar"` icon button (`size-9 rounded-full`, `aria-label="Eliminar"`, `Tooltip` `"Eliminar"`, muted styling shifting to destructive tint only on hover/focus) opening `DeleteChordSheetDialog`.
- **FR-3 (Strictly Read-Only Collapsible Left Chords Panel & Mobile Sheet — `ChordSheetDetailChordsPanel`):**
  - Rendered **only** when `usedChords.length > 0` (completely omitted alongside its toggle when `0` bracketed chords exist).
  - **Desktop (`lg+`):** Animated left pane (`data-slot="detail-left-pane"`, `w-80 xl:w-[21rem]` ↔ `w-0`, `cubic-bezier(0.32, 0.72, 0, 1)`, `inert` + `aria-hidden` when collapsed) containing `<aside id="detail-used-chords-aside" aria-label="Acordes en esta hoja">` and `<UsedChordsPanel variant="studio" />` (zero tabs, zero `"Biblioteca de acordes"`, zero `"+ Insertar"`).
  - **Mobile / tablet (`< lg`):** Left slide-over `<Sheet side="left">` (`data-slot="detail-chords-drawer"`) containing `<UsedChordsPanel variant="drawer" />` triggered from the header's `Acordes (N)` button — eliminating stacked sticky bars (`DetailChordsMobileBar` removed).
  - **Smart breakpoint default & persistence (`useChordSheetDetailStore`):** Defaults to open on `xl+` (`>= 1280px`) and collapsed on `lg` (`1024–1279px`) when `!hasCustomChordsLayout`; manual toggles persist in `localStorage['melodium:chord-sheet-detail-ui']`. Mobile `< lg` always starts closed. *(Amended by Spec `007-configuration` `FR-8`/`FR-12`: upgraded to tri-state `detailChordsPanelMode` (`'auto' | 'open' | 'closed'`), consolidated into shared `usePreferencesStore` under `localStorage['melodium:preferences']` with legacy migration/cleanup, cross-device Firestore sync via `userPreferences/{uid}`, and configurable control in `/settings`.)*
  - Dynamically reflects live `transposeSemitones` (`Vista transpuesta (+N st)` notice), `sheet.capo`, and shared voicing cycling `< 1/N >`. *(Amended by Spec `009-chord-library` `FR-8`: adds click-to-listen Web Audio playback on available chord cards in `UsedChordsPanel`, respecting active Guitarra `capo` sounding pitch and stopping cleanly on transposition, instrument switch, or unmount.)*
- **FR-4 (Read-Only Interactive Center Canvas — `ChordSheetReader`):**
  - Renders `<ChordSheetReader />` directly in read-only mode with **no** `Escritura`/`Lectura` toggle, **no** quick section insertion bar, and **no** editable textarea.
  - Preserves exact monospace alignment for both space-aligned chord lines and inline ChordPro lyrics (`[Em]Me quieren [Bm]agitar`), styled section pills, and contained horizontal scroll on narrow screens without page-level overflow.
- **FR-5 (Hover & Click Chord Diagram Overlays):**
  - Desktop mouse hover (`pointerType === 'mouse'`) on any chord button displays the non-blocking floating `ChordPreviewHoverCard` (showing `Original: <chord>` when transposed, active `capo`, and synced voicing; dismissed on leave, scroll, or `Escape` — WCAG 1.4.13).
  - Click, tap, or keyboard activation (`Enter`/`Space`) opens the centered accessible `ChordDiagramModal` sharing voicing selection `< 1/N >` in lockstep with `ChordSheetDetailChordsPanel`. *(Amended by Spec `009-chord-library` `FR-8`: adds click-to-listen Web Audio playback inside `ChordDiagramModal` when `definition !== null`, stopping cleanly on modal close, while keeping `ChordPreviewHoverCard` pure hover-only.)*
- **FR-6 (Temporary In-Memory Transposition `-11..+11`):**
  - Rendered inside `ChordSheetDetailToolbar` directly above `ChordSheetReader`. *(Amended by Spec `008-piano-instrument` `FR-6`/`FR-7`: `ChordSheetDetailToolbar` also hosts `ReadingInstrumentSwitcher` (`Guitarra` | `Piano`); viewing a Guitar sheet with `capo > 0` in Piano adapts displayed chords and key to real sounding pitch with `"Adaptado al tono real (capo N)"` and composes `-11..+11` semitone transposition on top.)*
  - Controls: `Bajar un semitono`, offset readout (`0 st`, `+2 st`, `-3 st`), `Subir un semitono`, transposed key preview (`Em → F#m` when `sheet.key !== null` and offset `!== 0`), and `Restablecer` (only when offset `!== 0`).
  - **Strictly non-destructive:** Never renders `"Aplicar transposición"`, never mutates Firestore, never touches the URL, and resets cleanly to `0 st` on reload or when navigating to another song (`key={sheet.id}`, zero `useEffect`).
  - When the sheet has `0` bracketed chords, disables `−`/`+` and displays `"Sin acordes para transponer"`.
- **FR-7 (Persisted Reading Font Scale `A− / A+`):**
  - `ChordSheetDetailToolbar` provides a `role="group" aria-label="Tamaño del texto"` control with `Reducir tamaño del texto` (`A−`), percentage button (`88%` / `100%` / `119%` / `138%`, clickable to reset to `100%` when not default), and `Aumentar tamaño del texto` (`A+`).
  - Uses relative `rem` sizes with unitless `line-height` on `ChordSheetReader` (`sm: 0.875rem`, `md: 1rem`, `lg: 1.1875rem`, `xl: 1.375rem`) and `em`-relative chord chips and section pills so OS/browser text scaling composes cleanly (`<meta name="text-scale" content="scale" />` in `app/index.html`, never setting root `font-size`).
  - Persists across songs, reloads, and the Editor's `Lectura` view (`003 FR-24`) via `useChordSheetDetailStore` (`localStorage['melodium:chord-sheet-detail-ui']`), recovering safely from corrupt storage. *(Amended by Spec `007-configuration` `FR-5`/`FR-12`: font-scale constants promoted to `shared/constants/preferences.ts` and persisted in shared `usePreferencesStore` under `localStorage['melodium:preferences']` with legacy migration/cleanup, live preview in `/settings`, and cross-device Firestore sync via `userPreferences/{uid}`.)*
- **FR-8 (Polite Live Status Announcements):**
  - A single visually hidden `<p role="status" aria-atomic="true" className="sr-only">` updated from button click events (zero `useEffect`) announces transposition shifts and text scale changes in Spanish.
- **FR-9 (Permanent Delete & Filter-Preserving Back Navigation):**
  - Retains the confirmation `DeleteChordSheetDialog`, Spanish success/error toasts, cache invalidation, and redirect to `backToListUrl` (preserving `fromSearch`) unchanged from `003-chord-sheets-mvp`.

## 4. Non-Functional Requirements
- **Accessibility (WCAG 2.2 AA):** Proper landmarks, `Popover`/`Dialog`/`Sheet` keyboard & `Escape` dismissal, `44px` touch ergonomics where appropriate, `rem`/`em` typography scaling without clipping or fixed text container heights, `prefers-reduced-motion` and `prefers-reduced-transparency` compliance, and zero `jest-axe` violations on desktop and mobile.
- **Performance & Engineering (Constitution §3):** Zero `useEffect`, zero cross-feature imports, obsolete `DetailChordsMobileBar.tsx` removed, initial JS `< 200 kB` gzipped, unit coverage ≥ 90%.

## 5. Acceptance Criteria
- **AC-1:** `/chord-sheets/:id` renders in `layoutMode: 'studio'` (no global footer, `PortalSidebar` auto-collapsed to mini-rail, full viewport width/height on desktop) with a compact studio header displaying `← Volver`, `<h1>` title, musical badges (`Tonalidad` / `BPM` omitted when `null`, `Guitarra`, `Capotraste`), `Acordes (N)` toggle, `Info` popover button, `Editar`, and discrete `Eliminar` icon button.
- **AC-2:** Opening the `Info` popover displays complete read-only sheet details including creation date and same-day/other-day edited timestamp, and closes via outside click or `Escape`.
- **AC-3:** Center canvas renders read-only `ChordSheetReader` with styled sections and interactive chords (no Write/Read switch, no textarea, no `"Aplicar transposición"`).
- **AC-4:** Hovering a chord on desktop shows `ChordPreviewHoverCard` (dismissed on leave/scroll/`Escape`); clicking/tapping opens `ChordDiagramModal` whose `< 1/N >` voicing selection stays synchronized with the left chords panel.
- **AC-5:** Transposing `-11..+11` updates chords in `ChordSheetReader`, the header key badge (`Em → F#m`), the left chords panel (`Vista transpuesta`), hovercard (`Original: X`), and modal; clicking `Restablecer`, reloading, or navigating to another song resets to `0 st` without modifying Firestore.
- **AC-6:** Clicking `A+` / `A−` scales reading typography across `sm`/`md`/`lg`/`xl` using `rem`/`em`, persists across reloads, and resets to `100%` cleanly without clipping or horizontal page overflow at `320px`.
- **AC-7:** On `xl+` with chords, the left read-only `Acordes en esta hoja` panel starts open, animates smoothly on collapse/expand (`inert` + `aria-hidden`), widens the center canvas edge-to-edge, persists in `localStorage`, and never shows `"Biblioteca"` or `"Insertar"`. On `< lg`, `Acordes (N)` opens a left slide-over `Sheet` drawer with zero horizontal overflow at `320px`. Sheets with `0` chords omit panel, drawer, and toggle cleanly.
- **AC-8:** Clicking the discrete `Eliminar` icon opens `DeleteChordSheetDialog`, deletes on confirmation, shows Spanish toast, and returns to `/chord-sheets` preserving `fromSearch`; `Editar` forwards `fromSearch`; loading, `403`/`404`, and `503` retry states work cleanly.
- **AC-9:** Zero `useEffect`, zero `jest-axe` violations, `pnpm typecheck`, `pnpm lint`, `pnpm test:coverage` (≥ 90%), `pnpm build`, and full `pnpm e2e` pass 100%.

## 6. Edge Cases
- **EC-1:** Sheet with `0` bracketed chords → omits `Acordes (N)` toggle, left panel, and mobile drawer; disables transposition `−`/`+` with `"Sin acordes para transponer"`.
- **EC-2:** Sheet with `key: null` and `tempo: null` → omits `Tonalidad` and `BPM` badges from header strip; `Info` popover shows `"Sin tonalidad"` and `"Sin tempo"`; transposing still updates chords and sidebar without crashing on null key preview.
- **EC-3:** Sheet with `capo > 0` + active transposition `+2 st` → chord diagrams resolve transposed chord shape first, then apply `capo` clamp/transposed sound (`Suena como ...`).
- **EC-4:** Navigating directly between two different songs (`/chord-sheets/a` → `/chord-sheets/b`) → `key={sheet.id}` resets `transposeSemitones`, `voicingBySymbol`, and overlays cleanly while preserving persisted `readerFontScale` and desktop `chordsPanelOpen`.
- **EC-5:** Corrupt or invalid JSON in `localStorage['melodium:chord-sheet-detail-ui']` → falls back cleanly to `{ chordsPanelOpen: true, hasCustomChordsLayout: false, readerFontScale: 'md' }` without throwing. *(Amended by Spec `007-configuration` `FR-12`/`EC-14`: applies equivalently to `localStorage['melodium:preferences']`, `SecurityError`/`QuotaExceededError`, and legacy key migration.)*
- **EC-6:** Font scale set to `xl` (`1.375rem`) on `320×640` viewport with long song titles and wide space-aligned chord lines → title wraps cleanly, lyrics wrap cleanly, space-aligned chord lines scroll internally inside `ChordSheetReader`, and page-level horizontal overflow remains `false`.
- **EC-7:** `prefers-reduced-motion: reduce` and `prefers-reduced-transparency: reduce` → transitions and backdrop blurs degrade cleanly without hiding content.
- **EC-8:** Pressing `Escape` while `ChordPreviewHoverCard` is open dismisses hovercard; pressing `Escape` inside `Info` popover, `ChordDiagramModal`, or mobile chords `Sheet` closes the active overlay cleanly.
