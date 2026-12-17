import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Info,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Play,
  Trash2,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/shared/components/shadcn/ui/badge'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/shared/components/shadcn/ui/popover'
import { Separator } from '@/shared/components/shadcn/ui/separator'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/shared/components/shadcn/ui/tooltip'
import { cn } from '@/shared/utils/cn'
import type {
  ChordSheet,
  ChordSheetNavState,
  ChordSheetPlaybackNavState,
} from '../../interfaces/chordSheet.interface'
import type { InstrumentId, MusicalKey } from '../../types/chordSheet.type'
import {
  CHORD_SHEET_COPY,
  CHORD_SHEETS_ROUTES,
} from '../../utils/chordSheetConstants'
import {
  formatCapo,
  formatEditedLabel,
  formatInstrument,
  formatShortSpanishDate,
  formatTempo,
} from '../../utils/formatChordSheet'
import { InstrumentIcon } from '@/shared/components/ui/InstrumentIcon'

export interface ChordSheetDetailHeaderProps {
  sheet: ChordSheet
  viewInstrument?: InstrumentId
  transposeSemitones?: number
  backToListUrl: string
  navState?: ChordSheetNavState
  usedChordsCount: number
  transposedKey: MusicalKey | null
  isDesktop: boolean
  isChordsOpen: boolean
  chordsPanelId: string
  isDeleting: boolean
  onToggleChords: () => void
  onDeleteRequest: () => void
}

/**
 * Compact edge-to-edge top bar for the Live Reading Studio (Spec 006 FR-2):
 * - Left: filter-preserving back link + `<h1>` song title.
 * - Right: `Acordes (N)` toggle, on-demand `Info` popover (full read-only metadata
 *   & creation/edited timestamps), compact `Editar` link, and discrete `Eliminar`
 *   icon button with tooltip to prevent accidental live-stage taps.
 * - Compact musical performance strip underneath (`Tonalidad`, `Guitarra`, `BPM`,
 *   `Capotraste`) omitting null `Tonalidad` / `BPM` cleanly.
 */
