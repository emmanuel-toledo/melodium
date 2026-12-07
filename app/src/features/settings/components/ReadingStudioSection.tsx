import { useId } from 'react'
import { SixteenthNotes } from 'lucide-react'
import { Badge } from '@/shared/components/shadcn/ui/badge'
import {
  RadioGroup,
  RadioGroupItem,
} from '@/shared/components/shadcn/ui/radio-group'
import { Separator } from '@/shared/components/shadcn/ui/separator'
import { Switch } from '@/shared/components/shadcn/ui/switch'
import type {
  ReaderFontScale,
  StudioPanelMode,
} from '@/shared/constants/preferences'
import { cn } from '@/shared/utils/cn'
import type { StudioPanelField } from '../interfaces/settings.interface'
import {
  FONT_SCALE_OPTIONS,
  SETTINGS_COPY,
  STUDIO_PANEL_GROUPS,
  STUDIO_PANEL_MODE_OPTIONS,
} from '../utils/settingsConstants'
import { SettingsMusicalPreview } from './SettingsMusicalPreview'

export interface ReadingStudioSectionProps {
  readerFontScale: ReaderFontScale
  leftHandedChords: boolean
  detailChordsPanelMode: StudioPanelMode
  editorLeftPanelMode: StudioPanelMode
  editorRightPanelMode: StudioPanelMode
  disabled: boolean
  onFontScaleChange: (scale: ReaderFontScale) => void
  onLeftHandedChange: (enabled: boolean) => void
  onPanelModeChange: (
    field: StudioPanelField,
    label: string,
    mode: StudioPanelMode,
  ) => void
}

/**
 * Section 2 — Lectura y estudio musical (Spec 007 FR-5..FR-8):
 * - Reading typography scale (`88%` · `100%` · `119%` · `138%`)
 * - Left-handed guitar chord diagrams switch
 * - Self-contained live musical preview (`SettingsMusicalPreview`)
 * - Three independent tri-state desktop studio panel selectors (`Automático` ·
 *   `Abierto` · `Cerrado`), visible and editable on all viewports.
 */
