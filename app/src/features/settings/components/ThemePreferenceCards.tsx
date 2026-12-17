import { Check, Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import {
  RadioGroup,
  RadioGroupItem,
} from '@/shared/components/shadcn/ui/radio-group'
import type {
  AccentColor,
  ResolvedTheme,
  ThemePreference,
} from '@/shared/constants/preferences'
import { cn } from '@/shared/utils/cn'
import {
  ACCENT_COLOR_OPTIONS,
  SETTINGS_COPY,
  THEME_CARD_OPTIONS,
} from '../utils/settingsConstants'

export interface ThemePreferenceCardsProps {
  value: ThemePreference
  accentColor?: AccentColor
  systemTheme: ResolvedTheme
  labelId: string
  disabled: boolean
  onChange: (next: ThemePreference) => void
}

const THEME_ICONS: Record<ThemePreference, LucideIcon> = {
  system: Monitor,
  light: Sun,
  dark: Moon,
}

function ThemeMiniMockup({
  variant,
  lightAccent,
  darkAccent,
}: {
  variant: ThemePreference
  lightAccent: string
  darkAccent: string
}) {
  if (variant === 'system') {
    return (
      <span
        aria-hidden="true"
        className="relative grid h-24 w-full grid-cols-2 overflow-hidden rounded-xl border border-border/80 shadow-xs"
      >
        {/* Light half */}
        <span className="flex flex-col gap-1.5 bg-[#ffffff] p-2.5">
          <span className="flex items-center gap-1">
            <span
              className="size-2 rounded-full"
              style={{
                backgroundColor: lightAccent,
                forcedColorAdjust: 'none',
              }}
            />
            <span className="h-1.5 w-10 rounded-full bg-[#d4d4d8]" />
          </span>
          <span className="mt-1 flex flex-col gap-1 rounded-md border border-[#e4e4e7] bg-[#fafafa] p-1.5">
            <span className="flex gap-1">
              <span
                className="h-2 w-4 rounded-xs"
                style={{
                  backgroundColor: lightAccent,
                  forcedColorAdjust: 'none',
                }}
              />
              <span className="h-2 w-5 rounded-xs bg-[#e4e4e7]" />
            </span>
            <span className="h-1.5 w-full rounded-full bg-[#d4d4d8]" />
            <span className="h-1.5 w-3/4 rounded-full bg-[#e4e4e7]" />
          </span>
        </span>
        {/* Dark half */}
        <span className="flex flex-col gap-1.5 border-l border-border/60 bg-[#171717] p-2.5">
          <span className="flex items-center gap-1">
            <span
              className="size-2 rounded-full"
              style={{
                backgroundColor: darkAccent,
                forcedColorAdjust: 'none',
              }}
            />
            <span className="h-1.5 w-10 rounded-full bg-[#3f3f46]" />
          </span>
          <span className="mt-1 flex flex-col gap-1 rounded-md border border-[#27272a] bg-[#222226] p-1.5">
            <span className="flex gap-1">
              <span
                className="h-2 w-4 rounded-xs"
                style={{
                  backgroundColor: darkAccent,
                  forcedColorAdjust: 'none',
                }}
              />
              <span className="h-2 w-5 rounded-xs bg-[#3f3f46]" />
            </span>
            <span className="h-1.5 w-full rounded-full bg-[#52525b]" />
            <span className="h-1.5 w-3/4 rounded-full bg-[#3f3f46]" />
          </span>
        </span>
      </span>
    )
  }

  const isDark = variant === 'dark'
  const accentStyle = isDark ? darkAccent : lightAccent

  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex h-24 w-full overflow-hidden rounded-xl border border-border/80 shadow-xs',
        isDark ? 'bg-[#171717]' : 'bg-[#ffffff]',
      )}
    >
      {/* Mini sidebar rail */}
      <span
        className={cn(
          'flex w-7 shrink-0 flex-col items-center gap-1.5 border-r py-2.5',
          isDark
            ? 'border-[#27272a] bg-[#1e1e22]'
            : 'border-[#e4e4e7] bg-[#f8f8fa]',
        )}
      >
        <span
          className="size-2.5 rounded-full"
          style={{ backgroundColor: accentStyle, forcedColorAdjust: 'none' }}
        />
        <span
          className={cn(
            'mt-1 h-1.5 w-3 rounded-full',
            isDark ? 'bg-[#52525b]' : 'bg-[#d4d4d8]',
          )}
        />
        <span
          className="h-1.5 w-3 rounded-full opacity-80"
          style={{ backgroundColor: accentStyle, forcedColorAdjust: 'none' }}
        />
      </span>

      {/* Mini content canvas */}
      <span className="flex min-w-0 flex-1 flex-col gap-2 p-2.5">
        <span className="flex items-center justify-between">
          <span
            className={cn(
              'h-2 w-14 rounded-full',
              isDark ? 'bg-[#52525b]' : 'bg-[#d4d4d8]',
            )}
          />
          <span
            className={cn(
              'size-3 rounded-full border',
              isDark
                ? 'border-[#3f3f46] bg-[#27272a]'
                : 'border-[#e4e4e7] bg-[#f4f4f5]',
            )}
          />
        </span>

        <span
          className={cn(
            'flex flex-1 flex-col justify-center gap-1.5 rounded-lg border p-2',
            isDark
              ? 'border-[#27272a] bg-[#222226]'
              : 'border-[#e4e4e7] bg-[#fafafa]',
          )}
        >
          <span className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-6 rounded-xs"
              style={{
                backgroundColor: accentStyle,
                forcedColorAdjust: 'none',
              }}
            />
            <span
              className="h-2.5 w-5 rounded-xs opacity-60"
              style={{
                backgroundColor: accentStyle,
                forcedColorAdjust: 'none',
              }}
            />
            <span
              className="h-2.5 w-6 rounded-xs opacity-35"
              style={{
                backgroundColor: accentStyle,
                forcedColorAdjust: 'none',
              }}
            />
          </span>
          <span
            className={cn(
              'h-1.5 w-4/5 rounded-full',
              isDark ? 'bg-[#52525b]' : 'bg-[#d4d4d8]',
            )}
          />
          <span
            className={cn(
              'h-1.5 w-3/5 rounded-full',
              isDark ? 'bg-[#3f3f46]' : 'bg-[#e4e4e7]',
            )}
          />
        </span>
      </span>
    </span>
  )
}