export function ChordSheetDetailHeader({
  sheet,
  viewInstrument = sheet.instrument,
  transposeSemitones = 0,
  backToListUrl,
  navState,
  usedChordsCount,
  transposedKey,
  isDesktop,
  isChordsOpen,
  chordsPanelId,
  isDeleting,
  onToggleChords,
  onDeleteRequest,
}: ChordSheetDetailHeaderProps) {
  const tempoLabel = formatTempo(sheet.tempo)
  const capoLabel = formatCapo(sheet.capo)
  const instrumentLabel = formatInstrument(sheet.instrument)
  const editedLabel = formatEditedLabel(sheet.createdAt, sheet.updatedAt)
  const isGuitarOriginal = sheet.instrument === 'guitar'
  const isViewingDifferentInstrument = viewInstrument !== sheet.instrument

  const hasChords = usedChordsCount > 0
  const chordsToggleAriaLabel = isChordsOpen
    ? CHORD_SHEET_COPY.detailHideChords
    : CHORD_SHEET_COPY.detailShowChords(usedChordsCount)

  const playNavState: ChordSheetPlaybackNavState = {
    ...(navState?.fromSearch ? { fromSearch: navState.fromSearch } : {}),
    returnTo: CHORD_SHEETS_ROUTES.detail(sheet.id),
    returnOrigin: 'detail',
    transposeSemitones,
    viewInstrument,
  }

  return (
    <div
      data-slot="detail-studio-bar"
      className="sticky top-14 z-30 shrink-0 border-b border-border/80 bg-card/85 backdrop-blur-md lg:static lg:z-auto"
    >
      <div className="flex w-full flex-col gap-2 px-3 py-2.5 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          {/* Left cluster: back link + song H1 */}
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Link
              to={backToListUrl}
              className="inline-flex min-h-9 shrink-0 scroll-mt-20 items-center gap-1.5 rounded-full px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
            >
              <ArrowLeft aria-hidden="true" className="size-4 shrink-0" />
              <span className="hidden xl:inline">
                {CHORD_SHEET_COPY.backToList}
              </span>
              <span className="sr-only xl:hidden">
                {CHORD_SHEET_COPY.backToList}
              </span>
            </Link>

            <span
              aria-hidden="true"
              className="hidden h-5 w-px shrink-0 bg-border/80 sm:block"
            />

            <h1 className="min-w-0 font-heading text-base font-semibold tracking-tight wrap-break-word text-foreground sm:text-lg">
              {sheet.name}
            </h1>
          </div>

          {/* Right cluster: Chords toggle + Info popover + Play + Edit + discrete Delete icon */}
          <div className="flex w-full flex-wrap items-center justify-between gap-1.5 md:w-auto md:justify-end md:gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {hasChords && (
                <button
                  type="button"
                  data-slot="toggle-detail-chords-panel"
                  aria-label={chordsToggleAriaLabel}
                  aria-expanded={isChordsOpen}
                  aria-controls={isDesktop ? chordsPanelId : undefined}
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
                  <Badge
                    variant="secondary"
                    className="h-auto min-h-4 px-1.5 font-mono text-[10px] tabular-nums"
                  >
                    {usedChordsCount}
                  </Badge>
                </button>
              )}

              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    data-slot="detail-info-trigger"
                    aria-label={CHORD_SHEET_COPY.detailInfoButtonLabel}
                    className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-border bg-background/80 px-2 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-1.5 sm:px-3 motion-reduce:transition-none"
                  >
                    <Info
                      aria-hidden="true"
                      className="size-4 shrink-0 text-primary"
                    />
                    <span>Info</span>
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  sideOffset={8}
                  aria-label={CHORD_SHEET_COPY.detailInfoTitle}
                  data-slot="detail-info-popover"
                  className="w-80 max-w-[calc(100vw-1.5rem)] gap-3 p-4"
                >
                  <PopoverHeader>
                    <PopoverTitle>{CHORD_SHEET_COPY.detailInfoTitle}</PopoverTitle>
                    <PopoverDescription className="wrap-break-word text-xs">
                      {sheet.name}
                    </PopoverDescription>
                  </PopoverHeader>

                  <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-xs">
                    <dt className="text-muted-foreground">
                      {CHORD_SHEET_COPY.fieldInstrument}
                    </dt>
                    <dd className="text-right font-medium text-foreground">
                      {instrumentLabel}
                    </dd>

                    {isViewingDifferentInstrument && (
                      <>
                        <dt className="text-muted-foreground">
                          {CHORD_SHEET_COPY.detailViewingInstrumentLabel}
                        </dt>
                        <dd className="text-right font-medium text-primary">
                          {formatInstrument(viewInstrument)}
                        </dd>
                      </>
                    )}

                    <dt className="text-muted-foreground">
                      {CHORD_SHEET_COPY.fieldKey}
                    </dt>
                    <dd className="text-right font-mono font-medium text-foreground">
                      {sheet.key === null
                        ? CHORD_SHEET_COPY.noKeyOption
                        : transposedKey !== null
                          ? CHORD_SHEET_COPY.detailInfoTransposedKey(
                              sheet.key,
                              transposedKey,
                            )
                          : sheet.key}
                    </dd>

                    <dt className="text-muted-foreground">
                      {CHORD_SHEET_COPY.columnTempo}
                    </dt>
                    <dd className="text-right font-mono font-medium tabular-nums text-foreground">
                      {tempoLabel ?? CHORD_SHEET_COPY.noTempoOption}
                    </dd>

                    {isGuitarOriginal && (
                      <>
                        <dt className="text-muted-foreground">
                          {CHORD_SHEET_COPY.fieldCapo}
                        </dt>
                        <dd className="text-right font-medium text-foreground">
                          {capoLabel}
                        </dd>
                      </>
                    )}

                    <dt className="text-muted-foreground">
                      {CHORD_SHEET_COPY.editorChordsButtonLabel}
                    </dt>
                    <dd className="text-right font-medium text-foreground">
                      {hasChords
                        ? CHORD_SHEET_COPY.detailInfoChordsCount(usedChordsCount)
                        : CHORD_SHEET_COPY.detailInfoNoChords}
                    </dd>
                  </dl>

                  <Separator />

                  <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar aria-hidden="true" className="size-3.5 shrink-0" />
                      <span>
                        Creada el {formatShortSpanishDate(sheet.createdAt)}
                      </span>
                    </span>
                    {editedLabel ? (
                      <span className="pl-5">{editedLabel}</span>
                    ) : null}
                  </div>
                </PopoverContent>
              </Popover>
            </div>

            <span
              aria-hidden="true"
              className="hidden h-5 w-px shrink-0 bg-border/80 md:block"
            />

            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                to={CHORD_SHEETS_ROUTES.play(sheet.id)}
                state={playNavState}
                data-slot="detail-play-link"
                className="inline-flex min-h-9 shrink-0 scroll-mt-20 items-center justify-center gap-1 rounded-full bg-primary px-2.5 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card sm:gap-1.5 sm:px-3.5 sm:text-sm motion-reduce:transition-none"
              >
                <Play aria-hidden="true" className="size-3.5 shrink-0" />
                <span>{CHORD_SHEET_COPY.playAction}</span>
              </Link>

              <Link
                to={CHORD_SHEETS_ROUTES.edit(sheet.id)}
                state={navState}
                className="inline-flex min-h-9 shrink-0 scroll-mt-20 items-center justify-center gap-1 rounded-full border border-border bg-background/80 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-1.5 sm:px-3.5 sm:text-sm motion-reduce:transition-none"
              >
                <Pencil aria-hidden="true" className="size-3.5 shrink-0" />
                <span>{CHORD_SHEET_COPY.editAction}</span>
              </Link>

              <TooltipProvider delayDuration={300}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      disabled={isDeleting}
                      aria-label={CHORD_SHEET_COPY.deleteAction}
                      onClick={onDeleteRequest}
                      className="inline-flex size-9 shrink-0 cursor-pointer scroll-mt-20 items-center justify-center rounded-full border border-border/80 bg-background/80 text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    {CHORD_SHEET_COPY.deleteAction}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          </div>
        </div>

        {/* Scannable musical stage strip — always visible without opening Info */}
        <section
          aria-label="Metadatos musicales"
          data-slot="detail-metadata-strip"
          className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2"
        >
          {sheet.key !== null && (
            <Badge
              variant="default"
              data-slot="detail-key-badge"
              className="h-auto gap-1 px-2.5 py-0.5 font-mono text-xs"
            >
              <span>
                {CHORD_SHEET_COPY.fieldKey}: {sheet.key}
              </span>
              {transposedKey !== null && (
                <>
                  <span className="sr-only"> a </span>
                  <ArrowRight aria-hidden="true" className="size-3" />
                  <span className="font-semibold">{transposedKey}</span>
                </>
              )}
            </Badge>
          )}

          <Badge
            variant="secondary"
            data-slot="detail-instrument-badge"
            className="h-auto gap-1.5 px-2.5 py-0.5 text-xs"
          >
            <InstrumentIcon instrument={sheet.instrument} className="size-3.5" />
            {CHORD_SHEET_COPY.detailOriginalInstrumentBadge(instrumentLabel)}
          </Badge>

          {tempoLabel !== null && (
            <Badge
              variant="outline"
              className="h-auto px-2.5 py-0.5 font-mono text-xs tabular-nums"
            >
              {tempoLabel}
            </Badge>
          )}

          {isGuitarOriginal && (
            <Badge variant="outline" className="h-auto px-2.5 py-0.5 text-xs">
              {CHORD_SHEET_COPY.fieldCapo}: {capoLabel}
            </Badge>
          )}
        </section>
      </div>
    </div>
  )
}
