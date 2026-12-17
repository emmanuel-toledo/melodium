import {
  formatPlaybackSpeed,
  READER_FONT_SCALES,
  type AccentColor,
  type ReaderFontScale,
  type ResolvedTheme,
  type StudioPanelMode,
  type ThemePreference,
} from '@/shared/constants/preferences'
import type {
  AccentColorOption,
  FontScaleOption,
  StudioPanelGroup,
  StudioPanelModeOption,
  StudioPanelOption,
  ThemeCardOption,
} from '../interfaces/settings.interface'

export const SETTINGS_ROUTE_PATH = '/settings' as const

export const SETTINGS_TOAST_IDS = {
  resetSuccess: 'settings-reset-success',
  resetOffline: 'settings-reset-offline',
  syncError: 'settings-sync-error',
} as const

export const THEME_CARD_OPTIONS: readonly ThemeCardOption[] = [
  {
    id: 'system',
    label: 'Sistema',
    description: 'Sigue a tu dispositivo',
  },
  {
    id: 'light',
    label: 'Modo día',
    description: 'Interfaz clara de alto contraste',
  },
  {
    id: 'dark',
    label: 'Modo noche',
    description: 'Ideal para ensayos y poca luz',
  },
] as const

export const ACCENT_COLOR_OPTIONS: readonly AccentColorOption[] = [
  {
    id: 'violet',
    label: 'Violeta Estudio',
    lightSwatch: 'oklch(0.505 0.245 276.9)',
    darkSwatch: 'oklch(0.74 0.175 285)',
  },
  {
    id: 'indigo',
    label: 'Índigo Eléctrico',
    lightSwatch: 'oklch(0.48 0.21 258)',
    darkSwatch: 'oklch(0.74 0.155 255)',
  },
  {
    id: 'emerald',
    label: 'Esmeralda Acústica',
    lightSwatch: 'oklch(0.45 0.135 162)',
    darkSwatch: 'oklch(0.75 0.145 162)',
  },
  {
    id: 'amber',
    label: 'Ámbar Vintage',
    lightSwatch: 'oklch(0.47 0.15 48)',
    darkSwatch: 'oklch(0.78 0.15 70)',
  },
  {
    id: 'coral',
    label: 'Coral Escenario',
    lightSwatch: 'oklch(0.49 0.195 16)',
    darkSwatch: 'oklch(0.74 0.165 16)',
  },
] as const

export const FONT_SCALE_OPTIONS: readonly FontScaleOption[] = READER_FONT_SCALES

export const STUDIO_PANEL_MODE_OPTIONS: readonly StudioPanelModeOption[] = [
  { id: 'auto', label: 'Automático' },
  { id: 'open', label: 'Abierto' },
  { id: 'closed', label: 'Cerrado' },
] as const

export const STUDIO_PANEL_OPTIONS: readonly StudioPanelOption[] = [
  {
    field: 'detailChordsPanelMode',
    label: 'Panel de acordes en lectura',
    description:
      'Panel lateral «Acordes en esta hoja» al consultar una hoja de acordes.',
  },
  {
    field: 'editorLeftPanelMode',
    label: 'Panel de acordes en el editor',
    description:
      'Herramientas y biblioteca de acordes al crear o editar una hoja de acordes.',
  },
  {
    field: 'editorRightPanelMode',
    label: 'Panel de información en el editor',
    description:
      'Datos musicales (tonalidad, BPM y capotraste) en el editor de hojas de acordes.',
  },
] as const

export const STUDIO_PANEL_GROUPS: readonly StudioPanelGroup[] = [
  {
    id: 'chord-sheets',
    moduleLabel: 'Hojas de acordes',
    panels: STUDIO_PANEL_OPTIONS,
  },
] as const

export const PREVIEW_CHORD_SNIPPET = {
  section: 'Coro',
  lines: [
    { chords: ['C', 'G'], lyric: 'Toca cada canción con claridad' },
    { chords: ['Am', 'F'], lyric: 'desde cualquier escenario' },
  ],
} as const

export const PREVIEW_PLAYBACK_SNIPPET = {
  section: 'Verso',
  blocks: [
    {
      id: 'active',
      chords: ['Em', 'Bm'],
      lyric: 'Sigue cada compás sin perder la línea',
    },
    {
      id: 'next',
      chords: ['C', 'D'],
      lyric: 'mientras avanzas al ritmo del escenario',
    },
  ],
} as const

