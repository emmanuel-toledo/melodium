export const CHORD_LIBRARY_ROUTE = '/chord-library' as const

export const CHORD_LIBRARY_BATCH_SIZE = 24 as const

export const CHORD_LIBRARY_COPY = {
  pageTitle: 'Biblioteca de acordes',
  pageSubtitle:
    'Explora, filtra y escucha acordes con sus digitaciones e inversiones por instrumento.',
  loadingFallback: 'Cargando biblioteca de acordes…',

  // Instrument & Left-Handed Header Controls
  instrumentGroupLabel: 'Instrumento',
  leftHandedLabel: 'Modo zurdo',
  leftHandedHint: 'Invierte el diapasón de guitarra (preferencia global)',
  leftHandedEnabledStatus: 'Modo zurdo activado para guitarra',
  leftHandedDisabledStatus: 'Modo zurdo desactivado para guitarra',
  leftHandedModalBadge: 'Vista para zurdos',

  // Toolbar Filters
  searchLabel: 'Buscar acorde',
  searchPlaceholder: 'Buscar acorde (ej. Am, Bb, G/B, Dsus4)…',
  clearSearchLabel: 'Limpiar búsqueda',
  rootGroupLabel: 'Filtrar por nota raíz',
  allRootsLabel: 'Todas',
  qualityLabel: 'Tipo de acorde',
  allQualitiesLabel: 'Todas las cualidades',
  clearFilters: 'Limpiar filtros',

  // Status & Pagination
  statusZero: (instrumentLabel: string) => `0 acordes · ${instrumentLabel}`,
  statusSlashResult: (instrumentLabel: string) =>
    `1 acorde con bajo invertido · ${instrumentLabel}`,
  statusPartial: (visible: number, total: number, instrumentLabel: string) =>
    `Mostrando ${visible} de ${total} acordes · ${instrumentLabel}`,
  statusTotal: (total: number, instrumentLabel: string) =>
    `${total === 1 ? '1 acorde' : `${total} acordes`} · ${instrumentLabel}`,
  showMore: (remaining: number) => `Mostrar más (${remaining})`,

  // Dynamic Slash & Empty State
  slashBadge: 'Bajo invertido',
  emptyTitle: 'No encontramos acordes con esos filtros.',
  emptyDescription:
    'Prueba con otra notación (ej. Am, Bb, G/B, Dsus4) o limpia los filtros activos.',
  hiddenSlashHint: (symbol: string) =>
    `El acorde ${symbol} existe, pero está oculto por tus filtros de nota raíz o cualidad.`,
  revealSlashAction: (symbol: string) =>
    `Ver ${symbol} (limpiar raíz y cualidad)`,

  // Detail Modal & Comparison
  modalViewGroupLabel: 'Vista del acorde',
  compareTabLabel: 'Comparar',
  equivalentPill: (canonical: string) => `Equivale a ${canonical}`,
  playAction: 'Escuchar',
  stopAction: 'Detener',
  arpeggioAction: 'Arpegio',
  notesHeading: 'Notas',
  intervalsHeading: 'Intervalos',
  rootNoteCue: 'Raíz',
  slashBassInversionCue: (note: string, degree: string) => {
    const alteredLabels: Record<string, string> = {
      b3: '3ª menor',
      b5: '5ª disminuida',
      '#5': '5ª aumentada',
      b7: '7ª menor',
    }
    const degreeLabel = Object.hasOwn(alteredLabels, degree)
      ? alteredLabels[degree]
      : `${degree}ª`
    return `Bajo en ${note} (${degreeLabel} del acorde)`
  },
  slashBassExternalCue: (note: string) => `Bajo en ${note} (bajo externo)`,
  voicingOrdinal: (index: number, total: number) => `${index + 1} / ${total}`,
  voicingActiveLabel: 'Activa',
  voicingSelectAction: 'Usar',
  voicingSelectAriaLabel: (symbol: string, label: string) =>
    `Seleccionar ${label} de ${symbol} como posición activa`,
  voicingPlayAriaLabel: (symbol: string, label: string) =>
    `Escuchar ${symbol} (${label})`,
  voicingStopAriaLabel: (symbol: string, label: string) =>
    `Detener audio de ${symbol} (${label})`,
  voicingArpeggioAriaLabel: (symbol: string, label: string) =>
    `Escuchar arpegio de ${symbol} (${label})`,
  voicingCountBadge: (count: number, singular: string, plural: string) =>
    `${count} ${count === 1 ? singular : plural}`,
  comparisonUnavailable: 'Diagrama no disponible para este instrumento.',
} as const
