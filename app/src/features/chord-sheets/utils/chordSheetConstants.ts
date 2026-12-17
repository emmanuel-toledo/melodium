import {
  DEFAULT_INSTRUMENT,
  INSTRUMENT_IDS,
  MAJOR_MUSICAL_KEYS,
  MINOR_MUSICAL_KEYS,
  MUSICAL_KEYS,
} from '@/shared/constants/instruments'
import {
  DEFAULT_READER_FONT_SCALE,
  formatPlaybackSpeed,
  READER_FONT_SCALES,
} from '@/shared/constants/preferences'
import { getInstrumentMetadata } from '@/shared/utils/instruments'
import type {
  ChordSheetSort,
  ChordSheetSortColumn,
  ChordSheetSortDirection,
  InstrumentId,
  MusicalKey,
} from '../types/chordSheet.type'

export {
  DEFAULT_INSTRUMENT,
  DEFAULT_READER_FONT_SCALE,
  INSTRUMENT_IDS,
  MAJOR_MUSICAL_KEYS,
  MINOR_MUSICAL_KEYS,
  MUSICAL_KEYS,
  READER_FONT_SCALES,
}

export const COMPOSITION_TYPE_CHORD_SHEET = 'chord-sheet' as const

/** Radix Select sentinel for unselected optional key (never `""`, D24). */
export const NO_KEY_VALUE = 'none' as const

export const ALL_INSTRUMENTS_FILTER_VALUE = 'all' as const

export const ALL_KEYS_FILTER_VALUE = 'all' as const

export const DEFAULT_SORT: ChordSheetSort = 'updated-desc'

export const MAX_TABLE_CHORD_PREVIEW = 5 as const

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
  transposeMin: -11,
  transposeMax: 11,
  contentMin: 1,
  contentMax: 50_000,
  contentCounterThreshold: 40_000,
} as const

export const CHORD_SHEET_SORT_COLUMNS: readonly {
  id: ChordSheetSortColumn
  label: string
  defaultDirection: ChordSheetSortDirection
}[] = [
  { id: 'name', label: 'Nombre', defaultDirection: 'asc' },
  { id: 'instrument', label: 'Instrumento original', defaultDirection: 'asc' },
  { id: 'key', label: 'Tonalidad', defaultDirection: 'asc' },
  { id: 'tempo', label: 'BPM', defaultDirection: 'asc' },
  { id: 'capo', label: 'Capotraste', defaultDirection: 'asc' },
  { id: 'updated', label: 'Modificación', defaultDirection: 'desc' },
] as const

export const CHORD_SHEETS_ROUTES = {
  home: '/',
  list: '/chord-sheets',
  create: '/chord-sheets/new',
  detail: (chordSheetId: string) => `/chord-sheets/${chordSheetId}`,
  edit: (chordSheetId: string) => `/chord-sheets/${chordSheetId}/edit`,
  play: (chordSheetId: string) => `/chord-sheets/${chordSheetId}/play`,
} as const

export const CHORD_LIBRARY_BATCH_SIZE = 24 as const

