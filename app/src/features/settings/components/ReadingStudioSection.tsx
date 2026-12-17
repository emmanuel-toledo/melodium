import { useId, useState } from 'react'
import { SixteenthNotes } from 'lucide-react'
import { Badge } from '@/shared/components/shadcn/ui/badge'
import {
  RadioGroup,
  RadioGroupItem,
} from '@/shared/components/shadcn/ui/radio-group'
import { Separator } from '@/shared/components/shadcn/ui/separator'
import { Slider } from '@/shared/components/shadcn/ui/slider'
import { Switch } from '@/shared/components/shadcn/ui/switch'
import {
  formatPlaybackSpeed,
  PLAYBACK_SCROLL_SPEED_MAX,
  PLAYBACK_SCROLL_SPEED_MIN,
  PLAYBACK_SCROLL_SPEED_STEP,
  type ReaderFontScale,
  type StudioPanelMode,
} from '@/shared/constants/preferences'
import { cn } from '@/shared/utils/cn'
import type { StudioPanelField } from '../interfaces/settings.interface'
import {
  FONT_SCALE_OPTIONS,
  getPlaybackSpeedPaceLabel,
  SETTINGS_COPY,
  STUDIO_PANEL_GROUPS,
  STUDIO_PANEL_MODE_OPTIONS,
} from '../utils/settingsConstants'
import { PlaybackSettingsPreview } from './PlaybackSettingsPreview'
import { SettingsMusicalPreview } from './SettingsMusicalPreview'

