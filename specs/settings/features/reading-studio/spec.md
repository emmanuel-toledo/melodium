# Spec — Reading, Musical Studio & Playback Viewer Preferences

**Module:** [`settings`](../../module.md)
**Feature:** `reading-studio`
**Status:** Implemented
**Legacy Origin:** `007-configuration` (`FR-5`..`FR-8`, `AC-5`..`AC-7`, `EC-16`, `EC-21`, `EC-23`), `010-chord-sheet-playback-viewer` (`FR-8`, `FR-9`, `AC-2`, `AC-3`, `AC-5`, `AC-9`, `EC-13`)

---

## 1. Overview & Goal

Deliver Section 2 (**Lectura y estudio musical**) of `/settings`, allowing authenticated musicians to configure their reading typography, left-handed guitar diagram orientation, desktop studio panel defaults, and live playback viewer defaults—accompanied by two dedicated, self-contained live visual previews (`SettingsMusicalPreview` and `PlaybackSettingsPreview`) with zero imports from `features/chord-sheets`:

1. **Reading typography & left-handed diagrams:** Shared `readerFontScale` (`88%` · `100%` · `119%` · `138%`) synced 1:1 with Detail & Editor `Lectura`, global **Modo zurdo en diagramas** switch mirroring guitar fretboards (never mirroring Piano), and self-contained **Vista previa en vivo** (`SettingsMusicalPreview`).
2. **Visor de reproducción defaults:** Dedicated subsection configuring `playbackShowChords`, `playbackShowChordDiagrams`, `playbackHighlightEnabled`, and `playbackScrollSpeed` (`1–10`, step `0.5`, default `3` `"Moderado"`, via official `shadcn/ui` `Slider` committing on release) paired with self-contained **Vista previa del visor** (`PlaybackSettingsPreview`).
3. **Tri-state desktop studio panels:** Module-grouped **Paneles del estudio** (`Hojas de acordes`) exposing three independent `'auto' | 'open' | 'closed'` selectors (**Automático** · **Abierto** · **Cerrado**) editable across all viewports (including mobile phones).

## 2. User Stories

- As a musician reading from a music stand, I can pick my default reading text size and see a live ChordPro snippet scale immediately before opening a song.
- As a left-handed guitarist, I can enable **Modo zurdo en diagramas** once in Settings, verify the mirrored `C` major diagram preview, and have every guitar fretboard across Melodium mirror accurately.
- As a musician working across desktop and mobile, I can configure each desktop studio panel (`Panel de acordes en lectura`, `Panel de acordes en el editor`, `Panel de información en el editor`) independently even from my phone.
- As a live performer, I can configure how the full-screen playback viewer opens by default (chords visibility, desktop chord diagrams auto-open, current-line highlight, and default auto-scroll speed) with a dedicated stage preview that clearly separates playback defaults from reading/editor settings.

## 3. Functional Requirements

- **FR-1 (Reading font scale — `readerFontScale`):**
  - Semantic `shadcn/ui` `RadioGroup` (`aria-labelledby` wired via React `useId()`) exposing `sm` (`"88%"`), `md` (`"100%"`, default), `lg` (`"119%"`), `xl` (`"138%"`) from shared `READER_FONT_SCALES`.
  - Updates `usePreferencesStore.setReaderFontScale(scale)` immediately, staying 1:1 synced with `ReaderFontScaleControls` in Detail & Editor `Lectura` and serving as the initial default for `/chord-sheets/:id/play`.
- **FR-2 (Left-handed guitar chord diagrams — `leftHandedChords`):**
  - Accessible `shadcn/ui` `Switch` labeled **"Modo zurdo en diagramas"** (`"Invierte el orden de las cuerdas en los diagramas de guitarra (1ª a 6ª de izquierda a derecha)."`), bound to `usePreferencesStore.setLeftHandedChords`.
  - Strictly mirrors Guitar fretboards across Detail, Editor, `/chord-library`, and Playback Viewer (`PianoChordDiagram` is never mirrored).
