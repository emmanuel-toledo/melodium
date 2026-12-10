# Spec 007 — Platform Configuration

**Status:** Implemented
**Version:** 1.1.1
**Amends / Supersedes:**
- `specs/004-portal-sidebar/spec.md` (`FR-3`, `AC-2`, `AC-4`, `EC-3`) — graduates **Configuración** in the bottom-anchored sidebar list from an upcoming toast-trigger button (`"Pronto"` badge) into an active `<NavLink to="/settings">` route link, removing empty `PORTAL_BOTTOM_UPCOMING_ITEMS`.
- `specs/001-login-mvp/spec.md` (`FR-8`, `FR-9`, `§8 Theme Toggle`) — preserves `ThemeToggle` in the global `RootLayout` header as a quick shortcut, unifies its accessible labels to `"sistema"` / `"modo día"` / `"modo noche"`, migrates persistence to `usePreferencesStore` (`localStorage['melodium:preferences']`, with one-time legacy migration), and syncs authenticated changes to Cloud Firestore. *(`§5 UI/UX` official Melodium violet branding on `/login` is explicitly preserved intact.)*
- `specs/002-home-mvp/spec.md` (`FR-6`) — tokenizes the **Hojas de acordes** Hero card gradient (`HomeModuleCard`) via `var(--brand-gradient)` so it harmonizes with the authenticated user's chosen accent color while preserving constant white text contrast (`≥ 7.8:1`).
- `specs/005-chord-sheets-list/spec.md` (`FR-2`) — tokenizes the Create Banner-Card gradient and CTA pill ink (`ChordSheetCreateBanner`) via `var(--brand-gradient)` and `var(--brand-gradient-ink)` so it harmonizes with all 5 curated accent palettes.
- `specs/003-chord-sheets-mvp/spec.md` (`FR-18`, `FR-20`, `FR-22`) — extends `GuitarChordDiagram` (and `ChordDiagramCard`) with the global `leftHandedChords` orientation preference, upgrades editor desktop panel defaults to two independent tri-state modes (`editorLeftPanelMode`, `editorRightPanelMode`: `'auto' | 'open' | 'closed'`), and consolidates persistence into `usePreferencesStore`.
- `specs/006-chord-sheet-detail/spec.md` (`FR-3`, `FR-7`, `EC-5`) — upgrades detail desktop chords panel default to tri-state `detailChordsPanelMode` (`'auto' | 'open' | 'closed'`), promotes reading font scale constants (`ReaderFontScale`, `READER_FONT_SCALES`, `DEFAULT_READER_FONT_SCALE`) to `shared`, and consolidates persistence into `usePreferencesStore` with Firestore cross-device sync.

## 1. Overview & Goal

Deliver Melodium's dedicated **Configuración** (`/settings`) screen as a clean, stacked-sections workspace where authenticated musicians personalize platform appearance, musical reading/studio ergonomics, and session management—with every preference synchronized in real time across devices via Cloud Firestore (`userPreferences/{uid}`) and cached locally for zero-flash first paint.

Specifically, this specification delivers:

1. **Apariencia (Theme Preview Cards + Curated OKLCH Accent Colors):**
   - Visual representative preview cards for **Sistema**, **Modo día**, and **Modo noche** inside an accessible `RadioGroup`, dynamically reflecting the active accent color and displaying the true OS theme (`systemTheme`) under **Sistema**, while remaining bidirectionally synchronized with the persistent top-bar `ThemeToggle` quick shortcut.
   - Five musician-inspired OKLCH creative accent palettes (**Violeta Estudio** default, **Índigo Eléctrico**, **Esmeralda Acústica**, **Ámbar Vintage**, **Coral Escenario**) with mathematically verified WCAG 2.2 AA contrast in both light and dark modes (including tinted pills and sidebar primary tokens), zero-FOUC pre-paint application via `app/index.html`, harmonized brand gradient tokens across authenticated portal surfaces (`HomeModuleCard`, `ChordSheetCreateBanner`), and official Melodium violet preserved on `/login`.
2. **Lectura y estudio musical (Typography Scale + Left-Handed Diagrams + Live Musical Preview + Tri-State Studio Panels):**
   - Persisted reading font scale (`88%` · `100%` · `119%` · `138%`) synced 1:1 with the `A− / A+` controls in Chord Sheet Detail and Editor Read views.
   - Global **Modo zurdo en diagramas** toggle mirroring every guitar fretboard SVG horizontally (`1ª` high `e` on left → `6ª` low `E` on right) while keeping finger numerals, fret labels, and capo clamp labels upright and readable.
   - Self-contained **Vista previa en vivo** displaying both a live-scaled ChordPro verse snippet (`[Coro]`, `[C]`, `[G]`, `[Am]`, `[F]`) and a live `C` major (`x32010`) SVG chord diagram reacting instantaneously to theme, accent color, font scale, and left-handed mode.
   - Three independent tri-state desktop studio panel selectors (**Automático** · **Abierto** · **Cerrado**) for **Panel de acordes en lectura**, **Panel de acordes en el editor**, and **Panel de información en el editor**, preserving `lg`/`xl+` responsive adaptation cleanly with zero hidden flags.
3. **Cuenta y restablecimiento:**
   - Connected Google account summary card (`AccountAvatar`, display name, email, `"Cuenta de Google"` badge, `"Cerrar sesión"`).
   - Confirmation-guarded **"Restablecer preferencias"** flow (`AlertDialog`) restoring all 7 synced preferences to defaults across all devices with accessible focus handoff, without affecting saved chord sheets or device-local sidebar state. *(Amended by Spec `010-chord-sheet-playback-viewer` `FR-9`: expanded to 11 synced preferences including playback viewer defaults: chords, chord diagrams, scroll speed, and highlight.)*
4. **Zero-`useEffect` Cross-Device Firestore Synchronization:**
   - Real-time `onSnapshot` + optimistic field-level `updateDoc` / full `setDoc` queue wired in `app/src/app/bootstrap.ts` via `initPreferencesSync()` (mirroring `initAuthSession()`), backed by least-privilege audited `5/5` Firestore Security Rules on `userPreferences/{userId}` (`allow delete: if false`), lazy Firestore code-splitting (zero `/login` bundle impact), persisted `pendingFields` reload recovery, and strict multi-account isolation on shared browsers.

## 2. User Stories

- As an authenticated musician, I can open **Configuración** from the bottom of the portal sidebar to personalize Melodium without hunting across different screens.
- As a musician rehearsing in bright studios or dimly lit venues, I can choose **Sistema**, **Modo día**, or **Modo noche** using clear visual preview cards—or flip themes quickly from the top-bar `ThemeToggle`—and see my choice stay synced across my laptop, tablet, and phone.
- As a musician who wants Melodium to feel personal and inspiring, I can pick from curated creative accent colors and immediately see the authenticated portal harmonize with accessible contrast in both light and dark modes.
- As a musician reading chord sheets from a music stand, I can configure my default reading text size and see a live musical preview scale in real time before opening a song.
- As a left-handed guitarist, I can enable **Modo zurdo en diagramas** once in Settings and see every guitar chord diagram across the reader, hovercards, modals, and chord library mirrored accurately for my fretboard orientation.
- As a musician working across devices, I can configure each desktop studio panel independently (**Automático**, **Abierto**, or **Cerrado**) even from my phone, and have those preferences follow my account.
- As an authenticated user, I can inspect my connected Google account, sign out cleanly, or reset all my preferences to their defaults with confirmation while knowing my chord sheets remain untouched.

## 3. Functional Requirements

- **FR-1 (Protected `/settings` route, lazy feature layout, stacked-sections container & sync status):**
  - Register a protected feature route `/settings` in `app/src/routes/protected.router.tsx` under `RequireAuth`.
  - Expose `settingsRoutes` from `app/src/features/settings/routes/settings.routes.tsx` with lazy-loaded `SettingsLayout` (owning `<Suspense>` and `<Outlet />`), `errorElement: <RouteErrorBoundary />`, and lazy-loaded `SettingsPage` at index.
  - Renders inside the standard authenticated `RootLayout` portal shell (preserving `PortalSidebar`, compact `h-14` top bar with sidebar toggle and `ThemeToggle`, skip link, zero-`useEffect` scroll-to-top + focus-to-`<main>`, and global `<footer>`). Does **not** declare `layoutMode: 'studio'`.
  - Page content sits inside a clean editorial container (`mx-auto flex w-full max-w-4xl flex-col gap-10 px-4 py-8 sm:py-10`) structured as three clearly separated stacked sections: **Apariencia**, **Lectura y estudio musical**, and **Cuenta y restablecimiento**.
  - Displays a single `<h1>Configuración</h1>`, descriptive subtitle (`"Personaliza la apariencia, la lectura musical y tu cuenta. Tus preferencias se sincronizan entre tus dispositivos."`), and `SettingsSyncBadge` rendering all 5 `syncStatus` states cleanly:
    - `'idle'`: renders nothing.
    - `'loading'`: muted pill with `<Spinner aria-hidden="true" />` + `"Cargando preferencias…"` (controls remain interactive immediately using cached local values; local edits made during `'loading'` are protected by `pendingFields` per `FR-12`).
    - `'saving'`: subtle pill with `<Spinner aria-hidden="true" />` + `"Guardando…"`.
    - `'synced'`: subtle pill with `<Check aria-hidden="true" />` + `"Sincronizado"`.
    - `'error'`: subtle destructive pill `"Sin sincronizar"` paired with an accessible `"Reintentar"` button invoking `requestRetrySync()` (disabled while `signingOut === true`).

