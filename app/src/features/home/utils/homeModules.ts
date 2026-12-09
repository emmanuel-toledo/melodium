import type {
  HomeNavModuleItem,
  HomeUpcomingModuleItem,
} from '../interfaces/home.interface'

export const HOME_COPY = {
  description:
    'Tu espacio para centralizar, escribir y organizar tus composiciones musicales en un solo lugar.',
  bentoHeading: 'Módulos y cuenta',
  accountTitle: 'Mi cuenta',
  googleAccountLabel: 'Cuenta de Google',
  logoutLabel: 'Cerrar sesión',
  loggingOutLabel: 'Cerrando sesión…',
  fallbackAccountName: 'Músico',
} as const

export const HOME_HERO_MODULE: HomeNavModuleItem = {
  id: 'chord-sheets',
  to: '/chord-sheets',
  title: 'Hojas de acordes',
  description:
    'Escribe y organiza tus canciones con acordes, letras y estructura.',
  badgeLabel: 'Disponible',
  variant: 'hero',
  icon: 'music',
  decorativePreview: 'Am · G · C · F',
}

export const HOME_CHORD_LIBRARY_MODULE: HomeNavModuleItem = {
  id: 'chord-library',
  to: '/chord-library',
  title: 'Biblioteca de acordes',
  description:
    'Explora, filtra y escucha acordes con sus digitaciones e inversiones por instrumento.',
  badgeLabel: 'Disponible',
  variant: 'active',
  icon: 'book-audio',
  decorativePreview: 'Guitarra · Piano',
}

export const HOME_UPCOMING_MODULES: readonly HomeUpcomingModuleItem[] = [
  {
    id: 'compositions',
    toastId: 'home-module-compositions',
    title: 'Mis composiciones',
    description:
      'Consulta, busca y retoma todas tus composiciones guardadas.',
    badgeLabel: 'Próximamente',
    toastMessage: 'Mis composiciones estarán disponibles próximamente.',
    variant: 'upcoming',
    icon: 'folder-music',
  },
  {
    id: 'setlists',
    toastId: 'home-module-setlists',
    title: 'Repertorios',
    description:
      'Agrupa tus canciones en listas para ensayos, clases o en vivo.',
    badgeLabel: 'Próximamente',
    toastMessage: 'Repertorios estarán disponibles próximamente.',
    variant: 'upcoming',
    icon: 'list-music',
  },
  {
    id: 'tabs',
    toastId: 'home-module-tabs',
    title: 'Tablaturas',
    description:
      'Crea y consulta tablaturas para guitarra y bajo por cuerdas y trastes.',
    badgeLabel: 'Próximamente',
    toastMessage: 'Tablaturas estarán disponibles próximamente.',
    variant: 'upcoming',
    icon: 'guitar',
  },
  {
    id: 'sheet-music',
    toastId: 'home-module-sheet-music',
    title: 'Partituras',
    description:
      'Redacta y conserva tus obras en notación musical estándar.',
    badgeLabel: 'Próximamente',
    toastMessage: 'Partituras estarán disponibles próximamente.',
    variant: 'upcoming',
    icon: 'file-music',
  },
] as const

export const HOME_MODULES = [
  HOME_HERO_MODULE,
  HOME_CHORD_LIBRARY_MODULE,
  ...HOME_UPCOMING_MODULES,
] as const