export const CHORD_SHEET_COPY = {
  // Navigation & Headings
  backToList: 'Volver a hojas de acordes',
  listTitle: 'Hojas de acordes',
  listSubtitle: 'Crea, consulta y organiza tus hojas de acordes para guitarra y piano.',
  createTitle: 'Nueva hoja de acordes',
  editTitle: 'Editar',

  // Create Banner-Card (Spec 005 FR-2)
  createBannerTitle: 'Nueva hoja de acordes',
  createBannerDescription:
    'Escribe acordes entre corchetes, detecta tonalidades y ten tus canciones listas para tocar.',
  createBannerAction: 'Crear hoja',

  // Instrument & Metadata Labels
  instrumentGuitar: 'Guitarra',
  instrumentPiano: 'Piano',
  instrumentFilterLabel: 'Instrumento original',
  allInstrumentsOption: 'Todos los instrumentos',
  noCapo: 'Sin capo',
  noCapoNotApplicable: 'No aplica',
  noKeyOption: 'Sin tonalidad',
  noTempoOption: 'Sin tempo',
  allKeysOption: 'Todas las tonalidades',
  majorKeysGroup: 'Mayores',
  minorKeysGroup: 'Menores',

  // Toolbar & Sortable Table (Spec 005 FR-3..FR-8, Spec 008 FR-9)
  searchLabel: 'Buscar por nombre',
  searchPlaceholder: 'Buscar por nombre…',
  clearSearchLabel: 'Limpiar búsqueda',
  keyFilterLabel: 'Tonalidad',
  sortLabel: 'Ordenar por',
  clearFilters: 'Limpiar filtros',
  tableCaption: 'Lista de hojas de acordes',
  columnName: 'Nombre',
  columnInstrument: 'Instrumento original',
  columnKey: 'Tonalidad',
  columnTempo: 'BPM',
  columnCapo: 'Capotraste',
  columnUpdated: 'Modificación',
  columnActions: 'Acciones',
  columnSortableDescription: 'Ordenable',
  sortDirectionAsc: 'Ascendente',
  sortDirectionDesc: 'Descendente',
  mobileSortDirectionLabel: (direction: ChordSheetSortDirection) =>
    direction === 'asc'
      ? 'Orden ascendente. Cambiar a descendente'
      : 'Orden descendente. Cambiar a ascendente',
  sortStatusAnnouncement: (
    columnLabel: string,
    direction: ChordSheetSortDirection,
    rowCount: number,
  ) =>
    `Ordenado por ${columnLabel}, ${direction === 'asc' ? 'ascendente' : 'descendente'}, ${rowCount} ${rowCount === 1 ? 'fila' : 'filas'}`,

  // Form Sections & Labels
  sectionMetadata: 'Datos musicales de la hoja de acordes',
  sectionContent: 'Contenido de la hoja de acordes',
  fieldName: 'Nombre',
  fieldNamePlaceholder: 'Ej. Lamento Boliviano',
  fieldInstrument: 'Instrumento original',
  fieldKey: 'Tonalidad',
  fieldTempo: 'Tempo (BPM)',
  fieldTempoPlaceholder: 'Ej. 120',
  fieldTempoUnit: 'BPM',
  fieldCapo: 'Capotraste',
  fieldContentPlaceholder:
    '[Verso]\n[Am]      [G]\nEscribe tus acordes\n[C]       [F]\nsobre la letra…',
  fieldContentFormatHint:
    'Usa corchetes para acordes (ej. [Am], [G]) para detectarlos automáticamente.',
  contentAriaLabel: 'Contenido de la hoja de acordes',

  // Form Buttons
  cancel: 'Cancelar',
  createSubmit: 'Guardar hoja de acordes',
  editSubmit: 'Guardar cambios',
  saving: 'Guardando…',

  // Card & Detail Actions
  playAction: 'Reproducir',
  playSheetAriaLabel: (name: string) => `Reproducir ${name}`,
  editAction: 'Editar',
  deleteAction: 'Eliminar',
  deletingAction: 'Eliminando…',
  retryAction: 'Reintentar',

  // Empty & Error States
  emptyLibraryTitle: 'Aún no tienes hojas de acordes',
  emptyLibraryDescription:
    'Usa el botón «Nueva hoja de acordes» arriba para crear tu primera canción y tener tus acordes listos para tocar.',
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

  // Unbracketed Chords Detection & Adjustment (Spec 011)
  unbracketedBannerRegionAriaLabel: 'Sugerencia de acordes sin corchetes',
  unbracketedBannerLabel: (count: number, preview: string) =>
    count === 1
      ? `Detectamos 1 acorde sin corchetes (${preview})`
      : `Detectamos ${count} acordes sin corchetes (${preview})`,
  unbracketedBannerAdjustAction: (count: number) =>
    count === 1 ? 'Ajustar acorde' : 'Ajustar acordes',
  unbracketedBannerIgnoreAction: 'Ignorar',
  unbracketedIgnoredAnnouncement:
    'Sugerencia de acordes sin corchetes ignorada.',
  unbracketedDialogTitle: '¿Ajustar acordes sin corchetes antes de guardar?',
  unbracketedDialogDescription: (
    count: number,
    lineCount: number,
    preview: string,
  ) =>
    count === 1
      ? `Detectamos 1 acorde sin corchetes (${preview}). Envolverlo en [ ] permite ver su diagrama, transponer y detectar la tonalidad automáticamente.`
      : lineCount === 1
        ? `Detectamos ${count} acordes sin corchetes en 1 línea (${preview}). Envolverlos en [ ] permite ver sus diagramas, transponer y detectar la tonalidad automáticamente.`
        : `Detectamos ${count} acordes sin corchetes en ${lineCount} líneas (${preview}). Envolverlos en [ ] permite ver sus diagramas, transponer y detectar la tonalidad automáticamente.`,
  unbracketedDialogAccept: 'Ajustar y guardar',
  unbracketedDialogDecline: 'Guardar sin ajustar',
  undoAction: 'Deshacer',
  toastUnbracketedChordsAdjusted: (count: number) =>
    count === 1
      ? '1 acorde ajustado con corchetes.'
      : `${count} acordes ajustados con corchetes.`,
  toastUnbracketedChordsUndone: 'Ajuste de acordes deshecho.',
  toastUnbracketedUndoUnavailable:
    'No se pudo deshacer porque el contenido cambió después del ajuste.',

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
    nameSingleLine: 'El nombre debe ser de una sola línea sin tabulaciones.',
    tempoInvalid: 'Ingresa un tempo entero entre 20 y 300 BPM.',
    capoInvalid: 'Selecciona un traste válido (0 a 12).',
    contentRequired: 'El contenido es obligatorio.',
    contentMax: 'El contenido no puede superar los 50,000 caracteres.',
  },

  // Chord Library & Used Chords Panels (Spec 003 v1.2.1 FR-18..FR-22)
  chordToolsAriaLabel: 'Herramientas de acordes',
  usedChordsTitle: 'Acordes en esta hoja',
  usedChordsTabLabel: 'En esta hoja',
  usedChordsEmpty:
    'Escribe acordes entre corchetes (ej. [Am], [G]) en el contenido para ver sus diagramas aquí.',
  chordLibraryTitle: 'Biblioteca de acordes',
  chordLibraryTabLabel: 'Biblioteca',
  chordLibrarySearchLabel: 'Buscar acorde',
  chordLibrarySearchPlaceholder: 'Buscar acorde…',
  chordLibraryAllRoots: 'Todas',
  chordLibraryQualityLabel: 'Tipo de acorde',
  chordLibraryAllQualities: 'Todos',
  chordLibraryEmpty: 'No encontramos acordes con esos filtros.',
  chordLibraryShowMore: 'Mostrar más',
  capoRelativeNote: 'Posiciones relativas al capo',
  capoBarLabel: (capo: number) => `Capo ${capo}`,
  fretShortLabel: (fret: number) => `Tr. ${fret}`,
  highFretNote: 'Traste alto (> 19)',
  soundsLikeLabel: (transposed: string) => `Suena como ${transposed}`,
  baseVoicingNote: 'Digitación base',
  diagramUnavailable: 'Diagrama no disponible',
  insertChordAction: 'Insertar',
  insertChordAriaLabel: (symbol: string) => `Insertar acorde ${symbol}`,
  previousVoicingLabel: (symbol: string) => `Posición anterior de ${symbol}`,
  nextVoicingLabel: (symbol: string) => `Siguiente posición de ${symbol}`,
  toastChordInserted: (symbol: string) => `Acorde ${symbol} insertado.`,
  toastContentLimitReached:
    'No hay espacio disponible: el límite es de 50,000 caracteres.',
  mobileDrawerTitle: 'Herramientas de acordes',
  mobileDrawerDescription:
    'Consulta los acordes detectados en tu hoja o inserta nuevos desde la biblioteca.',
  // 3-Panel Collapsible Studio Editor (Spec 003 v1.4.0–v1.4.1 FR-18)
  editorPanelsGroupAriaLabel: 'Controles de paneles',
  editorChordsButtonLabel: 'Acordes',
  editorHideChordsLabel: 'Ocultar acordes',
  editorShowChordsLabel: (count: number) =>
    count > 0 ? `Mostrar acordes (${count})` : 'Mostrar acordes',
  editorMetadataButtonLabel: 'Información',
  editorHideMetadataLabel: 'Ocultar información',
  editorShowMetadataLabel: 'Mostrar información',
  editorOpenMetadataHudLabel: 'Editar información de la hoja',
  editorShowMetadataErrorLabel: 'Mostrar información (hay errores por corregir)',
  metadataPanelAriaLabel: 'Información de la hoja de acordes',
  metadataPanelSubtitle: 'Nombre, instrumento original, tonalidad, tempo y capotraste.',
  metadataPanelSubtitlePiano: 'Nombre, instrumento original, tonalidad y tempo.',
  metadataDrawerTitle: 'Información de la hoja',
  metadataDrawerDescription:
    'Edita el nombre, instrumento original, tonalidad, tempo y capotraste de esta hoja de acordes.',
  metadataDrawerDescriptionPiano:
    'Edita el nombre, instrumento original, tonalidad y tempo de esta hoja de acordes.',
  chordTabsAriaLabel: 'Vistas de acordes',
  untitledBadge: 'Sin nombre',
  detailHideChords: 'Ocultar acordes',
  detailShowChords: (count: number) => `Mostrar acordes (${count})`,
  // Detail Live Reading Studio (Spec 006 FR-2..FR-8)
  detailInfoButtonLabel: 'Información de la hoja de acordes',
  detailInfoTitle: 'Detalles de la hoja',
  detailInfoChordsCount: (count: number) =>
    count === 1 ? '1 acorde único' : `${count} acordes únicos`,
  detailInfoNoChords: 'Sin acordes detectados',
  detailInfoTransposedKey: (fromKey: string, toKey: string) =>
    `${fromKey} → ${toKey}`,
  detailChordsDrawerDescription:
    'Consulta los diagramas de los acordes usados en esta hoja.',
  detailReaderEmptyState: 'Esta hoja de acordes no tiene contenido para mostrar.',
  detailFontScaleGroupLabel: 'Tamaño del texto',
  detailFontScaleDecrease: 'Reducir tamaño del texto',
  detailFontScaleIncrease: 'Aumentar tamaño del texto',
  detailFontScaleReset: 'Restablecer tamaño del texto al 100%',
  detailTransposeStatus: (offsetLabel: string) =>
    offsetLabel === '0'
      ? 'Transposición restablecida al tono original'
      : `Transpuesto a ${offsetLabel} semitonos`,
  detailFontScaleStatus: (percentageLabel: string) =>
    `Tamaño del texto ajustado al ${percentageLabel}`,
  // Custom Content Editor, Hybrid ChordPro Reader & Transposition (Spec 003 v1.5.0 FR-24)
  contentViewModeAriaLabel: 'Modo de vista del contenido',
  contentViewWriteLabel: 'Escritura',
  contentViewReadLabel: 'Lectura',
  sectionsBarAriaLabel: 'Insertar sección de estructura',
  insertSectionAriaLabel: (section: string) => `Insertar sección ${section}`,
  readerAriaLabel: 'Vista de lectura de la hoja de acordes',
  readerEmptyState:
    'Aún no hay contenido para previsualizar. Cambia a Escritura para empezar tu hoja de acordes.',
  readerChordAriaLabel: (symbol: string) =>
    `Ver diagrama del acorde ${symbol}`,
  transposeToolbarAriaLabel: 'Controles de transposición en lectura',
  transposeLabel: 'Transponer',
  transposeDownLabel: 'Bajar un semitono',
  transposeUpLabel: 'Subir un semitono',
  transposeResetLabel: 'Restablecer',
  transposeApplyLabel: 'Aplicar transposición',
  transposePreviewHint:
    'Solo vista previa — pulsa Aplicar para modificar la hoja',
  transposeNoChordsHint: 'Sin acordes para transponer',
  transposePendingWriteBadge: (offset: string) => `Lectura: ${offset} st`,
  transposeSidebarNotice: (offset: string) => `Vista transpuesta (${offset} st)`,
  transposeOriginalChordLabel: (symbol: string) => `Original: ${symbol}`,
  transposeApplyDialogTitle: '¿Aplicar transposición a la hoja de acordes?',
  transposeApplyDialogDescription: (offset: string) =>
    `Se transpondrán todos los acordes del contenido en ${offset} semitonos.`,
  transposeApplyKeyUpdateNote: (fromKey: string, toKey: string) =>
    `La tonalidad también se actualizará de ${fromKey} a ${toKey}.`,
  transposeApplySaveReminder:
    'El cambio se aplicará en el editor; recuerda guardar para conservarlo.',
  transposeApplyConfirmAction: 'Aplicar transposición',
  transposeSubmitDialogTitle: 'Tienes una transposición visual sin aplicar',
  transposeSubmitDialogDescription: (offset: string) =>
    `Estás previsualizando la hoja transpuesta en ${offset} semitonos. ¿Quieres aplicar esta transposición antes de guardar o guardar con el tono original?`,
  transposeSubmitApplyAndSave: 'Aplicar y guardar',
  transposeSubmitKeepOriginal: 'Guardar tono original',
  toastTranspositionApplied: (offset: string) =>
    `Transposición aplicada (${offset} st). Guarda los cambios para conservarla.`,
  chordModalDescription: (
    symbol: string,
    instrument: InstrumentId = 'guitar',
  ) => getInstrumentMetadata(instrument).modalDescription(symbol),
  readModeInsertDisabledHint:
    'Cambia a Escritura para insertar acordes en el contenido.',
  transposeInsertDisabledHint:
    'Restablece o aplica la transposición para insertar desde esta lista.',

  // Piano Instrument Support & Multi-Instrument Reading (Spec 008)
  viewInstrumentGroupLabel: 'Instrumento de visualización',
  viewInstrumentOriginalTag: 'Original',
  viewInstrumentStatus: (instrumentLabel: string) =>
    `Mostrando acordes para ${instrumentLabel}`,
  viewInstrumentCapoAdaptedStatus: (instrumentLabel: string, capo: number) =>
    `Mostrando acordes para ${instrumentLabel}. Acordes adaptados al tono real (capo ${capo})`,
  viewInstrumentCapoRelativeStatus: (instrumentLabel: string, capo: number) =>
    `Mostrando acordes para ${instrumentLabel}. Posiciones relativas al capo ${capo}`,
  detailOriginalInstrumentBadge: (instrumentLabel: string) =>
    `Instrumento original: ${instrumentLabel}`,
  detailViewingInstrumentLabel: 'Viendo en',
  capoAdaptedNotice: (capo: number) => `Adaptado al tono real (capo ${capo})`,
  capoAdaptedShortBadge: (capo: number) => `Adaptado (capo ${capo})`,
  capoAdaptedAndTransposedNotice: (capo: number, offset: string) =>
    `Adaptado al tono real (capo ${capo}) · ${offset} st`,
  pianoSlashHandsHint: 'MI 5 · MD',
  capoConversionTitle: '¿Transponer los acordes al cambiar a piano?',
  capoConversionDescription: (
    capo: number,
    exampleFrom: string,
    exampleTo: string,
  ) =>
    `Esta hoja tiene capotraste en el traste ${capo}. En piano no se usa capotraste: puedes transponer los acordes al tono real (ej. [${exampleFrom}] → [${exampleTo}]) o mantener los acordes escritos tal cual.`,
  capoConversionKeyNote: (fromKey: string, toKey: string) =>
    `La tonalidad también se actualizará de ${fromKey} a ${toKey}.`,
  capoConversionSaveReminder:
    'El cambio se aplicará en el editor; guarda los cambios para conservarlo o descártalos si deseas volver atrás.',
  capoConversionTransposeAction: 'Transponer acordes',
  capoConversionKeepAction: 'Mantener acordes originales',
  toastCapoTransposedToPiano: (capo: number) =>
    `Instrumento cambiado a Piano y acordes transpuestos (+${capo} st).`,
  toastSwitchedToPianoKept:
    'Instrumento cambiado a Piano manteniendo los acordes originales.',

  // Chord Sheet Playback Viewer (Spec 010 FR-1..FR-10)
  playbackLoadingAriaLabel: 'Cargando visor de reproducción…',
  playbackExitLabel: 'Salir',
  playbackExitAriaLabel: 'Salir del visor de reproducción',
  playbackCanvasAriaLabel: 'Visor de reproducción de la hoja de acordes',
  playbackControlsRegionAriaLabel: 'Controles de reproducción',
  playbackTransportGroupAriaLabel: 'Transporte',
  playbackSpeedGroupAriaLabel: 'Velocidad',
  playbackTransposeGroupAriaLabel: 'Transposición',
  playbackTransposeResetAriaLabel: 'Restablecer transposición al tono original',
  playbackDisplayGroupAriaLabel: 'Visualización',
  playbackPlayLabel: 'Iniciar',
  playbackPlayTooltip: 'Iniciar (Espacio)',
  playbackPauseLabel: 'Pausar',
  playbackPauseTooltip: 'Pausar (Espacio)',
  playbackRestartLabel: 'Reiniciar',
  playbackRestartTooltip: 'Reiniciar (Espacio)',
  playbackScrollToTopLabel: 'Volver al inicio',
  playbackSpeedLabel: 'Velocidad de desplazamiento',
  playbackSpeedSlowCue: 'Lento',
  playbackSpeedFastCue: 'Rápido',
  playbackSpeedValueText: (speed: number) =>
    `Velocidad ${formatPlaybackSpeed(speed)} de 10`,
  playbackChordsLabel: 'Acordes',
  playbackChordsToggleAriaLabel: 'Mostrar acordes',
  playbackDiagramsLabel: 'Diagramas',
  playbackDiagramsToggleAriaLabel: 'Mostrar diagramas de acordes',
  playbackNoChordsHint: 'Esta hoja no tiene acordes',
  playbackEnterFullscreenLabel: 'Pantalla completa',
  playbackExitFullscreenLabel: 'Salir de pantalla completa',
  playbackHideControlsLabel: 'Ocultar controles',
  playbackShowControlsLabel: 'Mostrar controles',
  playbackHiddenChordsOnlyNotice:
    'Esta hoja solo contiene acordes y actualmente están ocultos.',
  playbackShowChordsCta: 'Mostrar acordes',
  playbackStatus: {
    started: 'Desplazamiento automático iniciado',
    paused: 'Desplazamiento automático pausado',
    reachedEnd: 'Fin de la hoja de acordes',
    returnedToTop: 'De vuelta al inicio de la hoja',
    chordsShown: 'Acordes visibles en esta sesión',
    chordsHidden: 'Acordes ocultos en esta sesión',
    diagramsShown: 'Diagramas de acordes visibles en esta sesión',
    diagramsHidden: 'Diagramas de acordes ocultos en esta sesión',
    fullscreenEntered: 'Pantalla completa activada',
    fullscreenExited: 'Pantalla completa desactivada',
    controlsHidden: 'Controles ocultos',
    controlsVisible: 'Controles visibles',
    alreadyFitsScreen: 'La hoja ya cabe completa en pantalla.',
  },
} as const