- **FR-2 (PortalSidebar graduation of Configuración & Spec 004 amendment):**
  - Update `app/src/app/constants/navigation.ts` and `app/src/app/layouts/PortalSidebar.tsx`:
    - Introduce `PORTAL_BOTTOM_NAV_LINKS` containing **Configuración** (`id: 'settings'`, `label: 'Configuración'`, `to: '/settings'`, `end: false`, `icon: Settings`).
    - Delete empty `PORTAL_BOTTOM_UPCOMING_ITEMS` (and remove its render loop from `PortalSidebar.tsx` along with the obsolete `portal-nav-settings` toast config and `"Pronto"` badge for Configuración).
    - Render **Configuración** in the bottom-anchored list (`data-slot="portal-sidebar-bottom-list"`, `mt-auto`) using `SidebarNavLinkRow` (`<NavLink to="/settings">`) with `aria-current="page"` active styling, desktop mini-rail tooltip `"Configuración"`, mobile drawer auto-close on navigation, and `signingOut` disabled handling.
    - Keep **Setlists** unchanged in `PORTAL_PRIMARY_UPCOMING_ITEMS` (`"Pronto"` badge + `portal-nav-setlists` Sonner toast).
  - Amend `specs/004-portal-sidebar/spec.md` (`FR-3`, `AC-2`, `AC-4`, `EC-3`) in lockstep.

- **FR-3 (Apariencia — Theme selector with 3 visual representative preview cards & `ThemeToggle` sync):**
  - Under `<section aria-labelledby="settings-appearance-heading">`, render a semantic `shadcn` `RadioGroup` (`aria-labelledby="settings-theme-label"`) presenting 3 representative visual preview cards in a responsive grid (`grid-cols-1 sm:grid-cols-3 gap-4`):
    1. **Sistema** (`value="system"`): split light/dark mini-mockup of Melodium's shell (left half light surface, right half dark surface) + `Monitor` icon + `"Sistema"` title + live OS subtext derived strictly from **`systemTheme`** (never `resolvedTheme`): `"Sigue a tu dispositivo · Actualmente: Modo día"` when `systemTheme === 'light'` or `"Sigue a tu dispositivo · Actualmente: Modo noche"` when `systemTheme === 'dark'`.
    2. **Modo día** (`value="light"`): crisp light mini-mockup (light sidebar rail, header bar, card surface, primary-tinted chord pills) + `Sun` icon + `"Modo día"` title + `"Interfaz clara de alto contraste"`.
    3. **Modo noche** (`value="dark"`): deep charcoal mini-mockup (dark sidebar rail, elevated card surface, luminous accent chord pills) + `Moon` icon + `"Modo noche"` title + `"Ideal para ensayos y poca luz"`.
  - **Accessible DOM pattern (zero `nested-interactive`):** Each option renders Radix `RadioGroupItem` directly as the full-card `<button role="radio">` containing phrasing elements only (`<span>` title, `<span>` subtitle, `aria-hidden="true"` mini-mockup and icons), referenced via `aria-labelledby` (title) and `aria-describedby` (subtitle), with `:focus-visible` ring on the full card perimeter.
  - Mini-mockups are purely decorative (`aria-hidden="true"`) and dynamically tint their accent highlights with the currently active `accentColor`.
  - Selected card conveys state without relying solely on color (WCAG 1.4.1): `border-primary ring-2 ring-primary/25`, crisp check badge (`Check` icon), and `aria-checked="true"`.
  - Keyboard operable with standard WAI-ARIA `radiogroup` roving tabindex (`Tab` enters group, Arrow keys move/select).
  - Include helper line beneath the cards: `"También puedes alternar el tema rápidamente desde la barra superior."`
  - **Bidirectional `ThemeToggle` sync & unified vocabulary:** `ThemeToggle` remains mounted in `RootLayout`'s top header (both public `/login` and authenticated portal views), reads/writes `usePreferencesStore`, unifies its accessible labels to `"sistema"`, `"modo día"`, and `"modo noche"` (`aria-label="Cambiar tema. Actual: modo día. Siguiente: modo noche"`), and emits a polite store announcement when clicked.

