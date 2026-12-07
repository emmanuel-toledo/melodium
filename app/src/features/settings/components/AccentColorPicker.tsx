import { Check } from 'lucide-react'
import {
  RadioGroup,
  RadioGroupItem,
} from '@/shared/components/shadcn/ui/radio-group'
import type {
  AccentColor,
  ResolvedTheme,
} from '@/shared/constants/preferences'
import { cn } from '@/shared/utils/cn'
import { ACCENT_COLOR_OPTIONS } from '../utils/settingsConstants'

export interface AccentColorPickerProps {
  value: AccentColor
  resolvedTheme: ResolvedTheme
  labelId: string
  disabled: boolean
  onChange: (next: AccentColor) => void
}

/**
 * Accessible 5-option curated OKLCH accent palette selector (Spec 007 FR-4).
 * Uses `forced-color-adjust: none` strictly on the swatch dot so color pickers
 * remain legible in Forced Colors Mode while borders/check icons honor system colors.
 */
export function AccentColorPicker({
  value,
  resolvedTheme,
  labelId,
  disabled,
  onChange,
}: AccentColorPickerProps) {
  return (
    <RadioGroup
      value={value}
      disabled={disabled}
      aria-labelledby={labelId}
      onValueChange={(next) => onChange(next as AccentColor)}
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5"
    >
      {ACCENT_COLOR_OPTIONS.map((option) => {
        const isSelected = value === option.id
        const swatch =
          resolvedTheme === 'dark' ? option.darkSwatch : option.lightSwatch

        return (
          <RadioGroupItem
            key={option.id}
            value={option.id}
            data-slot={`accent-option-${option.id}`}
            className={cn(
              'flex min-h-12 items-center gap-2.5 rounded-xl border-2 px-3 py-2.5 text-left transition-[border-color,background-color,transform] duration-150 select-none',
              'active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100',
              isSelected
                ? 'border-primary bg-accent/35 shadow-xs ring-2 ring-primary/20 dark:bg-accent/25'
                : 'border-border/80 bg-card/75 hover:border-primary/40 hover:bg-accent/15',
            )}
          >
            <span
              aria-hidden="true"
              className="flex size-6 shrink-0 items-center justify-center rounded-full border border-black/15 shadow-xs dark:border-white/20"
              style={{
                backgroundColor: swatch,
                forcedColorAdjust: 'none',
              }}
            >
              {isSelected && (
                <Check
                  className={cn(
                    'size-3.5 stroke-[2.75]',
                    resolvedTheme === 'dark' ? 'text-[#171717]' : 'text-white',
                  )}
                />
              )}
            </span>
            <span className="min-w-0 flex-1 text-xs font-medium leading-tight text-foreground">
              {option.label}
            </span>
          </RadioGroupItem>
        )
      })}
    </RadioGroup>
  )
}
