# Specs

Living specifications for the Melodium application, organized by **module** and **feature** mirroring `app/src/` (`app → features → shared`) per `docs/constitution.md` §4.

## Convention

```text
specs/
├── README.md
└── <module>/
    ├── module.md
    └── features/
        └── <feature>/
            ├── spec.md    # What the feature must do (living requirements, UI/UX copy, ACs, ECs, Test Plan)
            ├── plan.md    # How it is implemented (architecture, file map, decisions, verification)
            └── tasks.md   # Verifiable, feature-scoped task breakdown
```

### Document Responsibilities

| File | Scope & Purpose |
| :--- | :--- |
| **`module.md`** | Module context, layer boundaries, public API, route tree, shared data models, Firestore Security Rules, and cross-feature contracts. |
| **`spec.md`** | Consolidated living requirements for one capability (`FR-*`, `NFR` incl. §6 CWV/budgets, UI/UX & exact Spanish copy, `AC-*`, `EC-*`, concise `Test Plan`, out of scope). Always reflects current truth—never a chain of chronological patches. |
| **`plan.md`** | Technical design: architecture alignment, exact `app/src/` & `app/tests/` file layout, technical decisions (`D*`), and verification commands. |
| **`tasks.md`** | Phased, verifiable implementation and QA checklist scoped strictly to this feature (`[x]` done, `[ ]` pending). |

### Cross-Cutting Change Rule

When a new requirement spans multiple modules or features (for example, adding a new instrument or a new synced user preference):
1. Do **not** create a standalone chronological patch folder (`NNN-slug`).
2. Update every affected `module.md` (contracts, schemas, rules, boundaries) and every affected `features/<feature>/{spec.md, plan.md, tasks.md}` in lockstep with explicit cross-links.
3. Split implementation tasks across each owning feature's `tasks.md` so every feature maintains an accurate, verifiable task record.

### Language & Status Policy (`docs/constitution.md` §4 & §8)

- All spec documents are written in **English**, with exact user-facing UI strings quoted verbatim in **Spanish**.
- Status values:
  - **`Draft`** — Specification under design, not yet implemented.
  - **`Implemented`** — Implemented and passing automated checks (`typecheck`, `lint`, `test:coverage ≥ 90%`, `build`, `e2e`), awaiting formal user visual sign-off.
  - **`Done`** — Automated checks pass, coverage ≥ 90%, and explicit user sign-off recorded (`Constitution §4`).

---

## Modules & Features Status Index

### `app` — Application Shell & Composition Root (`app/src/app`, `app/src/routes`)
- Module contract: [`specs/app/module.md`](./app/module.md)

| Feature | Spec | Plan | Tasks | Status |
| :--- | :--- | :--- | :--- | :--- |
| `portal-shell` | [`spec.md`](./app/features/portal-shell/spec.md) | [`plan.md`](./app/features/portal-shell/plan.md) | [`tasks.md`](./app/features/portal-shell/tasks.md) | Implemented |

### `shared` — Cross-Module Infrastructure & Music Primitives (`app/src/shared`)
- Module contract: [`specs/shared/module.md`](./shared/module.md)

| Feature | Spec | Plan | Tasks | Status |
| :--- | :--- | :--- | :--- | :--- |
| `design-system-theming` | [`spec.md`](./shared/features/design-system-theming/spec.md) | [`plan.md`](./shared/features/design-system-theming/plan.md) | [`tasks.md`](./shared/features/design-system-theming/tasks.md) | Implemented |
| `chord-engine` | [`spec.md`](./shared/features/chord-engine/spec.md) | [`plan.md`](./shared/features/chord-engine/plan.md) | [`tasks.md`](./shared/features/chord-engine/tasks.md) | Implemented |
| `chord-audio` | [`spec.md`](./shared/features/chord-audio/spec.md) | [`plan.md`](./shared/features/chord-audio/plan.md) | [`tasks.md`](./shared/features/chord-audio/tasks.md) | Implemented |

### `auth` — Authentication (`app/src/features/auth`)
- Module contract: [`specs/auth/module.md`](./auth/module.md)

| Feature | Spec | Plan | Tasks | Status |
| :--- | :--- | :--- | :--- | :--- |
| `google-login` | [`spec.md`](./auth/features/google-login/spec.md) | [`plan.md`](./auth/features/google-login/plan.md) | [`tasks.md`](./auth/features/google-login/tasks.md) | Implemented |

### `home` — Authenticated Home Hub (`app/src/features/home`)
- Module contract: [`specs/home/module.md`](./home/module.md)

| Feature | Spec | Plan | Tasks | Status |
| :--- | :--- | :--- | :--- | :--- |
| `dashboard` | [`spec.md`](./home/features/dashboard/spec.md) | [`plan.md`](./home/features/dashboard/plan.md) | [`tasks.md`](./home/features/dashboard/tasks.md) | Implemented |

### `chord-sheets` — Guitar & Piano Chord Sheets (`app/src/features/chord-sheets`)
- Module contract: [`specs/chord-sheets/module.md`](./chord-sheets/module.md)

