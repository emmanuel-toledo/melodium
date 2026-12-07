import { Monitor, Moon, Sun } from 'lucide-react'
import {
  usePreferencesStore,
  type ThemePreference,
} from '@/shared/stores/preferences.store'
import { cn } from '@/shared/utils/cn'

const CYCLE: ThemePreference[] = ['system', 'light', 'dark']

const NAMES: Record<ThemePreference, string> = {
  system: 'sistema',
  light: 'modo día',
  dark: 'modo noche',
}

/**
 * Cycles theme: sistema → modo día → modo noche → sistema.
 * Lives in the root layout header as a quick shortcut synchronized
 * bidirectionally with `/settings` theme preview cards (Spec 007 FR-3).
 */
export function ThemeToggle({ className }: { className?: string }) {
  const theme = usePreferencesStore((state) => state.theme)
  const systemTheme = usePreferencesStore((state) => state.systemTheme)
  const setTheme = usePreferencesStore((state) => state.setTheme)
  const announce = usePreferencesStore((state) => state.announce)

  const currentIndex = CYCLE.indexOf(theme)
  const next = CYCLE[(currentIndex + 1) % CYCLE.length]
  const Icon = theme === 'system' ? Monitor : theme === 'light' ? Sun : Moon

  const handleToggle = () => {
    setTheme(next)
    if (next === 'system') {
      const resolvedLabel = systemTheme === 'dark' ? 'Modo noche' : 'Modo día'
      announce(`Tema cambiado a Sistema (actualmente ${resolvedLabel})`)
      return
    }
    announce(
      next === 'light'
        ? 'Tema cambiado a Modo día'
        : 'Tema cambiado a Modo noche',
    )
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={`Cambiar tema. Actual: ${NAMES[theme]}. Siguiente: ${NAMES[next]}`}
      className={cn(
        'inline-flex size-10 items-center justify-center rounded-full border border-border bg-background text-foreground transition-colors',
        'hover:bg-accent hover:text-accent-foreground',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        'cursor-pointer',
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-4" />
    </button>
  )
}