- **FR-4 (Apariencia — 5 curated OKLCH creative accent color palettes, AA contrast & anti-FOUC):**
  - Below the theme cards inside **Apariencia**, render an accessible `shadcn` `RadioGroup` (`aria-labelledby="settings-accent-label"`) with 5 curated musician-inspired accent options (`grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3`), each rendering `RadioGroupItem` directly as a `<button role="radio">` (`min-h-11` touch target, swatch dot `aria-hidden="true"`, Spanish label, and visible `Check` icon when active — WCAG 1.4.1):
    1. `violet` — **Violeta Estudio** *(default — preserves Melodium's existing vibrant violet)*
    2. `indigo` — **Índigo Eléctrico**
    3. `emerald` — **Esmeralda Acústica**
    4. `amber` — **Ámbar Vintage**
    5. `coral` — **Coral Escenario**
  - Define light (`:root[data-accent="..."]`) and dark (`.dark[data-accent="..."]`) CSS custom properties in `app/src/index.css` for all 14 accent-dependent tokens: `--primary`, `--primary-foreground`, `--accent`, `--accent-foreground`, `--ring`, `--sidebar`, `--sidebar-primary`, `--sidebar-primary-foreground`, `--sidebar-accent`, `--sidebar-border`, `--sidebar-ring`, `--page-ambient-glow`, `--brand-gradient`, and `--brand-gradient-ink`.
  - Every light and dark combination MUST satisfy WCAG 2.2 AA contrast in sRGB (`≥ 4.5:1` for `--primary-foreground` on `--primary`, `--sidebar-primary-foreground` on `--sidebar-primary`, `--accent-foreground` on `--accent`, `--primary` text on `--background`/`--card`, and `--primary` text on tinted `bg-primary/14` / `dark:bg-primary/22` chord/section pills; `≥ 7:1` for white text on `--brand-gradient` and `--brand-gradient-ink` on white; `≥ 3:1` for UI focus rings).
  - **Specificity guard (`prefers-contrast: more`):** Place `@media (prefers-contrast: more)` **after** all `[data-accent]` blocks and target `:root, :root[data-accent]` and `.dark, .dark[data-accent]` so `--page-ambient-glow: none` always wins regardless of active accent.
  - **Authenticated portal brand harmonization vs `/login` preservation:**
    - Tokenize `HomeModuleCard.tsx` (`var(--brand-gradient)`) and `ChordSheetCreateBanner.tsx` (`var(--brand-gradient)` + `var(--brand-gradient-ink)`), amending `specs/002-home-mvp/spec.md` (`FR-6`) and `specs/005-chord-sheets-list/spec.md` (`FR-2`) in lockstep.
    - Keep `LoginPage.tsx` in Melodium's official **Violeta Estudio** branding (`Spec 001 §5` preserved intact); while unauthenticated, `initPreferencesDom()` applies `data-accent="violet"`.
  - **Anti-FOUC & dynamic mobile `theme-color` (`app/index.html` + `initPreferencesDom`):**
    - Replace the dual `media="(prefers-color-scheme: ...)"` `<meta name="theme-color">` tags with a single `<meta name="theme-color" content="#ffffff" />` kept dynamically synced (`#ffffff` for light, `#171717` for dark) in both `app/index.html`'s inline pre-paint script and `initPreferencesDom()` so mobile browser chrome matches the active theme even when overriding the OS.
    - Inline pre-paint script reads `localStorage['melodium:preferences']` (falling back to legacy `localStorage['theme']`), applies `.dark`, `colorScheme`, and `<meta name="theme-color">` before first paint, and applies the saved non-violet `data-accent` ONLY when `window.location.pathname !== '/login'` and `ownerUid !== null` (zero FOUC on authenticated reload, zero accent leak on `/login`).

- **FR-5 (Lectura y estudio musical — Reading font scale synchronized with Detail & Editor):**
  - Promote `ReaderFontScale`, `READER_FONT_SCALES`, and `DEFAULT_READER_FONT_SCALE` into `app/src/shared/constants/preferences.ts` as the single source of truth shared by `shared/stores/preferences.store.ts`, `features/settings`, and `features/chord-sheets` (zero duplicated scale tables).
  - Under `<section aria-labelledby="settings-studio-heading">`, provide a semantic `shadcn` `RadioGroup` (`aria-labelledby="settings-font-scale-label"`) exposing the 4 reading scales: `sm` (`"88%"`), `md` (`"100%"`, default), `lg` (`"119%"`), `xl` (`"138%"`).
  - Selecting a scale updates `usePreferencesStore.setReaderFontScale(scale)` immediately, staying 1:1 synchronized with `ReaderFontScaleControls` (`A− / % / A+`) in `ChordSheetDetailPage` and `ChordSheetForm`'s Read view, and syncing to Firestore via partial `updateDoc`. *(Amended by Spec `010-chord-sheet-playback-viewer` `FR-8`/`FR-9`: adds a **Visor de reproducción** subsection inside **Lectura y estudio musical** exposing `playbackShowChords`, `playbackShowChordDiagrams` (`false` default — auto-opens desktop side panel; mobile drawer remains accessible from `"Diagramas"`), `playbackScrollSpeed` (`1–10`, step `0.5`, default `3`, powered by `shadcn/ui` `Slider`), and `playbackHighlightEnabled`, paired with a dedicated self-contained `PlaybackSettingsPreview`; `/chord-sheets/:id/play` derives from these defaults and `readerFontScale` until overridden in session.)*

- **FR-6 (Lectura y estudio musical — Left-handed guitar chord diagrams across the platform):**
  - Provide an accessible `shadcn` `Switch` labeled **"Modo zurdo en diagramas"** with description `"Invierte el orden de las cuerdas en los diagramas de guitarra (1ª a 6ª de izquierda a derecha)."`.
  - Toggling updates `usePreferencesStore.setLeftHandedChords(next)` immediately and syncs to Firestore.
  - Extend BOTH `GuitarChordDiagramProps` (`GuitarChordDiagram.tsx`) and `ChordDiagramCardProps` (`ChordDiagramCard.tsx`) with optional `leftHanded?: boolean` (`ChordDiagramCard` defaults to `usePreferencesStore((state) => state.leftHandedChords)` when the prop is omitted, passing the resolved boolean to `GuitarChordDiagram`):
    - String horizontal coordinates mirror cleanly: `visualCol = leftHanded ? 5 - stringIndex : stringIndex`, moving Low `E6` (thickest `1.45px` gauge) to the rightmost column (`col 5`) and High `e1` (thinnest `0.85px` gauge) to the leftmost column (`col 0`).
    - Open (`○`) and muted (`×`) string markers, individual finger dots, and barre endpoints all use the mirrored X coordinate.
    - Barre `<rect>` bounds use `Math.min(xStart, xEnd) - dotRadius` and `Math.max(xStart, xEnd) + dotRadius` so full and partial barres always render with strictly positive width when `fromString` and `toString` swap sides.
    - Text glyphs — finger numerals (`1–4`), Spanish left fret label (`"Tr. N"`), and branded Capo bar (`"Capo N"`) — remain **upright and unmirrored** (never CSS `scaleX(-1)`).
    - `<svg role="img">` appends `", vista para zurdos"` to the end of its Spanish `aria-label` when `leftHanded === true` and exposes `data-left-handed="true" | "false"`.
  - Automatically applies to **every** chord diagram in Melodium: `UsedChordsPanel` (Detail & Editor), `ChordLibraryPanel` (Editor), `ChordPreviewHoverCard` (hover preview), and `ChordDiagramModal` (click/tap modal). *(Clarified by Spec `008-piano-instrument` `FR-3`: applies strictly to guitar fretboard diagrams; `PianoChordDiagram` is never mirrored. Amended by Spec `009-chord-library` `FR-3`/`FR-7`: also applies across `/chord-library` and `ChordDetailDialog`, which expose a contextual bidirectional **Modo zurdo** quick toggle whenever Guitarra is active; `SettingsMusicalPreview.tsx` in `FR-7` remains self-contained.)*

- **FR-7 (Lectura y estudio musical — Self-contained Live Musical Preview):**
  - Inside the **Lectura y estudio musical** section, pair the font scale and left-handed controls alongside a self-contained **Vista previa en vivo** card (`SettingsMusicalPreview.tsx` inside `features/settings/components/`, importing **zero** modules from `features/chord-sheets`):
    - **Chord sheet snippet preview:** Renders a sample `[Coro]` section pill and two monospace chord-over-lyric pairs using non-interactive styled `<span>` chord chips (`[C]`, `[G]` above `"Toca cada canción con claridad"`; `[Am]`, `[F]` above `"desde cualquier escenario"`) styled with the exact `rem`/`em` typography classes matching `ChordSheetReader` (`sm: 0.875rem`, `md: 1rem`, `lg: 1.1875rem`, `xl: 1.375rem`), reacting instantaneously to `readerFontScale`, `theme`, and `accentColor`. *(Clarified by Spec `010-chord-sheet-playback-viewer` `FR-9`: `SettingsMusicalPreview` stays strictly focused on Reading/Studio, while playback chord visibility and line highlighting are previewed inside the dedicated `PlaybackSettingsPreview` card.)*
    - **Live guitar diagram preview:** Renders a crisp inline `<svg role="img">` of the asymmetric **`C` major** open chord (`frets: [-1, 3, 2, 0, 1, 0]`, `fingers: [0, 3, 2, 0, 1, 0]`) with `×`/`○` markers, tapered strings, upright finger numbers `1`, `2`, `3`, explicit `data-left-handed="true" | "false"`, descriptive Spanish `aria-label` (`"Vista previa del acorde C en guitarra, vista para diestros"` / `"...vista para zurdos"`), and visible orientation badge: `"Diestro (6ª → 1ª)"` or `"Zurdo (1ª → 6ª)"`.
  - Responsive layout: 2-column split on desktop (`lg:grid-cols-[1.15fr_0.85fr]`) and stacked cleanly on mobile/tablet (`< lg`) with contained horizontal scroll inside the snippet and zero page-level horizontal overflow at `320px`.

- **FR-8 (Lectura y estudio musical — 3 Independent Tri-State Desktop Studio Panel Controls grouped by module):**
  - Below the reading preview card, render an extensible module-grouped list under subheading `<h3>Paneles del estudio</h3>` with helper text `"Automático adapta los paneles según el ancho de pantalla. Se aplican al abrir cada estudio en pantallas de escritorio."` (kept **visible and editable on mobile `< lg`** so musicians can configure desktop studio defaults from their phone and sync them).
  - Group the 3 chord-sheet panel rows inside a clearly labeled **`Hojas de acordes`** module block (`<h4>Hojas de acordes</h4>` + `SixteenthNotes` icon + `"Módulo"` badge, `data-slot="studio-panel-group-chord-sheets"`), establishing a clean structure for future Melodium modules:
    1. **Panel de acordes en lectura** (`detailChordsPanelMode`: `'auto' | 'open' | 'closed'`, default `'auto'`) — `"Panel lateral «Acordes en esta hoja» al consultar una hoja de acordes."`
    2. **Panel de acordes en el editor** (`editorLeftPanelMode`: `'auto' | 'open' | 'closed'`, default `'auto'`) — `"Herramientas y biblioteca de acordes al crear o editar una hoja de acordes."`
    3. **Panel de información en el editor** (`editorRightPanelMode`: `'auto' | 'open' | 'closed'`, default `'auto'`) — `"Datos musicales (tonalidad, BPM y capotraste) en el editor de hojas de acordes."`
  - Each row presents 3 segmented `RadioGroupItem` choices: **`Automático`** (`'auto'`), **`Abierto`** (`'open'`), **`Cerrado`** (`'closed'`).
  - **Zero hidden flags & zero cross-panel side effects:**
    - `ChordSheetDetailPage` resolves: `desktopChordsOpen = detailChordsPanelMode === 'auto' ? isWideDesktop : detailChordsPanelMode === 'open'`. Toggling inside Detail sets `detailChordsPanelMode` directly to `'open'` or `'closed'`.
    - `ChordSheetForm` resolves independently per panel:
      - `desktopLeftOpen = editorLeftPanelMode === 'auto' ? (isWideDesktop ? true : mode === 'edit') : editorLeftPanelMode === 'open'`.
      - `desktopRightOpen = editorRightPanelMode === 'auto' ? (isWideDesktop ? true : mode === 'create') : editorRightPanelMode === 'open'`.
      - Toggling Left panel ONLY updates `editorLeftPanelMode`; toggling Right panel ONLY updates `editorRightPanelMode`.
  - Mobile/tablet `< lg` drawers continue to start closed regardless of desktop panel defaults (preserving Specs `003` and `006`).

- **FR-9 (Cuenta y restablecimiento — Connected Google Account Card):**
  - Under `<section aria-labelledby="settings-account-heading">` (`<h2 ref={accountHeadingRef} id="settings-account-heading" tabIndex={-1}>Cuenta y restablecimiento</h2>`), render a connected account card powered by `useSessionStore` (`profile`, `signingOut`, `requestLogout`) and shared `AccountAvatar` (`size="md"`) + `resolveAccountName`:
    - Displays avatar (or initials/icon fallback), truncated display name (fallback `"Músico"`), optional trimmed email, `"Cuenta de Google"` outline badge, and `"Cerrar sesión"` / `"Cerrando sesión…"` button.
    - While `signingOut === true`, disables sign-out, preference controls, retry button, reset button, and any open `ResetPreferencesDialog` actions cleanly. If `signOutUser()` fails (`auth-logout-error`) and `signingOut` returns to `false`, all controls re-enable cleanly.

- **FR-10 (Cuenta y restablecimiento — Reset Preferences with Accessible Focus Handoff & Unified Offline Feedback):**
  - Render a bordered **Restablecer preferencias** action card below the account card:
    - Explanation: `"Vuelve el tema, el color de acento, el tamaño de lectura, el modo zurdo y los paneles del estudio a sus valores originales. Tus hojas de acordes no se verán afectadas."`
    - Action button `"Restablecer preferencias"`: natively `disabled` when `isDefaultPreferences(state)` is `true` (comparing strictly the **7 visible synced fields** — zero hidden flags, displaying muted helper `"Ya estás usando los valores predeterminados"`) or while `signingOut === true`. *(Amended by Spec `010-chord-sheet-playback-viewer` `FR-9`: expanded to all **11 visible synced fields**, including `playbackShowChords`, `playbackShowChordDiagrams`, `playbackScrollSpeed`, and `playbackHighlightEnabled`, with updated reset dialog copy.)*
  - Activating `"Restablecer preferencias"` opens an accessible `shadcn` `AlertDialog` (`ResetPreferencesDialog`):
    - Title: `"¿Restablecer tus preferencias?"`
    - Description: `"Se restaurarán el tema (Sistema), el color de acento (Violeta Estudio), el tamaño de texto (100%), el modo zurdo (desactivado) y los paneles del estudio (Automático) en todos tus dispositivos. Tus hojas de acordes permanecerán intactas."`
    - Actions: `"Cancelar"` and `"Sí, restablecer"` (both disabled if `signingOut === true`).
  - **Accessible focus handoff (WCAG 2.4.3, zero `useEffect`):**
    - On `"Cancelar"` or `Escape`, dialog closes without mutating state and restores focus naturally to the `"Restablecer preferencias"` trigger button.
    - On `"Sí, restablecer"`, `AlertDialogContent`'s `onCloseAutoFocus` prevents default focus restoration onto the now-disabled trigger and moves focus directly to `<h2 id="settings-account-heading" tabIndex={-1}>Cuenta y restablecimiento</h2>`.
  - **Reset execution & unified toast feedback:**
    - Confirming calls `resetPreferences()` (applying all 7 defaults locally in `0ms`) and awaits the Firestore reset flush via `resetAndSyncPreferences()`:
      - If Firestore sync succeeds → displays single Spanish Sonner toast `"Preferencias restablecidas."` (`id: 'settings-reset-success'`).
      - If offline / Firestore write fails → local defaults remain active, `syncStatus` becomes `'error'`, and displays a **single** combined toast `"Preferencias restablecidas en este dispositivo. Se sincronizarán al recuperar conexión."` (`id: 'settings-reset-offline'`) — **never** firing contradictory success + error toasts simultaneously.
  - **Scope boundary:** Never touches Firestore `compositions` and never modifies device-local `useSidebarStore` (`melodium:sidebar-ui`).

- **FR-11 (Firestore `userPreferences/{userId}` Data Contract & Least-Privilege Audited Security Rules):**
  - Persist user preferences in Cloud Firestore at deterministic path `userPreferences/{userId}` where `userId == request.auth.uid` (1 document per user, O(1) direct `getDoc`/`setDoc`/`updateDoc`, zero composite indexes).
  - Exact **8-field** schema:
    - `theme`: `'system' | 'light' | 'dark'` (default `'system'`)
    - `accentColor`: `'violet' | 'indigo' | 'emerald' | 'amber' | 'coral'` (default `'violet'`)
    - `readerFontScale`: `'sm' | 'md' | 'lg' | 'xl'` (default `'md'`)
    - `leftHandedChords`: `boolean` (default `false`)
    - `detailChordsPanelMode`: `'auto' | 'open' | 'closed'` (default `'auto'`)
    - `editorLeftPanelMode`: `'auto' | 'open' | 'closed'` (default `'auto'`)
    - `editorRightPanelMode`: `'auto' | 'open' | 'closed'` (default `'auto'`)
    - `updatedAt`: `Timestamp` (`serverTimestamp()` matching `request.time`)
    *(Amended by Spec `010-chord-sheet-playback-viewer` `FR-9`: expanded to **12 fields** by adding `playbackShowChords: boolean` (default `true`), `playbackShowChordDiagrams: boolean` (default `false`), `playbackScrollSpeed: number` (`1..10`, `0.5` step, default `3`), and `playbackHighlightEnabled: boolean` (default `true`), with identical `hasAll`/`hasOnly` rules validation on `create`/`update` and automatic full-`setDoc` backfill in `initPreferencesSync` for pre-existing 8-field and 11-field documents.)*
  - Security Rules in `firestore.rules` MUST enforce:
    - `isOwner(userId)` (`request.auth != null && request.auth.uid == userId`) on `get`, `create`, and `update`.
    - `allow list: if false;` to block collection listing and UID enumeration.
    - **`allow delete: if false;`** (strict least-privilege; Reset writes defaults via `setDoc`, preventing accidental deletion or `localStorage` resurrection loops).
    - Identical `isValidUserPreferences(request.resource.data)` validator on BOTH `create` and `update` checking `hasAll` + `hasOnly` of the exact 8 fields, closed enum membership for all 6 string enums, strict `is bool` for `leftHandedChords`, and `updatedAt is timestamp && updatedAt == request.time`. *(Note: on partial `updateDoc`, Firestore populates `request.resource.data` with the merged post-update document, so field-level updates pass full 8-field validation seamlessly.)*
    - `allow get: if isOwner(userId)` permits reading an owned non-existent document so first-time hydration resolves cleanly with `snap.exists() === false` instead of `permission-denied`.
  - Security rules MUST score **5/5 (Secure)** against the `firebase-security-rules-auditor` checklist and be verified by red-team unit tests in `app/tests/rules/firestore.rules.test.ts`.

- **FR-12 (Zero-`useEffect` Real-Time Sync, Safe Storage Migration, Reload Persistence & Multi-Account Isolation):**
  - Consolidate synced preferences into a single domain-agnostic shared Zustand store `app/src/shared/stores/preferences.store.ts` (`usePreferencesStore`), persisted at `localStorage['melodium:preferences']`:
    - Persists the 7 synced preference fields plus `ownerUid: string | null`, `pendingFields: SyncedPreferenceKey[]`, and `needsSeed: boolean`. *(Amended by Spec `010-chord-sheet-playback-viewer` `FR-9`: expanded to 11 synced preference fields with `needsSchemaBackfill` full 12-field `setDoc` upgrade for pre-existing 8-field and 11-field Firestore documents.)*
    - Keeps ephemeral runtime fields out of `localStorage`: `systemTheme: ResolvedTheme`, `resolvedTheme: ResolvedTheme`, `syncStatus: 'idle' | 'loading' | 'saving' | 'synced' | 'error'`, `syncError: ApiError | null`, `failedPhase: 'subscribe' | 'write' | null`, `localChangeId: number`, `retrySyncRequestId: number`, `lastAnnouncement: { id: number; message: string } | null`.
    - **Safe storage adapter & one-time legacy migration (`createMigratingPreferencesStorage()`):** Wraps all `localStorage` reads/writes/removes in `try/catch` (degrading cleanly to in-memory state under `SecurityError` / `QuotaExceededError`). When `melodium:preferences` is absent (`null`), reads and validates legacy keys (`theme`, `melodium:chord-sheet-detail-ui`, `melodium:chord-sheet-editor-ui` — translating `hasCustom*` + booleans into `'auto' | 'open' | 'closed'`), writes the unified `melodium:preferences` entry, and **removes** the 3 migrated legacy keys so they cannot resurrect stale data later. Per-field validation recovers safely from corrupt JSON.
  - **`initPreferencesDom()`** (exported from `preferences.store.ts`, wired in `app/src/app/bootstrap.ts`, zero `useEffect`):
    - Synchronizes `<html class="dark">`, `documentElement.style.colorScheme`, `<meta name="theme-color">` (`#ffffff` / `#171717`), `systemTheme`, `resolvedTheme`, and `documentElement.dataset.accent` (applying `accentColor` when `useSessionStore.getState().isAuthenticated` is `true`, and `'violet'` when unauthenticated so `/login` stays official Melodium violet).
    - Listens to `window.matchMedia('(prefers-color-scheme: dark)')` AND `window.addEventListener('storage', ...)` (rehydrating `usePreferencesStore` when `event.key === 'melodium:preferences'` changes in another offline tab). Returns idempotent cleanup.
  - **`initPreferencesSync()`** (defined in `app/src/features/settings/utils/initPreferencesSync.ts`, exported via `@/features/settings`, wired in `app/src/app/bootstrap.ts`, zero `useEffect`):
    - Checks initial `useSessionStore.getState()` **immediately upon initialization** AND subscribes to subsequent auth transitions.
    - Uses a monotonic `sessionGeneration` counter incremented on every auth change and on `dispose()`; after dynamically importing `preferences.service.ts` (`await import('../apis/services/preferences.service')` — only when `isAuthenticated === true && profile?.id`, keeping `firebase/firestore` out of `/login`'s entry bundle), aborts immediately if `generation !== sessionGeneration` (preventing orphaned listeners).
    - **Real-time subscription (`onSnapshot` on `userPreferences/{uid}`):**
      - Sets `syncStatus: 'loading'` before the first snapshot settles.
      - If remote document exists (`snap.exists()`): ignores latency-compensated echoes (`snap.metadata.hasPendingWrites`); sanitizes remote fields and merges ONLY **non-dirty** keys (keys not currently in `pendingFields` or in-flight write), protecting pre-snapshot clicks, in-flight optimistic edits, and reload-persisted `pendingFields` from ever being overwritten by stale remote state. If `pendingFields.length > 0` for the same `ownerUid`, immediately flushes those dirty fields via partial `updateDoc`!
      - If remote document does **not** exist (`!snap.exists()`): marks `needsSeed: true` and seeds `userPreferences/{uid}` once via full `setDoc` using the current validated local preferences (safe because sign-out clears non-theme preferences of any prior account).
      - On `onSnapshot` error (`unavailable`, `permission-denied`): sets `syncStatus: 'error'`, `failedPhase: 'subscribe'`, `syncError: mapFirestoreError(err)`.
    - **Optimistic field-level write queue:**
      - User-initiated mutations apply immediately (`0ms`), add the changed key(s) to persisted `pendingFields`, and bump `localChangeId`.
      - Single-writer serialized queue: first mutation writes immediately; concurrent bursts while a write is in flight coalesce into one trailing write containing the accumulated `pendingFields`.
      - Uses **field-level `updateDoc`** (only the changed fields + `updatedAt: serverTimestamp()`) once the doc exists—preventing Device A's `theme` edit from clobbering Device B's concurrent `leftHandedChords` edit! Uses full `setDoc` only for initial seed (`needsSeed`) and explicit Reset (`resetPreferences`).
      - Clears flushed keys from `pendingFields` upon write resolution and updates `syncStatus: 'synced'`.
    - **Scoped error feedback & retry:**
      - Normalizes SDK errors via `mapFirestoreError()` into `ApiError`, preserves the user's local preference and `pendingFields`, sets `syncStatus: 'error'` and `failedPhase: 'write'`.
      - **Route-scoped toast:** Fires the non-stacking Spanish error toast (`id: 'settings-sync-error'`, `"No pudimos sincronizar tus preferencias. Tus cambios siguen activos en este dispositivo."`) **only** when the active route is `/settings` (never interrupting live stage reading on `/chord-sheets/:id` or header clicks on other routes) and suppresses it during Reset (which handles its own unified offline toast per `FR-10`).
      - `requestRetrySync()` (triggered by `"Reintentar"` in `/settings`) re-subscribes `onSnapshot` if `failedPhase === 'subscribe'` AND flushes `needsSeed` / `pendingFields`, updating `lastAnnouncement` on completion or failure.
    - **Sign-out teardown & multi-account isolation:**
      - Immediately increments `sessionGeneration`, unsubscribes `onSnapshot`, cancels pending queue work, resets `syncStatus: 'idle'`, `syncError: null`, `failedPhase: null`.
      - Resets all non-theme preferences back to `DEFAULT_PREFERENCES` (`accentColor: 'violet'`, `readerFontScale: 'md'`, `leftHandedChords: false`, all 3 panel modes `'auto'`), clears `ownerUid: null`, `pendingFields: []`, `needsSeed: false`, and keeps ONLY `theme` visually stable on `/login` — guaranteeing `/login` renders in official Melodium violet and zero preferences from Account A can ever leak into brand-new Account B, even if `ThemeToggle` is clicked on `/login`.

- **FR-13 (Polite Live Status Announcements — Zero `useEffect`):**
  - `SettingsPage` mounts a single visually hidden `<p role="status" aria-atomic="true" className="sr-only">{lastAnnouncement?.message ?? ''}</p>` subscribed to `usePreferencesStore((state) => state.lastAnnouncement)`.
  - Updated imperatively from Settings controls, header `ThemeToggle`, and async `initPreferencesSync` retry outcomes (zero `useEffect`), announcing every change using the canonical Spanish templates in `§5`.

## 4. Non-Functional Requirements

- **Accessibility (WCAG 2.2 AA):**
  - Semantic HTML landmarks owned by `RootLayout`; `SettingsPage` uses `<section aria-labelledby="...">` with strict heading hierarchy (`h1` → `h2` → `h3`, zero skipped levels).
  - Native accessible Radix/shadcn `RadioGroup`, `Switch`, `Button`, and `AlertDialog` primitives — zero `div onClick`, zero `nested-interactive`, complete keyboard operation (`Tab`, Arrow keys, `Space`, `Enter`, `Escape`), visible `:focus-visible` outlines (`≥ 3:1`), and `≥ 44×44px` touch targets on mobile.
  - Color is never the sole indicator of selection or state (WCAG 1.4.1): active theme cards and accent swatches combine border/ring with explicit `Check` icons and `aria-checked="true"`.
  - Mathematically verified AA contrast across all `5 accents × 2 resolved themes = 10` combinations on solid primary, sidebar primary, accent, card, tinted pills (`bg-primary/14`, `dark:bg-primary/22`), and brand gradient surfaces.
  - Accessible focus restoration on both Reset cancel (back to trigger) and Reset confirm (to section heading `tabIndex={-1}`, WCAG 2.4.3).
  - Full compliance with `prefers-reduced-motion: reduce`, `prefers-reduced-transparency: reduce`, and `prefers-contrast: more` (including `[data-accent]` specificity).
  - Zero `jest-axe` violations across light/dark, desktop/mobile, and reset dialog states.
- **Performance & Bundle Budgets (`react-performance`):**
  - Target Core Web Vitals: `LCP < 2.5s`, `INP < 200ms`, `CLS < 0.1`.
  - Initial JS entry bundle stays `< 200 kB` gzipped; `SettingsPage` is route-lazy-loaded and `firebase/firestore` remains dynamically split out of `/login`.
  - Zero FOUC on initial load for theme, mobile `theme-color`, and authenticated accent color (`app/index.html` pre-paint script).
- **Engineering Discipline (`docs/constitution.md` §3–§5):**
  - Strictly `app → features → shared`; **zero cross-feature imports**; **zero React effects** (`useEffect`, `useLayoutEffect`, `useInsertionEffect`, `useEffectEvent`).
  - TypeScript strict (no `any`); zero new npm dependencies (`switch.tsx` and `radio-group.tsx` added via `shadcn` CLI backed by already-installed `radix-ui`).
  - Quality gates: `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm test:coverage` (`≥ 90%`), `pnpm test:rules`, and `pnpm e2e` must all pass 100%.
- **Language Policy (`docs/constitution.md` §8):**
  - All user-facing copy, labels, badges, dialogs, toasts, and ARIA announcements in Spanish.
  - All code, identifiers, comments, commits, tests, and spec docs in English.

## 5. UI/UX & Copy Specification

### Page Layout & Visual Restraint (`apple-design` + `frontend-design`)
- Editorial single-column stacked layout (`max-w-4xl`) with generous vertical rhythm (`gap-10`) and quiet structural surfaces (`border-border/80 bg-card/75`) so the **Theme Preview Cards**, **Accent Swatches**, and **Vista previa en vivo** earn visual prominence without SaaS-card clutter.
- Tactile, interruptible press feedback (`active:scale-[0.98] motion-reduce:active:scale-100`) and subtle `150ms` border/color transitions — zero unsolicited page-load entrance animations across every section.
- Responsive reflow tested down to `320×640` with zero page-level horizontal overflow.

### Canonical Spanish Copy Catalog (`settingsConstants.ts`)
- **Page header:**
  - Title (`h1`): `"Configuración"`
  - Subtitle: `"Personaliza la apariencia, la lectura musical y tu cuenta. Tus preferencias se sincronizan entre tus dispositivos."`
  - Sync pills: `"Cargando preferencias…"`, `"Guardando…"`, `"Sincronizado"`, `"Sin sincronizar"`, retry button `"Reintentar"`
- **Section 1 — Apariencia:**
  - Heading (`h2`): `"Apariencia"`
  - Description: `"Elige el tema visual y el color de acento de Melodium."`
  - Theme group label: `"Tema del sitio"`
    - `system`: `"Sistema"` · dynamic subtitle `"Sigue a tu dispositivo · Actualmente: Modo día"` / `"Sigue a tu dispositivo · Actualmente: Modo noche"` (derived from `systemTheme`)
    - `light`: `"Modo día"` · `"Interfaz clara de alto contraste"`
    - `dark`: `"Modo noche"` · `"Ideal para ensayos y poca luz"`
    - Helper: `"También puedes alternar el tema rápidamente desde la barra superior."`
  - Accent group label: `"Color de acento"`
    - `violet`: `"Violeta Estudio"`
    - `indigo`: `"Índigo Eléctrico"`
    - `emerald`: `"Esmeralda Acústica"`
    - `amber`: `"Ámbar Vintage"`
    - `coral`: `"Coral Escenario"`
- **Section 2 — Lectura y estudio musical:**
  - Heading (`h2`): `"Lectura y estudio musical"`
  - Description: `"Ajusta cómo se muestran tus hojas de acordes, diagramas de guitarra y paneles de trabajo."`
  - Font scale label: `"Tamaño de texto en lectura"` (`"88%"`, `"100%"`, `"119%"`, `"138%"`)
  - Left-handed switch: `"Modo zurdo en diagramas"` · `"Invierte el orden de las cuerdas en los diagramas de guitarra (1ª a 6ª de izquierda a derecha)."`
  - Live preview card:
    - Title: `"Vista previa en vivo"`
    - Sample snippet: section `[Coro]`, chord line 1 `[C]  [G]` + lyric `"Toca cada canción con claridad"`, chord line 2 `[Am]  [F]` + lyric `"desde cualquier escenario"`
    - Diagram caption: `"Diestro (6ª → 1ª)"` / `"Zurdo (1ª → 6ª)"`
    - Diagram SVG `aria-label`: `"Vista previa del acorde C en guitarra, vista para diestros"` / `"Vista previa del acorde C en guitarra, vista para zurdos"`
  - Panels subheading (`h3`): `"Paneles del estudio"` · helper `"Automático adapta los paneles según el ancho de pantalla. Se aplican al abrir cada estudio en pantallas de escritorio."`
    - Module group (`h4`): `"Hojas de acordes"` · badge `"Módulo"`
    - Segment options per row: `"Automático"`, `"Abierto"`, `"Cerrado"`
    - `"Panel de acordes en lectura"` · `"Panel lateral «Acordes en esta hoja» al consultar una hoja de acordes."`
    - `"Panel de acordes en el editor"` · `"Herramientas y biblioteca de acordes al crear o editar una hoja de acordes."`
    - `"Panel de información en el editor"` · `"Datos musicales (tonalidad, BPM y capotraste) en el editor de hojas de acordes."`
- **Section 3 — Cuenta y restablecimiento:**
  - Heading (`h2`): `"Cuenta y restablecimiento"`
  - Account card: `"Cuenta conectada"`, badge `"Cuenta de Google"`, buttons `"Cerrar sesión"` / `"Cerrando sesión…"`
  - Reset card: `"Restablecer preferencias"`, description `"Vuelve el tema, el color de acento, el tamaño de lectura, el modo zurdo y los paneles del estudio a sus valores originales. Tus hojas de acordes no se verán afectadas."`, button `"Restablecer preferencias"`, disabled helper `"Ya estás usando los valores predeterminados"`
  - Reset `AlertDialog`: title `"¿Restablecer tus preferencias?"`, description `"Se restaurarán el tema (Sistema), el color de acento (Violeta Estudio), el tamaño de texto (100%), el modo zurdo (desactivado) y los paneles del estudio (Automático) en todos tus dispositivos. Tus hojas de acordes permanecerán intactas."`, actions `"Cancelar"` / `"Sí, restablecer"`
- **Toasts (stable IDs):**
  - Reset success (`settings-reset-success`): `"Preferencias restablecidas."`
  - Reset offline (`settings-reset-offline`): `"Preferencias restablecidas en este dispositivo. Se sincronizarán al recuperar conexión."`
  - Sync error on `/settings` (`settings-sync-error`): `"No pudimos sincronizar tus preferencias. Tus cambios siguen activos en este dispositivo."`
- **Canonical Polite Live Status Announcements (`role="status"`):**
  - Theme: `"Tema cambiado a Sistema (actualmente Modo día)"` / `"Tema cambiado a Sistema (actualmente Modo noche)"` / `"Tema cambiado a Modo día"` / `"Tema cambiado a Modo noche"`
  - Accent: `"Color de acento cambiado a <Nombre>"` (e.g., `"Color de acento cambiado a Ámbar Vintage"`)
  - Font scale: `"Tamaño de texto ajustado al <N>%"`
  - Left-handed: `"Modo zurdo activado"` / `"Modo zurdo desactivado"`
  - Panels: `"<Nombre del panel>: <Automático|Abierto|Cerrado>"` (e.g., `"Panel de acordes en lectura: Cerrado"`)
  - Reset: `"Preferencias restablecidas"`
  - Retry sync: `"Reintentando sincronización…"`, `"Preferencias sincronizadas."`, `"Error al sincronizar preferencias."`

## 6. Architecture & Shared Promotion Gate (`react-architecture` + `react-shared`)

### Feature Graph (Updated — Zero Cross-Feature Imports)
```text
app / routes → features (auth, home, chord-sheets, settings)
features → shared
all layers → shared
```

### Shared Promotion Gate Record
1. **`app/src/shared/constants/preferences.ts` (`READER_FONT_SCALES`, `DEFAULT_READER_FONT_SCALE`, `DEFAULT_PREFERENCES`, `PREFERENCES_STORAGE_KEY`, `STUDIO_PANEL_MODES`, `ACCENT_COLORS`, `THEME_PREFERENCES`):**
   - **Promotes from:** `features/chord-sheets/utils/chordSheetConstants.ts` (`READER_FONT_SCALES`, `DEFAULT_READER_FONT_SCALE`) and `features/chord-sheets/types/chordSheet.type.ts` (`ChordSheetReaderFontScale`).
   - **Consumers (2+ features + shared):** `shared/stores/preferences.store.ts`, `features/settings/*`, `features/chord-sheets/*`.
   - **Why domain-agnostic:** Scalar typography percentage steps and UI preference enums with zero musical domain types or feature imports.
2. **`usePreferencesStore` & `initPreferencesDom` (`app/src/shared/stores/preferences.store.ts`):**
   - **Consolidates / promotes from:** `shared/stores/theme.store.ts`, `features/chord-sheets/stores/chordSheetDetail.store.ts`, and `features/chord-sheets/stores/chordSheetEditor.store.ts`.
   - **Consumers (3 layers / 2+ features):** `app/bootstrap.ts`, `shared/components/ui/ThemeToggle.tsx`, `shared/components/feedback/AppToaster.tsx`, `features/settings/*`, and `features/chord-sheets/*`.
   - **Why domain-agnostic:** Stores strictly scalar UI/display preferences (`ThemePreference`, `AccentColor`, `ReaderFontScale`, `StudioPanelMode`, `boolean`), sync metadata, and normalized `ApiError`; imports zero feature modules and zero domain types.
3. **`shadcn/ui` primitives (`app/src/shared/components/shadcn/ui/`):**
   - Add `switch.tsx` and `radio-group.tsx` via `shadcn` CLI (`radix-maia`, backed by already-installed `radix-ui`; zero new npm dependencies). *(Amended by Spec `010-chord-sheet-playback-viewer` `FR-9`: adds `slider.tsx` via `shadcn` CLI.)*
4. **`features/settings` Public API (`app/src/features/settings/index.ts`):**
   - Exports strictly `{ settingsRoutes }` (consumed by `app/src/routes/protected.router.tsx`) and `{ initPreferencesSync }` (consumed by `app/src/app/bootstrap.ts`). All internal components, services, hooks, and constants remain private.

## 7. Acceptance Criteria

- **AC-1:** Authenticated users see **Configuración** anchored at the bottom of `PortalSidebar` as an active `<NavLink to="/settings">` (no `"Pronto"` badge, no toast, empty `PORTAL_BOTTOM_UPCOMING_ITEMS` removed). Clicking it navigates to `/settings` with `aria-current="page"`; **Setlists** remains an upcoming toast button. Unauthenticated visits to `/settings` redirect to `/login`.
- **AC-2:** `/settings` renders inside the standard portal shell (with global footer and top bar retaining `ThemeToggle`) as 3 clean stacked sections: **Apariencia**, **Lectura y estudio musical**, and **Cuenta y restablecimiento**, displaying accurate `SettingsSyncBadge` states (`loading`, `saving`, `synced`, `error` + `Reintentar`).
- **AC-3:** Selecting **Sistema**, **Modo día**, or **Modo noche** via the visual preview cards (by pointer or keyboard arrows, zero `nested-interactive`) immediately updates `<html class="dark">`, `colorScheme`, `<meta name="theme-color">`, the active card's check indicator, and `ThemeToggle` (`"sistema"`, `"modo día"`, `"modo noche"`); clicking `ThemeToggle` immediately updates the selected card and polite status region. **Sistema** always displays the real OS preference (`systemTheme`), even when **Modo día** or **Modo noche** is currently active.
- **AC-4:** Selecting any of the 5 curated accent colors immediately updates `document.documentElement.dataset.accent`, all 14 semantic accent tokens (with verified AA contrast on solid, tinted `bg-primary/14` / `dark:bg-primary/22`, sidebar primary, and brand gradients), the theme preview cards, the live musical preview, `HomeModuleCard`, and `ChordSheetCreateBanner`, persisting without FOUC on authenticated reloads while keeping `/login` in Melodium's official violet and honoring `prefers-contrast: more`.
- **AC-5:** Changing **Tamaño de texto en lectura** (`88%` · `100%` · `119%` · `138%`) immediately scales the live chord-sheet preview in `/settings` and stays 1:1 synced with `A− / A+` inside `/chord-sheets/:id` and Editor Read view.
- **AC-6:** Toggling **Modo zurdo en diagramas** immediately flips the live `C` major preview diagram in `/settings` (`Diestro (6ª → 1ª)` ↔ `Zurdo (1ª → 6ª)`) and mirrors every `GuitarChordDiagram` in Detail, Editor, Library, HoverCard, and Modal (including full/partial barres and string gauges) while keeping finger numbers, `"Tr. N"`, and `"Capo N"` upright and appending `", vista para zurdos"` to `aria-label`.
- **AC-7:** Changing any of the 3 independent tri-state desktop studio panel controls (`Automático` · `Abierto` · `Cerrado`) updates `usePreferencesStore` without affecting any other panel, persists across reloads, works on mobile `< lg` viewports, applies accurately on desktop `lg`/`xl+` studios, and stays synchronized when panels are toggled directly inside Detail or Editor.
- **AC-8:** The connected account card displays the user's Google avatar/fallback, display name, optional email, `"Cuenta de Google"` badge, and triggers immediate sign-out on `"Cerrar sesión"` while disabling Settings controls (including any open reset dialog) during `signingOut` and re-enabling them if sign-out fails.
- **AC-9:** `"Restablecer preferencias"` is natively disabled when all 7 visible preferences match defaults; when modified, clicking it opens `ResetPreferencesDialog`, canceling restores focus to the button, and confirming resets all 7 synced preferences to defaults across all devices, moves keyboard focus to `<h2 id="settings-account-heading">`, shows `"Preferencias restablecidas."` (or single unified offline toast if offline), and leaves saved chord sheets and device-local sidebar state untouched. *(Amended by Spec `010-chord-sheet-playback-viewer` `FR-9`: applies across all 11 synced preferences.)*
- **AC-10:** Preference changes from `/settings`, `ThemeToggle`, Detail, or Editor sync to Firestore `userPreferences/{uid}` via field-level `updateDoc` (or full `setDoc` on seed/reset), propagate to a second session/device in real time, survive pre-snapshot edits and reloads during save via `pendingFields`, and enforce `allow delete: if false` + `5/5` audited Firestore Security Rules.
- **AC-11:** Offline or failed Firestore writes/subscriptions preserve the user's local change, display `"Sin sincronizar"` + `"Reintentar"` in `/settings`, fire the error toast **only** on `/settings` (never interrupting live Detail reading), and recover cleanly (re-subscribing and flushing `pendingFields`) when `"Reintentar"` succeeds.
- **AC-12:** Zero `useEffect` hooks added, zero cross-feature imports, zero `jest-axe` violations, initial JS `< 200 kB` gzipped (`firebase/firestore` absent from `/login` entry chunk), and `pnpm typecheck`, `pnpm lint`, `pnpm test:coverage` (`≥ 90%`), `pnpm test:rules`, `pnpm build`, and `pnpm e2e` pass 100%.

## 8. Edge Cases

- **EC-1 (First-time user with pre-existing legacy `localStorage` keys):** User upgrades from legacy Melodium (`theme: 'dark'`, `melodium:chord-sheet-detail-ui`, `melodium:chord-sheet-editor-ui`) → custom storage adapter migrates valid fields into `melodium:preferences` (converting `hasCustom*` + booleans to `'auto' | 'open' | 'closed'`), deletes the 3 legacy keys, and `initPreferencesSync` seeds `userPreferences/{uid}` once without losing prior settings.
- **EC-2 (Multi-account shared browser isolation + `/login` `ThemeToggle`):** User A (`accentColor: 'coral'`, `leftHandedChords: true`, `theme: 'dark'`) signs out → non-theme preferences reset immediately to defaults, `ownerUid` clears to `null`, `/login` renders in official Melodium violet (`dark` theme preserved). Even if someone clicks `ThemeToggle` on `/login` before brand-new User B signs in, zero private preferences from User A leak into User B's account.
- **EC-3 (Remote device update while `/settings` is open):** User updates `accentColor` or `theme` on Device B → `onSnapshot` hydrates non-dirty fields on Device A immediately without triggering a redundant write back to Firestore.
- **EC-4 (Concurrent edits to different fields across two devices):** Device A changes `theme` while Device B changes `leftHandedChords` → field-level `updateDoc` updates only the respective dirty fields + `updatedAt` without clobbering the other device's unrelated preference.
- **EC-5 (Rapid successive toggles / clicks):** User rapidly clicks `A+` 3 times or cycles `ThemeToggle` quickly → single-writer queue performs first write immediately and coalesces subsequent mutations into one trailing write with the accumulated `pendingFields`.
- **EC-6 (Edit before initial `onSnapshot` settles — slow network race):** User changes `accentColor` to `'amber'` while `syncStatus === 'loading'` before the first remote snapshot arrives → `pendingFields` protects `'amber'` from being overwritten when the initial snapshot returns old `'violet'`, then flushes `'amber'` immediately via `updateDoc`.
- **EC-7 (Server snapshot arriving while a second local write is in flight):** Device A's Write 1 resolves and triggers a remote snapshot while Write 2 is still queued → `pendingFields` prevents Write 1's snapshot from reverting Write 2's optimistic value.
- **EC-8 (Page reload or tab close while `syncStatus === 'saving'`):** User switches accent to `'emerald'` and reloads 50ms later before `updateDoc` completes → persisted `pendingFields: ['accentColor']` + `ownerUid` survive reload, protect `'emerald'` over stale remote `'violet'`, and flush to Firestore on reboot.
- **EC-9 (Offline write & offline initial `onSnapshot` read failure):**
  - Offline on `/chord-sheets/:id`: pressing `A+` or `ThemeToggle` updates locally with **zero** disruptive error toast.
  - Offline on `/settings`: `syncStatus` becomes `'error'`, `"Sin sincronizar"` + `"Reintentar"` renders, single non-stacking error toast fires once; clicking `"Reintentar"` when back online re-subscribes `onSnapshot` (if `failedPhase === 'subscribe'`) and flushes `pendingFields` / `needsSeed`.
- **EC-10 (Offline reset confirmation):** User confirms `"Sí, restablecer"` while offline → local preferences reset immediately, focus moves to `"Cuenta y restablecimiento"`, and a **single** combined toast (`settings-reset-offline`) fires instead of conflicting success + error toasts.
- **EC-11 (First-time seed `setDoc` fails offline):** New user (`!snap.exists()`) offline on first login → `needsSeed: true` + `syncStatus: 'error'`; clicking `"Reintentar"` once online retries `setDoc` creation cleanly.
- **EC-12 (Async dynamic `import()` cancellation race):** User signs out (or test calls `dispose()`) while `await import('../apis/services/preferences.service')` is still pending → `sessionGeneration` mismatch aborts immediately with zero orphaned `onSnapshot` listeners.
- **EC-13 (`initPreferencesSync()` called when session is already authenticated):** Startup check inspects `useSessionStore.getState()` immediately before listening to changes, attaching Firestore sync without missing the active session.
- **EC-14 (`localStorage` disabled / `SecurityError` / `QuotaExceededError` or corrupt JSON):** Safe storage adapter catches all storage exceptions and validates field-by-field, degrading cleanly to in-memory `DEFAULT_PREFERENCES` without crashing.
- **EC-15 (Two offline tabs of the same user):** `initPreferencesDom()`'s `window.storage` listener synchronizes `melodium:preferences` updates across tabs even without network connectivity.
- **EC-16 (Left-handed barre chords & capo):** Full barre (`F` `133211`) or partial barre (`Bm`, strings `1..5`) with `leftHandedChords: true` and `capo > 0` → barre `<rect>` renders with positive width in mirrored position, `"Capo N"` and `"Tr. N"` remain upright, finger digits stay unmirrored, and `aria-label` ends with `", vista para zurdos"`.
- **EC-17 (Sign-out mid-save, failed sign-out & open Reset dialog):** Signing out immediately cancels sync and disables Settings controls (including open `ResetPreferencesDialog`); if `signOutUser()` fails and `signingOut` returns to `false`, all controls re-enable cleanly.
- **EC-18 (Reset dialog cancel vs confirm focus restoration):** `Escape` / `"Cancelar"` restores focus to `"Restablecer preferencias"`; `"Sí, restablecer"` moves focus cleanly to `<h2 id="settings-account-heading" tabIndex={-1}>` as the button transitions to `disabled`.
- **EC-19 (Theme `Sistema` OS live change while any theme is selected):** OS switches light ↔ dark → `systemTheme` updates immediately, refreshing the **Sistema** card's live subtext (`"Actualmente: Modo día"` ↔ `"Actualmente: Modo noche"`) accurately even when the user currently has **Modo día** or **Modo noche** active.
- **EC-20 (Mobile `<meta name="theme-color">` override):** Selecting **Modo noche** on a Light-OS phone updates `<meta name="theme-color">` to `#171717` immediately (and `#ffffff` for **Modo día**).
- **EC-21 (Narrow mobile viewport `320×640` + `138%` text scale):** Stacked layout, theme preview cards, accent swatches, live musical preview, tri-state panel controls, and long user names/emails wrap or scroll internally with zero page-level horizontal overflow.
- **EC-22 (`prefers-reduced-motion: reduce`, `prefers-reduced-transparency: reduce` & `prefers-contrast: more`):** Transitions/blurs degrade cleanly, and `prefers-contrast: more` suppresses `--page-ambient-glow` across all 5 `[data-accent]` selectors.
- **EC-23 (Independent editor panel toggles on `lg` `1024–1279px`):** Changing `editorLeftPanelMode` to `'closed'` leaves `editorRightPanelMode` at `'auto'` (preserving smart `lg` adaptation on the right panel).
- **EC-24 (Cross-user & red-team Firestore Rules attacks):** Authenticated User B attempts `get`, `list`, `create`, `update`, or `delete` on `userPreferences/userA`; User A attempts `list`, `delete`, extra keys, missing keys, invalid enum (`accentColor: 'neon'`, `detailChordsPanelMode: 'pinned'`), wrong type (`leftHandedChords: 'yes'`), or spoofed `updatedAt` on `create` or `update` → Firestore Security Rules deny every operation.

## 9. Test Plan

- **Unit Tests (Vitest + RTL + `jest-axe`, `≥ 90%` coverage):**
  - `app/tests/shared/preferences.store.test.ts`: defaults, all 7 preference setters/toggles/reset, `isDefaultPreferences` (exact 7 visible fields), corrupt `localStorage` & `SecurityError` fallback, one-time migration + deletion of legacy keys (`theme`, `melodium:chord-sheet-detail-ui`, `melodium:chord-sheet-editor-ui`), `initPreferencesDom` (`systemTheme` vs `resolvedTheme`, `data-accent` gated by auth, `<meta name="theme-color">`, `window.storage` cross-tab sync, `matchMedia`, cleanup).
  - `app/tests/features/settings/preferences.service.test.ts`: `get`, `set` (full doc), `update` (partial field-level), `subscribe` (`onSnapshot`) mapping, field sanitization, `mapFirestoreError` normalization.
  - `app/tests/features/settings/initPreferencesSync.test.ts`: immediate startup check (`getState()`), lazy dynamic import only when authenticated, `sessionGeneration` cancellation race on rapid sign-out/dispose, remote hydration (zero echo writes), pre-snapshot & in-flight `pendingFields` protection, reload `pendingFields` flush, first-time local seed + offline seed retry, field-level `updateDoc` single-writer coalescing, route-scoped error toast (`/settings` only vs silent on `/chord-sheets/:id`), read-error vs write-error retry recovery, sign-out non-theme reset & multi-account isolation.
  - `app/tests/features/settings/SettingsPage.test.tsx`: all 3 sections, `SettingsSyncBadge` all 5 states, theme preview cards + `systemTheme` accuracy when `theme !== 'system'` + keyboard arrow navigation + zero `nested-interactive`, 5 accent swatches, font scale + live preview scaling, left-handed switch + live `C` major SVG flip, 3 independent tri-state panel controls (including mobile rendering), Google account card + sign-out disabled/recovery states, reset disabled at defaults + `ResetPreferencesDialog` cancel focus restore + confirm focus to section heading + unified offline reset toast, polite live region updates (including header `ThemeToggle` & async retry), zero `jest-axe` violations in light & dark.
  - `app/tests/features/chord-sheets/components/chords/GuitarChordDiagram.test.tsx` (update/add): left-handed coordinate mirroring, gauge taper mirroring, full & partial barre positive-width rendering, upright finger/capo/fret text, `aria-label` `", vista para zurdos"`, `data-left-handed`, and `ChordDiagramCard` store + prop override.
  - Update all affected existing unit tests: `PortalSidebar.test.tsx`, `ThemeToggle.test.tsx` (unified `"modo día"` / `"modo noche"` copy), `AppToaster.test.tsx`, `bootstrap.test.ts`, `router.test.tsx`, `ChordSheetDetailPage.test.tsx`, `ChordSheetCreatePage.test.tsx`, `ChordSheetEditPage.test.tsx`, `ChordSheetForm.test.tsx`.
- **Firestore Security Rules Tests (`pnpm test:rules` — `app/tests/rules/firestore.rules.test.ts`):**
  - Unauthenticated deny on all `userPreferences` operations.
  - Owner `get` on non-existent doc succeeds (`exists() === false`), `create` (full 8-field payload) and `update` (both full `setDoc` and partial `updateDoc` merging to valid 8 fields) succeed with `serverTimestamp()`.
  - `list` and `delete` ALWAYS denied even for owner.
  - Cross-user `get`/`create`/`update`/`delete` denied.
  - Red-team bypass tests on BOTH `create` and `update`: extra field, missing field, invalid enums (`theme`, `accentColor`, `readerFontScale`, `*PanelMode`), non-boolean `leftHandedChords`, client-spoofed `updatedAt`.
- **E2E Tests (Playwright + Firebase Emulators — `app/tests/e2e/settings.spec.ts` + updates to `portal-navigation.spec.ts`, `chord-sheets.spec.ts`, `login.spec.ts`):**
  - Navigate to `/settings` from `PortalSidebar` (`aria-current="page"`, unauthenticated redirect to `/login`).
  - Select theme via cards and verify bidirectional sync with top-bar `ThemeToggle`, dynamic `<meta name="theme-color">`, and zero-FOUC persistence across reload.
  - Select accent color (e.g., `Ámbar Vintage`) and verify `data-accent` across `/settings`, `/`, and `/chord-sheets` + reload persistence, AND verify `/login` stays official Melodium violet after sign-out.
  - Change reading font scale & toggle `Modo zurdo en diagramas`, verify live preview in `/settings`, navigate to a chord sheet detail page and verify font scale + mirrored SVG fretboard diagrams (`data-left-handed="true"`).
  - Change tri-state desktop studio panel controls independently and verify desktop Detail/Editor panel state.
  - Reset preferences via confirmation dialog and verify restoration to defaults + focus move + toast + chord sheets preserved.
  - Cross-session Firestore persistence check (clear `localStorage`, reload authenticated → preferences hydrate back from Firestore).
  - Update `app/tests/e2e/chord-sheets.spec.ts` (`melodium:preferences` storage key) and `app/tests/e2e/login.spec.ts` (`ThemeToggle` unified labels).
  - Mobile `320×640` / `375×812` reflow with zero horizontal overflow.

## 10. Out of Scope (v1)

- Chord notation switching (American `C D E` vs. Latin `Do Re Mi`).
- Preferred transposition accidentals (Sharps `#` vs. Flats `b`).
- Screen Wake Lock API toggle for live stage reading. *(Amended by Spec `010-chord-sheet-playback-viewer` `FR-6`: Screen Wake Lock is acquired automatically while auto-scroll plays in `/chord-sheets/:id/play` and released on pause/end/exit; a manual toggle in Settings remains out of scope.)*
- Bulk export / backup of chord sheets (`.json` / `.cho`).
- Syncing desktop sidebar expanded state (`useSidebarStore`) across devices (intentionally kept viewport-local).
- Multi-instrument default selector (Guitarra remains the only active instrument in v1).
- Custom accent colors on `/login` (preserves official Melodium violet branding per Spec `001 §5`).