/**
 * Visual representative theme selector cards (`Sistema`, `Modo día`, `Modo noche`).
 * Uses Radix `RadioGroupItem` directly as the full `<button role="radio">` card
 * (zero `nested-interactive`, WCAG 1.4.1 non-color-only check badge, live OS
 * `systemTheme` readout under `Sistema`, Spec 007 FR-3).
 */
export function ThemePreferenceCards({
  value,
  accentColor = 'violet',
  systemTheme,
  labelId,
  disabled,
  onChange,
}: ThemePreferenceCardsProps) {
  const accentOption =
    ACCENT_COLOR_OPTIONS.find((option) => option.id === accentColor) ??
    ACCENT_COLOR_OPTIONS[0]

  return (
    <RadioGroup
      value={value}
      disabled={disabled}
      aria-labelledby={labelId}
      onValueChange={(next) => onChange(next as ThemePreference)}
      className="grid grid-cols-1 gap-4 sm:grid-cols-3"
    >
      {THEME_CARD_OPTIONS.map((option) => {
        const Icon = THEME_ICONS[option.id]
        const isSelected = value === option.id
        const titleId = `settings-theme-card-title-${option.id}`
        const descId = `settings-theme-card-desc-${option.id}`
        const subtitle =
          option.id === 'system'
            ? SETTINGS_COPY.systemThemeSubtitle(systemTheme)
            : option.description

        return (
          <RadioGroupItem
            key={option.id}
            value={option.id}
            aria-labelledby={titleId}
            aria-describedby={descId}
            data-slot={`theme-card-${option.id}`}
            className={cn(
              'group flex flex-col gap-3 rounded-2xl border-2 p-3.5 text-left transition-[border-color,background-color,transform] duration-150 select-none',
              'active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100',
              isSelected
                ? 'border-primary bg-accent/35 shadow-xs ring-2 ring-primary/20 dark:bg-accent/25'
                : 'border-border/80 bg-card/75 hover:border-primary/40 hover:bg-accent/15',
            )}
          >
            <ThemeMiniMockup
              variant={option.id}
              lightAccent={accentOption.lightSwatch}
              darkAccent={accentOption.darkSwatch}
            />

            <span className="flex w-full items-start justify-between gap-2 px-0.5">
              <span className="flex min-w-0 flex-col gap-0.5">
                <span
                  id={titleId}
                  className="flex items-center gap-1.5 text-sm font-semibold text-foreground"
                >
                  <Icon
                    aria-hidden="true"
                    className={cn(
                      'size-4 shrink-0',
                      isSelected ? 'text-primary' : 'text-muted-foreground',
                    )}
                  />
                  <span>{option.label}</span>
                </span>
                <span
                  id={descId}
                  className="text-xs leading-snug text-muted-foreground"
                >
                  {subtitle}
                </span>
              </span>

              <span
                aria-hidden="true"
                className={cn(
                  'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors motion-reduce:transition-none',
                  isSelected
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-background',
                )}
              >
                {isSelected && <Check className="size-3 stroke-[2.75]" />}
              </span>
            </span>
          </RadioGroupItem>
        )
      })}
    </RadioGroup>
  )
}