export interface ReadingStudioSectionProps {
  readerFontScale: ReaderFontScale
  leftHandedChords: boolean
  detailChordsPanelMode: StudioPanelMode
  editorLeftPanelMode: StudioPanelMode
  editorRightPanelMode: StudioPanelMode
  playbackShowChords: boolean
  playbackShowChordDiagrams: boolean
  playbackScrollSpeed: number
  playbackHighlightEnabled: boolean
  disabled: boolean
  onFontScaleChange: (scale: ReaderFontScale) => void
  onLeftHandedChange: (enabled: boolean) => void
  onPanelModeChange: (
    field: StudioPanelField,
    label: string,
    mode: StudioPanelMode,
  ) => void
  onPlaybackShowChordsChange: (enabled: boolean) => void
  onPlaybackShowChordDiagramsChange: (enabled: boolean) => void
  onPlaybackScrollSpeedCommit: (speed: number) => void
  onPlaybackHighlightChange: (enabled: boolean) => void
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
  playbackShowChords,
  playbackShowChordDiagrams,
  playbackScrollSpeed,
  playbackHighlightEnabled,
  disabled,
  onFontScaleChange,
  onLeftHandedChange,
  onPanelModeChange,
  onPlaybackShowChordsChange,
  onPlaybackShowChordDiagramsChange,
  onPlaybackScrollSpeedCommit,
  onPlaybackHighlightChange,
}: ReadingStudioSectionProps) {
  const fontScaleLabelId = useId()
  const leftHandedSwitchId = useId()
  const leftHandedDescId = useId()
  const playbackShowChordsId = useId()
  const playbackShowChordsDescId = useId()
  const playbackShowChordDiagramsId = useId()
  const playbackShowChordDiagramsDescId = useId()
  const playbackHighlightId = useId()
  const playbackHighlightDescId = useId()
  const playbackSpeedLabelId = useId()
  const playbackSpeedDescId = useId()

  // Clear any in-progress draft speed deterministically when external speed
  // changes (Reset/remote snapshot) or when `disabled` flips to true (zero `useEffect`).
  const [draftSpeed, setDraftSpeed] = useState<{
    baseSpeed: number
    value: number
  } | null>(null)
  const [prevSpeedState, setPrevSpeedState] = useState({
    speed: playbackScrollSpeed,
    disabled,
  })

  if (
    prevSpeedState.speed !== playbackScrollSpeed ||
    prevSpeedState.disabled !== disabled
  ) {
    setPrevSpeedState({ speed: playbackScrollSpeed, disabled })
    if (draftSpeed !== null && (disabled || draftSpeed.baseSpeed !== playbackScrollSpeed)) {
      setDraftSpeed(null)
    }
  }

  const displayedSpeed =
    !disabled && draftSpeed && draftSpeed.baseSpeed === playbackScrollSpeed
      ? draftSpeed.value
      : playbackScrollSpeed
  const displayedSpeedPace = getPlaybackSpeedPaceLabel(displayedSpeed)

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

        {/* Playback Viewer defaults subsection (Spec 010 FR-9) */}
        <div
          data-slot="settings-playback-subsection"
          className="flex flex-col gap-5"
        >
          <div className="flex flex-col gap-1">
            <h3 className="font-heading text-base font-semibold tracking-tight text-foreground">
              {SETTINGS_COPY.playbackHeading}
            </h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {SETTINGS_COPY.playbackHelper}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
            <div className="flex flex-col gap-5">
              {/* Show chords on open */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <label
                    htmlFor={playbackShowChordsId}
                    className="cursor-pointer text-sm font-medium text-foreground"
                  >
                    {SETTINGS_COPY.playbackShowChordsLabel}
                  </label>
                  <p
                    id={playbackShowChordsDescId}
                    className="text-xs leading-relaxed text-muted-foreground"
                  >
                    {SETTINGS_COPY.playbackShowChordsDescription}
                  </p>
                </div>
                <Switch
                  id={playbackShowChordsId}
                  checked={playbackShowChords}
                  disabled={disabled}
                  aria-describedby={playbackShowChordsDescId}
                  onCheckedChange={onPlaybackShowChordsChange}
                  className="mt-0.5 shrink-0"
                />
              </div>

              <Separator />

              {/* Show chord diagrams panel on open (desktop lg+) */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <label
                    htmlFor={playbackShowChordDiagramsId}
                    className="cursor-pointer text-sm font-medium text-foreground"
                  >
                    {SETTINGS_COPY.playbackShowChordDiagramsLabel}
                  </label>
                  <p
                    id={playbackShowChordDiagramsDescId}
                    className="text-xs leading-relaxed text-muted-foreground"
                  >
                    {SETTINGS_COPY.playbackShowChordDiagramsDescription}
                  </p>
                </div>
                <Switch
                  id={playbackShowChordDiagramsId}
                  checked={playbackShowChordDiagrams}
                  disabled={disabled}
                  aria-describedby={playbackShowChordDiagramsDescId}
                  onCheckedChange={onPlaybackShowChordDiagramsChange}
                  className="mt-0.5 shrink-0"
                />
              </div>

              <Separator />

              {/* Highlight current line */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <label
                    htmlFor={playbackHighlightId}
                    className="cursor-pointer text-sm font-medium text-foreground"
                  >
                    {SETTINGS_COPY.playbackHighlightLabel}
                  </label>
                  <p
                    id={playbackHighlightDescId}
                    className="text-xs leading-relaxed text-muted-foreground"
                  >
                    {SETTINGS_COPY.playbackHighlightDescription}
                  </p>
                </div>
                <Switch
                  id={playbackHighlightId}
                  checked={playbackHighlightEnabled}
                  disabled={disabled}
                  aria-describedby={playbackHighlightDescId}
                  onCheckedChange={onPlaybackHighlightChange}
                  className="mt-0.5 shrink-0"
                />
              </div>

              <Separator />

              {/* Default auto-scroll speed slider */}
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span
                      id={playbackSpeedLabelId}
                      className="text-sm font-medium text-foreground"
                    >
                      {SETTINGS_COPY.playbackSpeedLabel}
                    </span>
                    <span
                      id={playbackSpeedDescId}
                      className="text-xs leading-relaxed text-muted-foreground"
                    >
                      {SETTINGS_COPY.playbackSpeedDescription}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Badge
                      variant="secondary"
                      data-slot="settings-playback-speed-value"
                      className="font-mono text-xs font-semibold tabular-nums"
                    >
                      {formatPlaybackSpeed(displayedSpeed)}
                    </Badge>
                    <Badge
                      variant="outline"
                      data-slot="settings-playback-speed-pace"
                      className="text-[11px] font-medium"
                    >
                      {displayedSpeedPace}
                    </Badge>
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <Slider
                    min={PLAYBACK_SCROLL_SPEED_MIN}
                    max={PLAYBACK_SCROLL_SPEED_MAX}
                    step={PLAYBACK_SCROLL_SPEED_STEP}
                    value={[displayedSpeed]}
                    disabled={disabled}
                    aria-labelledby={playbackSpeedLabelId}
                    aria-describedby={playbackSpeedDescId}
                    aria-valuetext={SETTINGS_COPY.playbackSpeedValueText(
                      displayedSpeed,
                    )}
                    onValueChange={([next]) => {
                      if (typeof next !== 'number') return
                      setDraftSpeed({
                        baseSpeed: playbackScrollSpeed,
                        value: next,
                      })
                    }}
                    onValueCommit={([next]) => {
                      setDraftSpeed(null)
                      if (typeof next !== 'number') return
                      onPlaybackScrollSpeedCommit(next)
                    }}
                    onPointerCancel={() => setDraftSpeed(null)}
                  />
                  <div
                    aria-hidden="true"
                    className="flex items-center justify-between text-[11px] font-medium text-muted-foreground"
                  >
                    <span>{SETTINGS_COPY.playbackSpeedSlowCue}</span>
                    <span>{SETTINGS_COPY.playbackSpeedFastCue}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Dedicated self-contained Playback Viewer live preview */}
            <PlaybackSettingsPreview
              fontScale={readerFontScale}
              showChords={playbackShowChords}
              showChordDiagrams={playbackShowChordDiagrams}
              leftHanded={leftHandedChords}
              highlightEnabled={playbackHighlightEnabled}
            />
          </div>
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