| Feature | Spec | Plan | Tasks | Status |
| :--- | :--- | :--- | :--- | :--- |
| `list` | [`spec.md`](./chord-sheets/features/list/spec.md) | [`plan.md`](./chord-sheets/features/list/plan.md) | [`tasks.md`](./chord-sheets/features/list/tasks.md) | Implemented |
| `editor` | [`spec.md`](./chord-sheets/features/editor/spec.md) | [`plan.md`](./chord-sheets/features/editor/plan.md) | [`tasks.md`](./chord-sheets/features/editor/tasks.md) | Implemented |
| `key-detection` | [`spec.md`](./chord-sheets/features/key-detection/spec.md) | [`plan.md`](./chord-sheets/features/key-detection/plan.md) | [`tasks.md`](./chord-sheets/features/key-detection/tasks.md) | Implemented |
| `unbracketed-chords-detection` | [`spec.md`](./chord-sheets/features/unbracketed-chords-detection/spec.md) | [`plan.md`](./chord-sheets/features/unbracketed-chords-detection/plan.md) | [`tasks.md`](./chord-sheets/features/unbracketed-chords-detection/tasks.md) | Implemented |
| `detail` | [`spec.md`](./chord-sheets/features/detail/spec.md) | [`plan.md`](./chord-sheets/features/detail/plan.md) | [`tasks.md`](./chord-sheets/features/detail/tasks.md) | Implemented |
| `playback-viewer` | [`spec.md`](./chord-sheets/features/playback-viewer/spec.md) | [`plan.md`](./chord-sheets/features/playback-viewer/plan.md) | [`tasks.md`](./chord-sheets/features/playback-viewer/tasks.md) | Implemented |

### `chord-library` — Multi-Instrument Chord Library (`app/src/features/chord-library`)
- Module contract: [`specs/chord-library/module.md`](./chord-library/module.md)

| Feature | Spec | Plan | Tasks | Status |
| :--- | :--- | :--- | :--- | :--- |
| `catalog-explorer` | [`spec.md`](./chord-library/features/catalog-explorer/spec.md) | [`plan.md`](./chord-library/features/catalog-explorer/plan.md) | [`tasks.md`](./chord-library/features/catalog-explorer/tasks.md) | Implemented |
| `chord-detail-comparison` | [`spec.md`](./chord-library/features/chord-detail-comparison/spec.md) | [`plan.md`](./chord-library/features/chord-detail-comparison/plan.md) | [`tasks.md`](./chord-library/features/chord-detail-comparison/tasks.md) | Implemented |

### `settings` — Platform Configuration & Sync (`app/src/features/settings`)
- Module contract: [`specs/settings/module.md`](./settings/module.md)

| Feature | Spec | Plan | Tasks | Status |
| :--- | :--- | :--- | :--- | :--- |
| `appearance` | [`spec.md`](./settings/features/appearance/spec.md) | [`plan.md`](./settings/features/appearance/plan.md) | [`tasks.md`](./settings/features/appearance/tasks.md) | Implemented |
| `reading-studio` | [`spec.md`](./settings/features/reading-studio/spec.md) | [`plan.md`](./settings/features/reading-studio/plan.md) | [`tasks.md`](./settings/features/reading-studio/tasks.md) | Implemented |
| `account-reset` | [`spec.md`](./settings/features/account-reset/spec.md) | [`plan.md`](./settings/features/account-reset/plan.md) | [`tasks.md`](./settings/features/account-reset/tasks.md) | Implemented |
| `preferences-sync` | [`spec.md`](./settings/features/preferences-sync/spec.md) | [`plan.md`](./settings/features/preferences-sync/plan.md) | [`tasks.md`](./settings/features/preferences-sync/tasks.md) | Implemented |

---

## Legacy Traceability (`001`–`011`)

Prior to the SDD modularization, specifications lived in chronological `NNN-slug` folders (preserved in Git history). Every active requirement, technical decision, edge case, and task was consolidated as follows:

| Legacy Folder | Consolidated Destination(s) |
| :--- | :--- |
| `001-login-mvp` | `auth/module.md`, `auth/features/google-login/`, `shared/module.md`, `shared/features/design-system-theming/`, `app/module.md` |
| `002-home-mvp` | `home/module.md`, `home/features/dashboard/`, `shared/module.md`, `shared/features/design-system-theming/` |
| `003-chord-sheets-mvp` | `chord-sheets/module.md`, `chord-sheets/features/editor/`, `chord-sheets/features/key-detection/`, `shared/module.md`, `app/module.md` |
| `004-portal-sidebar` | `app/module.md`, `app/features/portal-shell/`, `shared/module.md` |
| `005-chord-sheets-list` | `chord-sheets/features/list/` |
| `006-chord-sheet-detail` | `chord-sheets/features/detail/` |
| `007-configuration` | `settings/module.md`, `settings/features/{appearance, reading-studio, account-reset, preferences-sync}/`, `shared/features/design-system-theming/`, `shared/features/chord-engine/` |
| `008-piano-instrument` | `shared/features/chord-engine/`, `chord-sheets/module.md`, `chord-sheets/features/{list, editor, detail, playback-viewer}/` |
| `009-chord-library` | `chord-library/module.md`, `chord-library/features/{catalog-explorer, chord-detail-comparison}/`, `shared/features/chord-engine/`, `shared/features/chord-audio/`, plus integrations in `app/features/portal-shell/`, `home/features/dashboard/`, `chord-sheets/features/{editor, detail}/` |
| `010-chord-sheet-playback-viewer` | `chord-sheets/features/playback-viewer/`, `app/features/portal-shell/`, `chord-sheets/features/{list, detail}/`, `settings/features/{reading-studio, account-reset, preferences-sync}/` |
| `011-unbracketed-chords-detection` | `chord-sheets/features/unbracketed-chords-detection/` |