export function getPlaybackSpeedPaceLabel(
  speed: number,
): 'Lento' | 'Moderado' | 'Rápido' {
  if (speed <= 2.5) return 'Lento'
  if (speed <= 6.5) return 'Moderado'
  return 'Rápido'
}

export const PREVIEW_PLAYBACK_CHORD_VOICINGS = [
  {
    symbol: 'Em',
    frets: [0, 2, 2, 0, 0, 0] as const,
  },
  {
    symbol: 'Bm',
    frets: [-1, 2, 4, 4, 3, 2] as const,
  },
] as const

export const PREVIEW_C_MAJOR_VOICING = {
  symbol: 'C',
  frets: [-1, 3, 2, 0, 1, 0] as const,
  fingers: [0, 3, 2, 0, 1, 0] as const,
} as const

const ACCENT_LABEL_MAP: Record<AccentColor, string> = {
  violet: 'Violeta Estudio',
  indigo: 'Índigo Eléctrico',
  emerald: 'Esmeralda Acústica',
  amber: 'Ámbar Vintage',
  coral: 'Coral Escenario',
}

const PANEL_MODE_LABEL_MAP: Record<StudioPanelMode, string> = {
  auto: 'Automático',
  open: 'Abierto',
  closed: 'Cerrado',
}

const FONT_SCALE_LABEL_MAP: Record<ReaderFontScale, string> = {
  sm: '88%',
  md: '100%',
  lg: '119%',
  xl: '138%',
}

