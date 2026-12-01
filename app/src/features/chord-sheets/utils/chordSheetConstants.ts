import type {
  ChordSheetSort,
  InstrumentId,
  MajorMusicalKey,
  MinorMusicalKey,
  MusicalKey,
} from '../types/chordSheet.type'

export const COMPOSITION_TYPE_CHORD_SHEET = 'chord-sheet' as const

export const DEFAULT_INSTRUMENT: InstrumentId = 'guitar'

/** Radix Select sentinel for unselected optional key (never `""`, D24). */
export const NO_KEY_VALUE = 'none' as const

export const ALL_KEYS_FILTER_VALUE = 'all' as const

export const DEFAULT_SORT: ChordSheetSort = 'created-desc'

export const MAJOR_MUSICAL_KEYS: readonly MajorMusicalKey[] = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const

export const MINOR_MUSICAL_KEYS: readonly MinorMusicalKey[] = [
  'Cm',
  'C#m',
  'Dm',
  'D#m',
  'Em',
  'Fm',
  'F#m',
  'Gm',
  'G#m',
  'Am',
  'A#m',
  'Bm',
] as const

export const MUSICAL_KEYS: readonly MusicalKey[] = [
  ...MAJOR_MUSICAL_KEYS,
  ...MINOR_MUSICAL_KEYS,
] as const

export const CAPO_FRETS: readonly number[] = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
] as const

export const CHORD_SHEET_LIMITS = {
  nameMin: 1,
  nameMax: 120,
  tempoMin: 20,
  tempoMax: 300,
  capoMin: 0,
  capoMax: 12,
  contentMin: 1,
  contentMax: 50_000,
  contentCounterThreshold: 40_000,
} as const

export const SORT_OPTIONS: readonly { value: ChordSheetSort; label: string }[] =
  [
    { value: 'created-desc', label: 'Más recientes primero' },
    { value: 'created-asc', label: 'Más antiguas primero' },
    { value: 'name-asc', label: 'Nombre (A–Z)' },
    { value: 'name-desc', label: 'Nombre (Z–A)' },
  ] as const

export const CHORD_SHEETS_ROUTES = {
  home: '/',
  list: '/chord-sheets',
  create: '/chord-sheets/new',
  detail: (chordSheetId: string) => `/chord-sheets/${chordSheetId}`,
  edit: (chordSheetId: string) => `/chord-sheets/${chordSheetId}/edit`,
} as const

export const CHORD_SHEET_COPY = {
  // Navigation & Headings
  backToHome: 'Volver al inicio',
  backToList: 'Volver a hojas de acordes',
  backToDetail: 'Volver al detalle',
  listTitle: 'Hojas de acordes',
  listSubtitle: 'Crea, consulta y organiza tus hojas de acordes de guitarra.',
  createTitle: 'Nueva hoja de acordes',
  editTitle: 'Editar',
  newCta: 'Nueva hoja de acordes',

  // Instrument & Metadata Labels
  instrumentGuitar: 'Guitarra',
  instrumentHelper: 'Más instrumentos próximamente',
  noCapo: 'Sin capo',
  noKeyOption: 'Sin tonalidad',
  allKeysOption: 'Todas las tonalidades',
  majorKeysGroup: 'Mayores',
  minorKeysGroup: 'Menores',

  // Toolbar
  searchLabel: 'Buscar por nombre',
  searchPlaceholder: 'Buscar por nombre…',
  clearSearchLabel: 'Limpiar búsqueda',
  keyFilterLabel: 'Tonalidad',
  sortLabel: 'Ordenar por',
  clearFilters: 'Limpiar filtros',

  // Form Sections & Labels
  sectionMetadata: 'Datos musicales',
  sectionContent: 'Hoja de acordes',
  fieldName: 'Nombre',
  fieldNamePlaceholder: 'Ej. Lamento Boliviano',
  fieldInstrument: 'Instrumento',
  fieldKey: 'Tonalidad',
  fieldTempo: 'Tempo (BPM)',
  fieldTempoPlaceholder: 'Ej. 120',
  fieldTempoUnit: 'BPM',
  fieldCapo: 'Capotraste',
  fieldContent: 'Contenido',
  fieldContentPlaceholder:
    '[Verso]\nAm        G\nEscribe tus acordes\nC         F\nsobre la letra…',
  contentAriaLabel: 'Contenido de la hoja de acordes',

  // Form Buttons
  cancel: 'Cancelar',
  createSubmit: 'Guardar hoja de acordes',
  editSubmit: 'Guardar cambios',
  saving: 'Guardando…',

  // Card & Detail Actions
  editAction: 'Editar',
  deleteAction: 'Eliminar',
  deletingAction: 'Eliminando…',
  retryAction: 'Reintentar',

  // Empty & Error States
  emptyLibraryTitle: 'Aún no tienes hojas de acordes',
  emptyLibraryDescription:
    'Empieza creando tu primera hoja de acordes para tener tus canciones listas para tocar.',
  emptyLibraryCta: 'Crear mi primera hoja de acordes',
  emptyFilteredTitle: 'No encontramos hojas de acordes con esos filtros',
  emptyFilteredDescription:
    'Prueba con otro término de búsqueda o limpia los filtros activos.',
  listLoadError: 'No pudimos cargar tus hojas de acordes.',
  detailLoadError: 'No pudimos cargar esta hoja de acordes.',
  notFoundTitle: 'Hoja de acordes no disponible',
  notFoundDescription:
    'No encontramos esta hoja de acordes o no tienes permiso para verla.',

  // Key Detection (FR-9)
  keyDetectedLabel: (key: MusicalKey) => `Tonalidad detectada: ${key}`,
  applyDetectedKey: (key: MusicalKey) => `Aplicar ${key}`,
  ignoreDetectedKey: 'Ignorar',
  keyDialogDescription: (key: MusicalKey) =>
    `Detectamos que tu hoja de acordes está en ${key}. ¿Deseas asignar esta tonalidad antes de guardar?`,
  keyDialogAccept: (key: MusicalKey) => `Usar ${key} y guardar`,
  keyDialogDecline: 'Guardar sin tonalidad',

  // Delete Dialog (FR-12)
  deleteDialogTitle: (name: string) => `¿Eliminar «${name}»?`,
  deleteDialogDescription:
    'Esta acción eliminará permanentemente esta hoja de acordes y no se puede deshacer.',

  // Unsaved Changes Dialog (FR-13)
  unsavedDialogTitle: 'Tienes cambios sin guardar',
  unsavedDialogDescription:
    'Si sales ahora, perderás los cambios realizados en esta hoja de acordes.',
  unsavedStay: 'Seguir editando',
  unsavedLeave: 'Salir sin guardar',

  // Toasts
  toastCreated: 'Hoja de acordes creada.',
  toastUpdated: 'Cambios guardados.',
  toastDeleted: 'Hoja de acordes eliminada.',
  toastSaveError: 'No se pudo guardar la hoja de acordes. Intenta de nuevo.',
  toastNotFoundOnSave: 'Esta hoja de acordes ya no existe.',
  toastDeleteError: 'No se pudo eliminar la hoja de acordes. Intenta de nuevo.',

  // Validation Errors (FR-8)
  validation: {
    nameRequired: 'El nombre es obligatorio.',
    nameMax: 'El nombre no puede superar los 120 caracteres.',
    tempoInvalid: 'Ingresa un tempo entero entre 20 y 300 BPM.',
    capoInvalid: 'Selecciona un traste válido (0 a 12).',
    contentRequired: 'El contenido es obligatorio.',
    contentMax: 'El contenido no puede superar los 50,000 caracteres.',
  },
} as const