- **FR-3 (Self-contained Live Musical Preview — `SettingsMusicalPreview`):**
  - Lives strictly inside `features/settings/components/` importing **zero** modules from `features/chord-sheets`; stays focused strictly on Reading/Studio (`readerFontScale`, `leftHandedChords`, `theme`, `accentColor`):
    - **Chord sheet snippet:** Non-interactive `[Coro]` section pill and two monospace chord-over-lyric pairs (`[C]  [G]` / `"Toca cada canción con claridad"`; `[Am]  [F]` / `"desde cualquier escenario"`) using the exact `rem`/`em` classes matching `ChordSheetReader`.
    - **Live guitar diagram:** Inline `<svg role="img">` of asymmetric `C` major (`x32010`, upright finger numbers `1`, `2`, `3`, explicit `data-left-handed`, Spanish `aria-label` `"Vista previa del acorde C en guitarra, vista para diestros|zurdos"`, and orientation caption `"Diestro (6ª → 1ª)"` / `"Zurdo (1ª → 6ª)"`).
  - Responsive 2-column split on `lg+` (`lg:grid-cols-[1.05fr_0.95fr]`), stacked cleanly below `lg` with contained horizontal scroll and zero page overflow at `320px`.
- **FR-4 (Visor de reproducción subsection & `PlaybackSettingsPreview`):**
  - Rendered beneath the reading controls & `SettingsMusicalPreview` under `<h3>Visor de reproducción</h3>` with helper `"Define cómo se abre el visor a pantalla completa. Los cambios de acordes, diagramas, velocidad y texto durante una sesión no alteran estos valores."`:
    1. `Switch` — **Mostrar acordes al iniciar** (`playbackShowChords`, default `true`).
    2. `Switch` — **Mostrar diagramas de acordes al iniciar** (`playbackShowChordDiagrams`, default `false`; helper clarifies desktop auto-open vs mobile `"Diagramas"` button).
    3. `Switch` — **Resaltar línea actual** (`playbackHighlightEnabled`, default `true`; managed exclusively here, never toggled inside `/play`).
    4. Official `shadcn/ui` `Slider` — **Velocidad predeterminada de desplazamiento** (`playbackScrollSpeed`, `1..10`, step `0.5`, default `3`):
       - Live visual readout during drag via render-time-synchronized `draftSpeed: { baseSpeed: number; value: number } | null` (deterministically cleared during render whenever `disabled` becomes `true` or `playbackScrollSpeed` changes, plus on `onPointerCancel`/Reset/commit, with zero `useEffect` so abandoned drafts never resurrect).
       - Commits a single `setPlaybackScrollSpeed` + polite announcement on `onValueCommit`.
       - Pace descriptors: `1–2.5` `"Lento"`, `3–6.5` `"Moderado"`, `7–10` `"Rápido"`; `aria-valuetext`: `"Velocidad <v> de 10 (<ritmo>)"` bound directly onto `[role="slider"]`.
  - Paired with dedicated self-contained **`PlaybackSettingsPreview`** (`"Vista previa del visor"`, zero imports from `features/chord-sheets`, `lg:grid-cols-[1.05fr_0.95fr]`) reacting live to `playbackShowChords`, `playbackShowChordDiagrams` (rendering a compact visual side column of mini `Em`/`Bm` guitar diagrams honoring `leftHandedChords`, badge `"Con diagramas"`), `playbackHighlightEnabled` (with solid-backed active-row chord pills ensuring WCAG 2.2 AA contrast across all 5 OKLCH palettes in both light and dark modes), `readerFontScale`, `theme`, and `accentColor`.
  - Neither transposition nor viewing-instrument selection is included in `/settings` (both are strictly per-session controls).
- **FR-5 (3 Independent Tri-State Desktop Studio Panel Controls grouped by module):**
  - Rendered beneath **Visor de reproducción** under `<h3>Paneles del estudio</h3>` with helper `"Automático adapta los paneles según el ancho de pantalla. Se aplican al abrir cada estudio en pantallas de escritorio."` (kept visible and editable on mobile `< lg` so users can configure desktop defaults from their phone).
  - Grouped inside **`Hojas de acordes`** (`<h4>Hojas de acordes</h4>` + `"Módulo"` badge, `data-slot="studio-panel-group-chord-sheets"`):
    1. **Panel de acordes en lectura** (`detailChordsPanelMode`, default `'auto'`)
    2. **Panel de acordes en el editor** (`editorLeftPanelMode`, default `'auto'`)
    3. **Panel de información en el editor** (`editorRightPanelMode`, default `'auto'`)
  - Each row renders 3 segmented `RadioGroupItem` options (`"Automático"`, `"Abierto"`, `"Cerrado"`) with zero cross-panel side effects.
  - All controls in Section 2 disable cleanly while `signingOut === true` and emit canonical Spanish `role="status"` announcements.

## 4. Non-Functional Requirements