export const SETTINGS_COPY = {
  pageTitle: 'Configuración',
  pageSubtitle:
    'Personaliza la apariencia, la lectura musical y tu cuenta. Tus preferencias se sincronizan entre tus dispositivos.',
  routeLoading: 'Cargando configuración…',

  syncLoading: 'Cargando preferencias…',
  syncSaving: 'Guardando…',
  syncSynced: 'Sincronizado',
  syncErrorBadge: 'Sin sincronizar',
  syncRetryButton: 'Reintentar',

  appearanceHeading: 'Apariencia',
  appearanceDescription:
    'Elige el tema visual y el color de acento de Melodium.',
  themeLabel: 'Tema del sitio',
  themeHelper:
    'También puedes alternar el tema rápidamente desde la barra superior.',
  systemThemeSubtitle: (systemTheme: ResolvedTheme) =>
    `Sigue a tu dispositivo · Actualmente: ${systemTheme === 'dark' ? 'Modo noche' : 'Modo día'}`,
  accentLabel: 'Color de acento',

  studioHeading: 'Lectura y estudio musical',
  studioDescription:
    'Ajusta cómo se muestran tus hojas de acordes, diagramas de guitarra y paneles de trabajo.',
  fontScaleLabel: 'Tamaño de texto en lectura',
  leftHandedLabel: 'Modo zurdo en diagramas',
  leftHandedDescription:
    'Invierte el orden de las cuerdas en los diagramas de guitarra (1ª a 6ª de izquierda a derecha).',
  previewTitle: 'Vista previa en vivo',
  previewRightHandedCaption: 'Diestro (6ª → 1ª)',
  previewLeftHandedCaption: 'Zurdo (1ª → 6ª)',
  previewChordAriaLabel: (leftHanded: boolean) =>
    leftHanded
      ? 'Vista previa del acorde C en guitarra, vista para zurdos'
      : 'Vista previa del acorde C en guitarra, vista para diestros',
  panelsHeading: 'Paneles del estudio',
  panelsHelper:
    'Automático adapta los paneles según el ancho de pantalla. Se aplican al abrir cada estudio en pantallas de escritorio.',
  panelsModuleBadge: 'Módulo',

  playbackHeading: 'Visor de reproducción',
  playbackHelper:
    'Define cómo se abre el visor a pantalla completa. Los cambios de acordes, diagramas, velocidad y texto durante una sesión no alteran estos valores.',
  playbackShowChordsLabel: 'Mostrar acordes al iniciar',
  playbackShowChordsDescription:
    'Muestra los acordes sobre la letra al abrir el visor de reproducción.',
  playbackShowChordDiagramsLabel: 'Mostrar diagramas de acordes al iniciar',
  playbackShowChordDiagramsDescription:
    'Abre el panel lateral con los diagramas de acordes al iniciar el visor en escritorio. En móvil queda disponible desde el botón Diagramas.',
  playbackHighlightLabel: 'Resaltar línea actual',
  playbackHighlightDescription:
    'Destaca visualmente la línea que corresponde a la posición actual del desplazamiento.',
  playbackSpeedLabel: 'Velocidad predeterminada de desplazamiento',
  playbackSpeedDescription:
    'Velocidad inicial del desplazamiento automático (1 a 10).',
  playbackSpeedSlowCue: 'Lento',
  playbackSpeedFastCue: 'Rápido',
  playbackSpeedValueText: (speed: number) =>
    `Velocidad ${formatPlaybackSpeed(speed)} de 10 (${getPlaybackSpeedPaceLabel(speed)})`,
  playbackPreviewTitle: 'Vista previa del visor',
  playbackPreviewChordsVisibleBadge: 'Con acordes',
  playbackPreviewChordsHiddenBadge: 'Solo letra',
  playbackPreviewDiagramsOnBadge: 'Con diagramas',
  playbackPreviewHighlightOnBadge: 'Resaltado activo',
  playbackPreviewHighlightOffBadge: 'Sin resaltado',

  accountSectionHeading: 'Cuenta y restablecimiento',
  accountCardTitle: 'Cuenta conectada',
  googleAccountBadge: 'Cuenta de Google',
  logoutLabel: 'Cerrar sesión',
  loggingOutLabel: 'Cerrando sesión…',

  resetTitle: 'Restablecer preferencias',
  resetDescription:
    'Vuelve el tema, el color de acento, el tamaño de lectura, el modo zurdo, los paneles del estudio y el visor de reproducción (acordes visibles, diagramas ocultos, velocidad 3, resaltado activo) a sus valores originales. Tus hojas de acordes no se verán afectadas.',
  resetButton: 'Restablecer preferencias',
  resetAlreadyDefault: 'Ya estás usando los valores predeterminados',
  resetDialogTitle: '¿Restablecer tus preferencias?',
  resetDialogDescription:
    'Se restaurarán el tema (Sistema), el color de acento (Violeta Estudio), el tamaño de texto (100%), el modo zurdo (desactivado), los paneles del estudio (Automático) y el visor de reproducción (acordes visibles, diagramas ocultos, velocidad 3, resaltado activo) en todos tus dispositivos. Tus hojas de acordes permanecerán intactas.',
  resetDialogCancel: 'Cancelar',
  resetDialogConfirm: 'Sí, restablecer',

  toastResetSuccess: 'Preferencias restablecidas.',
  toastResetOffline:
    'Preferencias restablecidas en este dispositivo. Se sincronizarán al recuperar conexión.',
  toastSyncError:
    'No pudimos sincronizar tus preferencias. Tus cambios siguen activos en este dispositivo.',

  announcements: {
    theme: (theme: ThemePreference, systemTheme: ResolvedTheme) => {
      if (theme === 'system') {
        const current = systemTheme === 'dark' ? 'Modo noche' : 'Modo día'
        return `Tema cambiado a Sistema (actualmente ${current})`
      }
      return theme === 'light'
        ? 'Tema cambiado a Modo día'
        : 'Tema cambiado a Modo noche'
    },
    accent: (accent: AccentColor) =>
      `Color de acento cambiado a ${ACCENT_LABEL_MAP[accent]}`,
    fontScale: (scale: ReaderFontScale) =>
      `Tamaño de texto ajustado al ${FONT_SCALE_LABEL_MAP[scale]}`,
    leftHanded: (enabled: boolean) =>
      enabled ? 'Modo zurdo activado' : 'Modo zurdo desactivado',
    panel: (panelLabel: string, mode: StudioPanelMode) =>
      `${panelLabel}: ${PANEL_MODE_LABEL_MAP[mode]}`,
    playbackShowChords: (enabled: boolean) =>
      enabled
        ? 'Mostrar acordes al iniciar activado'
        : 'Mostrar acordes al iniciar desactivado',
    playbackShowChordDiagrams: (enabled: boolean) =>
      enabled
        ? 'Mostrar diagramas de acordes al iniciar activado'
        : 'Mostrar diagramas de acordes al iniciar desactivado',
    playbackHighlight: (enabled: boolean) =>
      enabled
        ? 'Resaltado de línea actual activado'
        : 'Resaltado de línea actual desactivado',
    playbackScrollSpeed: (speed: number) =>
      `Velocidad predeterminada ajustada a ${formatPlaybackSpeed(speed)} de 10`,
    reset: 'Preferencias restablecidas',
    retrying: 'Reintentando sincronización…',
    synced: 'Preferencias sincronizadas.',
    syncError: 'Error al sincronizar preferencias.',
  },
} as const
