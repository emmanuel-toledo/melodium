import {
  AlertCircle,
  ArrowLeft,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/shared/components/shadcn/ui/badge'
import { Spinner } from '@/shared/components/shadcn/ui/spinner'
import { cn } from '@/shared/utils/cn'
import type { ChordSheetNavState } from '../../interfaces/chordSheet.interface'
import type {
  ChordSheetFormMode,
  ChordSheetKeySelectValue,
  InstrumentId,
} from '../../types/chordSheet.type'
import {
  CHORD_SHEET_COPY,
  CHORD_SHEET_LIMITS,
  NO_KEY_VALUE,
} from '../../utils/chordSheetConstants'
import { formatCapo, formatInstrument } from '../../utils/formatChordSheet'
import { InstrumentIcon } from '@/shared/components/ui/InstrumentIcon'

export interface ChordSheetEditorHeaderProps {
  mode: ChordSheetFormMode
  backTo: string
  backLabel: string
  backState?: ChordSheetNavState
  cancelTo: string
  cancelState?: ChordSheetNavState
  fallbackTitle: string
  watchedName: string
  watchedInstrument: InstrumentId
  watchedKey: ChordSheetKeySelectValue
  watchedTempo: string
  activeCapo: number
  usedChordsCount: number
  isDesktop: boolean
  isChordsOpen: boolean
  isMetadataOpen: boolean
  leftPanelId: string
  rightPanelId: string
  hasMetadataErrors: boolean
  isSubmitting: boolean
  isSubmitDisabled: boolean
  onToggleChords: () => void
  onToggleMetadata: () => void
  onOpenMetadata: () => void
}

/**
 * Fixed edge-to-edge studio workspace top bar for Create and Edit (Spec 003 v1.4.1 FR-18).
 * Anchors navigation + live H1 on the left and pairs both panel collapse toggles
 * (`Acordes` right beside `Información`) next to Cancel/Save so resizing never
 * breaks control alignment across desktop, tablet, and mobile viewports.
 */
export function ChordSheetEditorHeader({
  mode,
  backTo,
  backLabel,
  backState,
  cancelTo,
  cancelState,
  fallbackTitle,
  watchedName,
  watchedInstrument,
  watchedKey,
  watchedTempo,
  activeCapo,
  usedChordsCount,
  isDesktop,
  isChordsOpen,
  isMetadataOpen,
  leftPanelId,
  rightPanelId,
  hasMetadataErrors,
  isSubmitting,
  isSubmitDisabled,
  onToggleChords,
  onToggleMetadata,
  onOpenMetadata,
}: ChordSheetEditorHeaderProps) {
  const trimmedName = watchedName.trim()
  const displayHeading = trimmedName || fallbackTitle

  const trimmedTempo = watchedTempo.trim()
  const rawParsedTempo = /^\d+$/.test(trimmedTempo)
    ? Number.parseInt(trimmedTempo, 10)
    : null
  const parsedTempo =
    rawParsedTempo !== null &&
    rawParsedTempo >= CHORD_SHEET_LIMITS.tempoMin &&
    rawParsedTempo <= CHORD_SHEET_LIMITS.tempoMax
      ? rawParsedTempo
      : null
  const submitLabel =
    mode === 'create'
      ? CHORD_SHEET_COPY.createSubmit
      : CHORD_SHEET_COPY.editSubmit

  const chordsToggleAriaLabel = isChordsOpen
    ? CHORD_SHEET_COPY.editorHideChordsLabel
    : CHORD_SHEET_COPY.editorShowChordsLabel(usedChordsCount)

  const metadataToggleAriaLabel = isMetadataOpen
    ? CHORD_SHEET_COPY.editorHideMetadataLabel
    : hasMetadataErrors
      ? CHORD_SHEET_COPY.editorShowMetadataErrorLabel
      : CHORD_SHEET_COPY.editorShowMetadataLabel

  return (
    <div
      data-slot="editor-studio-bar"
      className="sticky top-14 z-30 shrink-0 border-b border-border/80 bg-card/85 backdrop-blur-md lg:static lg:z-auto"
    >
      <div className="flex w-full flex-col gap-2 px-3 py-2.5 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          {/* Left cluster: back navigation + live H1 */}
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Link
              to={backTo}
              state={backState}
              className="inline-flex min-h-9 shrink-0 scroll-mt-20 items-center gap-1.5 rounded-full px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
            >
              <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
              <span className="hidden xl:inline">{backLabel}</span>
              <span className="sr-only xl:hidden">{backLabel}</span>
            </Link>

            <span
              aria-hidden="true"
              className="hidden h-5 w-px shrink-0 bg-border/80 sm:block"
            />

            <h1 className="min-w-0 font-heading text-base font-semibold tracking-tight break-words text-foreground sm:text-lg">
              {displayHeading}
            </h1>
          </div>

          {/* Right cluster: paired panel toggles (Acordes + Información) alongside Cancel + Save */}
          <div className="flex w-full flex-wrap items-center justify-between gap-2 md:w-auto md:justify-end">
            <div
              role="group"
              aria-label={CHORD_SHEET_COPY.editorPanelsGroupAriaLabel}
              data-slot="editor-panel-toggles"
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                data-slot="toggle-chords-panel"
                aria-label={chordsToggleAriaLabel}
                aria-expanded={isChordsOpen}
                aria-controls={isDesktop ? leftPanelId : undefined}
                onClick={onToggleChords}
                className={cn(
                  'inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3 motion-reduce:transition-none',
                  isChordsOpen
                    ? 'border-primary/35 bg-accent/80 text-accent-foreground hover:bg-accent'
                    : 'border-border bg-background/80 text-foreground hover:bg-muted',
                )}
              >
                {isChordsOpen ? (
                  <PanelLeftClose
                    aria-hidden="true"
                    className="size-4 shrink-0 text-primary"
                  />
                ) : (
                  <PanelLeftOpen
                    aria-hidden="true"
                    className="size-4 shrink-0 text-primary"
                  />
                )}
                <span>{CHORD_SHEET_COPY.editorChordsButtonLabel}</span>
                {usedChordsCount > 0 && (
                  <Badge
                    variant="secondary"
                    className="h-4 px-1.5 font-mono text-[10px] tabular-nums"
                  >
                    {usedChordsCount}
                  </Badge>
                )}
              </button>

              <button
                type="button"
                data-slot="toggle-metadata-panel"
                aria-label={metadataToggleAriaLabel}
                aria-expanded={isMetadataOpen}
                aria-controls={isDesktop ? rightPanelId : undefined}
                onClick={onToggleMetadata}
                className={cn(
                  'inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3 motion-reduce:transition-none',
                  !isMetadataOpen && hasMetadataErrors
                    ? 'border-destructive/60 bg-destructive/10 text-destructive hover:bg-destructive/15'
                    : isMetadataOpen
                      ? 'border-primary/35 bg-accent/80 text-accent-foreground hover:bg-accent'
                      : 'border-border bg-background/80 text-foreground hover:bg-muted',
                )}
              >
                {isMetadataOpen ? (
                  <PanelRightClose
                    aria-hidden="true"
                    className="size-4 shrink-0 text-primary"
                  />
                ) : (
                  <PanelRightOpen
                    aria-hidden="true"
                    className={cn(
                      'size-4 shrink-0',
                      hasMetadataErrors ? 'text-destructive' : 'text-primary',
                    )}
                  />
                )}
                <span>{CHORD_SHEET_COPY.editorMetadataButtonLabel}</span>
                {!isMetadataOpen && hasMetadataErrors && (
                  <AlertCircle
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-destructive"
                  />
                )}
              </button>
            </div>

            <span
              aria-hidden="true"
              className="hidden h-5 w-px shrink-0 bg-border/80 md:block"
            />

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              {isSubmitting ? (
                <button
                  type="button"
                  disabled
                  className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-full border border-border bg-background/80 px-2.5 text-xs font-medium text-muted-foreground opacity-50 sm:px-3.5 sm:text-sm"
                >
                  {CHORD_SHEET_COPY.cancel}
                </button>
              ) : (
                <Link
                  to={cancelTo}
                  state={cancelState}
                  className="inline-flex min-h-9 shrink-0 scroll-mt-20 items-center justify-center rounded-full border border-border bg-background/80 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3.5 sm:text-sm motion-reduce:transition-none"
                >
                  {CHORD_SHEET_COPY.cancel}
                </Link>
              )}

              <button
                type="submit"
                disabled={isSubmitDisabled}
                className="inline-flex min-h-9 shrink-0 cursor-pointer scroll-mt-20 items-center justify-center gap-1.5 rounded-full bg-primary px-3 text-xs font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 sm:px-4 sm:text-sm motion-reduce:transition-none"
              >
                {isSubmitting && <Spinner aria-hidden="true" />}
                <span>
                  {isSubmitting ? CHORD_SHEET_COPY.saving : submitLabel}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Compact interactive metadata HUD whenever the right panel/drawer is closed */}
        {!isMetadataOpen && (
          <div
            data-slot="editor-metadata-hud"
            className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2 text-xs"
          >
            <button
              type="button"
              onClick={onOpenMetadata}
              className="inline-flex min-h-7 max-w-full cursor-pointer flex-wrap items-center gap-1.5 rounded-xl px-1.5 py-0.5 text-left transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              aria-label={CHORD_SHEET_COPY.editorOpenMetadataHudLabel}
            >
              {trimmedName.length === 0 && (
                <Badge
                  variant={hasMetadataErrors ? 'destructive' : 'outline'}
                  className="text-[11px]"
                >
                  {CHORD_SHEET_COPY.untitledBadge}
                </Badge>
              )}

              <Badge variant="secondary" className="gap-1 text-[11px]">
                <InstrumentIcon
                  instrument={watchedInstrument}
                  className="size-3"
                />
                {formatInstrument(watchedInstrument)}
              </Badge>

              {watchedKey !== NO_KEY_VALUE && (
                <Badge variant="default" className="font-mono text-[11px]">
                  {watchedKey}
                </Badge>
              )}

              {parsedTempo !== null && (
                <Badge variant="outline" className="text-[11px] tabular-nums">
                  {parsedTempo} {CHORD_SHEET_COPY.fieldTempoUnit}
                </Badge>
              )}

              {watchedInstrument === 'guitar' && (
                <Badge variant="outline" className="text-[11px]">
                  {activeCapo > 0
                    ? `${CHORD_SHEET_COPY.fieldCapo}: ${formatCapo(activeCapo)}`
                    : CHORD_SHEET_COPY.noCapo}
                </Badge>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