export function ReadingStudioSection({
  readerFontScale,
  leftHandedChords,
  detailChordsPanelMode,
  editorLeftPanelMode,
  editorRightPanelMode,
  disabled,
  onFontScaleChange,
  onLeftHandedChange,
  onPanelModeChange,
}: ReadingStudioSectionProps) {
  const fontScaleLabelId = useId()
  const leftHandedSwitchId = useId()
  const leftHandedDescId = useId()

  const panelValues: Record<StudioPanelField, StudioPanelMode> = {
    detailChordsPanelMode,
    editorLeftPanelMode,
    editorRightPanelMode,
  }

  return (
    <section
      aria-labelledby="settings-studio-heading"
      data-slot="settings-studio-section"
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col gap-1">
        <h2
          id="settings-studio-heading"
          className="font-heading text-xl font-semibold tracking-tight text-foreground"
        >
          {SETTINGS_COPY.studioHeading}
        </h2>
        <p className="text-sm text-muted-foreground">
          {SETTINGS_COPY.studioDescription}
        </p>
      </div>

      <div className="rounded-2xl border border-border/80 bg-card/75 p-5 shadow-xs sm:p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
          {/* Left column: Font scale & Left-handed switch */}
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <p
                id={fontScaleLabelId}
                className="text-sm font-medium text-foreground"
              >
                {SETTINGS_COPY.fontScaleLabel}
              </p>

              <RadioGroup
                value={readerFontScale}
                disabled={disabled}
                aria-labelledby={fontScaleLabelId}
                onValueChange={(next) =>
                  onFontScaleChange(next as ReaderFontScale)
                }
                className="grid grid-cols-2 gap-2 sm:grid-cols-4"
              >
                {FONT_SCALE_OPTIONS.map((option) => {
                  const isSelected = readerFontScale === option.id
                  return (
                    <RadioGroupItem
                      key={option.id}
                      value={option.id}
                      data-slot={`font-scale-option-${option.id}`}
                      className={cn(
                        'flex min-h-11 items-center justify-center rounded-xl border-2 px-3 py-2 font-mono text-sm font-semibold tabular-nums transition-[border-color,background-color,color,transform] duration-150 select-none',
                        'active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100',
                        isSelected
                          ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                          : 'border-border/80 bg-background/80 text-foreground hover:border-primary/40 hover:bg-accent/25',
                      )}
                    >
                      {option.label}
                    </RadioGroupItem>
                  )
                })}
              </RadioGroup>
            </div>

            <Separator />

            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <label
                  htmlFor={leftHandedSwitchId}
                  className="cursor-pointer text-sm font-medium text-foreground"
                >
                  {SETTINGS_COPY.leftHandedLabel}
                </label>
                <p
                  id={leftHandedDescId}
                  className="text-xs leading-relaxed text-muted-foreground"
                >
                  {SETTINGS_COPY.leftHandedDescription}
                </p>
              </div>
              <Switch
                id={leftHandedSwitchId}
                checked={leftHandedChords}
                disabled={disabled}
                aria-describedby={leftHandedDescId}
                onCheckedChange={onLeftHandedChange}
                className="mt-0.5 shrink-0"
              />
            </div>
          </div>

          {/* Right column: Live interactive musical preview */}
          <SettingsMusicalPreview
            fontScale={readerFontScale}
            leftHanded={leftHandedChords}
          />
        </div>

        <Separator className="my-6" />

        {/* Desktop studio panel tri-state controls (visible & editable on all viewports) */}
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h3 className="font-heading text-base font-semibold tracking-tight text-foreground">
              {SETTINGS_COPY.panelsHeading}
            </h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {SETTINGS_COPY.panelsHelper}
            </p>
          </div>

          <div className="flex flex-col gap-4">
            {STUDIO_PANEL_GROUPS.map((group) => (
              <div
                key={group.id}
                data-slot={`studio-panel-group-${group.id}`}
                className="flex flex-col rounded-xl border border-border/70 bg-background/55 px-4 py-3.5 sm:px-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
                  <div className="flex items-center gap-2">
                    <SixteenthNotes
                      aria-hidden="true"
                      className="size-4 shrink-0 text-primary"
                    />
                    <h4 className="font-heading text-sm font-semibold tracking-tight text-foreground">
                      {group.moduleLabel}
                    </h4>
                  </div>
                  <Badge variant="secondary" className="text-[11px] font-medium">
                    {SETTINGS_COPY.panelsModuleBadge}
                  </Badge>
                </div>

                <div className="flex flex-col divide-y divide-border/70">
                  {group.panels.map((panel) => {
                    const labelId = `settings-panel-label-${panel.field}`
                    const descId = `settings-panel-desc-${panel.field}`
                    const currentMode = panelValues[panel.field]

                    return (
                      <div
                        key={panel.field}
                        data-slot={`studio-panel-row-${panel.field}`}
                        className="flex flex-col gap-3 py-4 last:pb-1 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
                      >
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span
                            id={labelId}
                            className="text-sm font-medium text-foreground"
                          >
                            {panel.label}
                          </span>
                          <span
                            id={descId}
                            className="text-xs leading-relaxed text-muted-foreground"
                          >
                            {panel.description}
                          </span>
                        </div>

                        <RadioGroup
                          value={currentMode}
                          disabled={disabled}
                          aria-labelledby={labelId}
                          aria-describedby={descId}
                          onValueChange={(next) =>
                            onPanelModeChange(
                              panel.field,
                              panel.label,
                              next as StudioPanelMode,
                            )
                          }
                          className="grid w-full shrink-0 grid-cols-3 gap-1 rounded-xl border border-border/80 bg-muted/50 p-1 sm:w-auto sm:min-w-[17rem]"
                        >
                          {STUDIO_PANEL_MODE_OPTIONS.map((option) => {
                            const isSelected = currentMode === option.id
                            return (
                              <RadioGroupItem
                                key={option.id}
                                value={option.id}
                                data-slot={`panel-mode-${panel.field}-${option.id}`}
                                className={cn(
                                  'flex min-h-9 items-center justify-center rounded-lg px-2.5 py-1.5 text-xs font-medium transition-[background-color,color,box-shadow] duration-150 select-none',
                                  'motion-reduce:transition-none',
                                  isSelected
                                    ? 'bg-background font-semibold text-foreground shadow-xs ring-1 ring-border'
                                    : 'text-muted-foreground hover:text-foreground',
                                )}
                              >
                                {option.label}
                              </RadioGroupItem>
                            )
                          })}
                        </RadioGroup>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