- **Performance (`Constitution §6`):** Lazy route chunk keeping initial entry bundle `< 200 kB` gzipped; `LCP < 2.5s`, `INP < 200ms`, `CLS < 0.1`; `0ms` live preview updates without cross-feature dependencies.
- **Accessibility (WCAG 2.2 AA):** Native Radix `RadioGroup`, `Switch`, and `Slider` (ARIA props bound directly on `[role="slider"]`, `touch-action: none`, `min-h-10` ergonomics), `≥ 3:1` slider track/focus contrast, `320px` reflow with zero horizontal page overflow, zero `jest-axe` violations.
- **Engineering & Language:** Zero `useEffect`; zero cross-feature imports; Spanish UI copy; coverage `≥ 90%`.

## 5. UI/UX & Canonical Spanish Copy

- **Section:** `"Lectura y estudio musical"` · `"Ajusta cómo se muestran tus hojas de acordes, diagramas de guitarra y paneles de trabajo."`
- **Reading controls:** `"Tamaño de texto en lectura"` (`"88%"`, `"100%"`, `"119%"`, `"138%"`), `"Modo zurdo en diagramas"`, `"Vista previa en vivo"`, `"Diestro (6ª → 1ª)"` / `"Zurdo (1ª → 6ª)"`
- **Panels:** `"Paneles del estudio"`, `"Hojas de acordes"` (`"Módulo"`), `"Automático"` / `"Abierto"` / `"Cerrado"`, `"Panel de acordes en lectura"`, `"Panel de acordes en el editor"`, `"Panel de información en el editor"`
- **Playback subsection:** `"Visor de reproducción"`, `"Mostrar acordes al iniciar"`, `"Mostrar diagramas de acordes al iniciar"`, `"Resaltar línea actual"`, `"Velocidad predeterminada de desplazamiento"` (`"Lento"`, `"Moderado"`, `"Rápido"`), `"Vista previa del visor"` (`"Con diagramas"`)

## 6. Acceptance Criteria

- **AC-1:** Changing reading font scale (`88%–138%`) updates `SettingsMusicalPreview`, `PlaybackSettingsPreview`, and stays 1:1 synced with Detail & Editor `Lectura`.
- **AC-2:** Toggling **Modo zurdo en diagramas** flips `SettingsMusicalPreview`'s `C` major SVG and `PlaybackSettingsPreview`'s mini diagrams, and mirrors every guitar diagram across Melodium (leaving Piano unmirrored).
- **AC-3:** Each of the 3 tri-state desktop studio panel controls updates independently (including on mobile `< lg`), persists across reloads, and stays synchronized with Detail/Editor toggles.
- **AC-4:** All 4 **Visor de reproducción** controls update `PlaybackSettingsPreview` live (leaving `SettingsMusicalPreview` focused strictly on Reading/Studio), label default speed `3` as `"Moderado"`, commit slider values via `onValueCommit` with `[role="slider"]` accessible naming, and sync to Firestore.
- **AC-5:** Controls disable cleanly during `signingOut === true`, emit polite Spanish status announcements, reflow at `320px` with zero horizontal overflow, and pass `jest-axe`.

## 7. Edge Cases

- **EC-1:** Cancelling a speed slider drag (`onPointerCancel`), receiving a remote snapshot, clicking Reset, or signing out clears `draftSpeed` cleanly without `useEffect`.
- **EC-2:** Changing `editorLeftPanelMode` to `'closed'` leaves `editorRightPanelMode` at `'auto'` with zero cross-panel side effects.
- **EC-3:** Narrow `320×640` viewport at `138%` text scale keeps snippet horizontal scroll contained inside the preview card with zero page overflow.

## 8. Test Plan

- **Unit & integration (Vitest):** `tests/features/settings/SettingsPage.test.tsx` covering `readerFontScale` (`88%–138%`), `leftHandedChords` SVG mirroring in `SettingsMusicalPreview` & `PlaybackSettingsPreview`, all 4 **Visor de reproducción** controls (`Slider` `onValueCommit` + `draftSpeed` cancel/reset invalidation + `"Moderado"` pace label at `3`), 3 independent tri-state studio panel selectors, `signingOut` disabled states, and polite announcements (`≥ 90%` coverage).
- **Accessibility (`jest-axe`):** Zero violations across `RadioGroup`, `Switch`, `Slider` (`[role="slider"]` `aria-valuetext`), SVG previews, and `320×640` at `138%` text scale.
- **E2E (Playwright):** `tests/e2e/settings.spec.ts` and `tests/e2e/playback-viewer.spec.ts` verifying cross-module reflection in Detail, Editor, `/chord-library`, and `/play`.

## 9. Out of Scope

- Transposition default, viewing-instrument default, manual Screen Wake Lock toggle, or American vs Latin notation switching.
