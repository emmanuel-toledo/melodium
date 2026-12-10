import { useId, useState, type MouseEvent } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Pencil,
  Play,
  Trash2,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Badge } from '@/shared/components/shadcn/ui/badge'
import { Label } from '@/shared/components/shadcn/ui/label'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/shadcn/ui/select'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/shadcn/ui/table'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/shared/components/shadcn/ui/tooltip'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { cn } from '@/shared/utils/cn'
import type {
  ChordSheet,
  ChordSheetNavState,
  ChordSheetPlaybackNavState,
} from '../../interfaces/chordSheet.interface'
import type {
  ChordSheetSort,
  ChordSheetSortColumn,
  ChordSheetSortDirection,
} from '../../types/chordSheet.type'
import {
  CHORD_SHEET_COPY,
  CHORD_SHEET_SORT_COLUMNS,
  CHORD_SHEETS_ROUTES,
  MAX_TABLE_CHORD_PREVIEW,
} from '../../utils/chordSheetConstants'
import { extractUsedChordSymbols } from '../../utils/extractUsedChords'
import {
  parseChordSheetSort,
  toggleChordSheetColumnSort,
} from '../../utils/filterAndSortChordSheets'
import {
  formatCapo,
  formatInstrument,
  formatShortSpanishDate,
  formatTempo,
} from '../../utils/formatChordSheet'
import { InstrumentIcon } from '@/shared/components/ui/InstrumentIcon'

const DESKTOP_TABLE_MEDIA_QUERY = '(min-width: 768px)'

const INTERACTIVE_ROW_TARGET_SELECTOR =
  'a, button, input, select, textarea, [role="button"], [role="link"]'

interface ChordSheetsTableProps {
  sheets: readonly ChordSheet[]
  sortColumn: ChordSheetSortColumn
  sortDirection: ChordSheetSortDirection
  fromSearch: string
  onToggleColumnSort: (column: ChordSheetSortColumn) => void
  onSelectSort: (sort: ChordSheetSort) => void
  onDeleteRequest: (sheet: ChordSheet) => void
}

function getColumnLabel(column: ChordSheetSortColumn): string {
  return (
    CHORD_SHEET_SORT_COLUMNS.find((item) => item.id === column)?.label ??
    CHORD_SHEET_COPY.columnUpdated
  )
}

function ChordPreviewStrip({ content }: { content: string }) {
  const symbols = extractUsedChordSymbols(content)
  if (symbols.length === 0) return null

  const visible = symbols.slice(0, MAX_TABLE_CHORD_PREVIEW)
  const overflow = symbols.length - visible.length

  return (
    <span
      aria-hidden="true"
      className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] font-medium tracking-tight text-muted-foreground"
    >
      <span>{visible.join(' · ')}</span>
      {overflow > 0 && (
        <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
          +{overflow}
        </span>
      )}
    </span>
  )
}

/**
 * Accessible sortable 6-column chord-sheets table (`md+`) with adaptive
 * stacked rows and a compact sort bar on mobile (`< md`), single-mounted via
 * `useMediaQuery` with zero `useEffect` (Spec 005 FR-4, FR-5, FR-8).
 */
export function ChordSheetsTable({
  sheets,
  sortColumn,
  sortDirection,
  fromSearch,
  onToggleColumnSort,
  onSelectSort,
  onDeleteRequest,
}: ChordSheetsTableProps) {
  const navigate = useNavigate()
  const captionId = useId()
  const isTableViewport = useMediaQuery(DESKTOP_TABLE_MEDIA_QUERY)
  const [sortAnnouncement, setSortAnnouncement] = useState('')

  const navState: ChordSheetNavState = fromSearch ? { fromSearch } : {}
  const playNavState: ChordSheetPlaybackNavState = {
    ...(fromSearch ? { fromSearch } : {}),
    returnTo: fromSearch
      ? `${CHORD_SHEETS_ROUTES.list}${fromSearch}`
      : CHORD_SHEETS_ROUTES.list,
    returnOrigin: 'list',
  }
  const currentSort: ChordSheetSort = `${sortColumn}-${sortDirection}`

  const announceSort = (
    nextColumn: ChordSheetSortColumn,
    nextDirection: ChordSheetSortDirection,
  ) => {
    setSortAnnouncement(
      CHORD_SHEET_COPY.sortStatusAnnouncement(
        getColumnLabel(nextColumn),
        nextDirection,
        sheets.length,
      ),
    )
  }

  const handleDesktopColumnSort = (column: ChordSheetSortColumn) => {
    const nextSort = toggleChordSheetColumnSort(currentSort, column)
    const next = parseChordSheetSort(nextSort)
    onToggleColumnSort(column)
    announceSort(next.column, next.direction)
  }

  const handleMobileColumnChange = (column: ChordSheetSortColumn) => {
    const defaultDirection =
      CHORD_SHEET_SORT_COLUMNS.find((item) => item.id === column)
        ?.defaultDirection ?? 'asc'
    const nextSort: ChordSheetSort = `${column}-${defaultDirection}`
    onSelectSort(nextSort)
    announceSort(column, defaultDirection)
  }

  const handleMobileDirectionToggle = () => {
    const nextDirection: ChordSheetSortDirection =
      sortDirection === 'asc' ? 'desc' : 'asc'
    const nextSort: ChordSheetSort = `${sortColumn}-${nextDirection}`
    onSelectSort(nextSort)
    announceSort(sortColumn, nextDirection)
  }

  const handleRowClick = (
    event: MouseEvent<HTMLTableRowElement>,
    sheetId: string,
  ) => {
    if (event.defaultPrevented) return
    const target = event.target as HTMLElement | null
    if (target?.closest(INTERACTIVE_ROW_TARGET_SELECTOR)) return

    const selectedText = window.getSelection?.()?.toString() ?? ''
    if (selectedText.trim().length > 0) return

    void navigate(CHORD_SHEETS_ROUTES.detail(sheetId), { state: navState })
  }

  return (
    <div>
      <p role="status" aria-atomic="true" className="sr-only">
        {sortAnnouncement}
      </p>

      {isTableViewport ? (
        <TooltipProvider delayDuration={300}>
          <Table
            containerProps={{
              role: 'region',
              'aria-labelledby': captionId,
              tabIndex: 0,
            }}
          >
            <TableCaption id={captionId} className="sr-only">
              {CHORD_SHEET_COPY.tableCaption}
            </TableCaption>

            <TableHeader>
              <TableRow className="bg-muted/35 hover:bg-muted/35">
                {CHORD_SHEET_SORT_COLUMNS.map((column, index) => {
                  const isSorted = sortColumn === column.id
                  const ariaSort = isSorted
                    ? sortDirection === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : undefined

                  return (
                    <TableHead
                      key={column.id}
                      scope="col"
                      aria-sort={ariaSort}
                      className={cn(
                        'h-11 px-3 text-xs font-semibold tracking-wide text-muted-foreground',
                        index === 0 && 'pl-5',
                        column.id === 'tempo' && 'text-right',
                      )}
                    >
                      <button
                        type="button"
                        aria-description={
                          CHORD_SHEET_COPY.columnSortableDescription
                        }
                        onClick={() => handleDesktopColumnSort(column.id)}
                        className={cn(
                          'group/sort inline-flex cursor-pointer scroll-mt-20 items-center gap-1.5 rounded-md px-1.5 py-1 -mx-1.5 transition-colors hover:bg-muted/80 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          column.id === 'tempo' && 'ml-auto flex-row-reverse',
                          isSorted && 'text-foreground',
                        )}
                      >
                        <span>{column.label}</span>
                        {isSorted ? (
                          sortDirection === 'asc' ? (
                            <ArrowUp
                              aria-hidden="true"
                              className="size-3.5 shrink-0 text-primary"
                            />
                          ) : (
                            <ArrowDown
                              aria-hidden="true"
                              className="size-3.5 shrink-0 text-primary"
                            />
                          )
                        ) : (
                          <ArrowUpDown
                            aria-hidden="true"
                            className="size-3.5 shrink-0 opacity-40 transition-opacity group-hover/sort:opacity-80"
                          />
                        )}
                      </button>
                    </TableHead>
                  )
                })}

                <TableHead
                  scope="col"
                  className="h-11 pr-5 pl-3 text-right text-xs font-semibold tracking-wide text-muted-foreground"
                >
                  {CHORD_SHEET_COPY.columnActions}
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {sheets.map((sheet) => {
                const detailUrl = CHORD_SHEETS_ROUTES.detail(sheet.id)
                const playUrl = CHORD_SHEETS_ROUTES.play(sheet.id)
                const editUrl = CHORD_SHEETS_ROUTES.edit(sheet.id)
                const tempoLabel = formatTempo(sheet.tempo)

                return (
                  <TableRow
                    key={sheet.id}
                    onClick={(event) => handleRowClick(event, sheet.id)}
                    className="group/row cursor-pointer border-border/70 transition-colors hover:bg-accent/40 dark:hover:bg-accent/25"
                  >
                    <th
                      scope="row"
                      className="max-w-[26rem] py-3.5 pr-3 pl-5 text-left align-middle font-normal whitespace-normal"
                    >
                      <div className="flex min-w-0 flex-col gap-1">
                        <Link
                          to={detailUrl}
                          state={navState}
                          className="w-fit max-w-full rounded-sm font-heading text-[0.95rem] font-semibold leading-snug text-foreground break-words transition-colors group-hover/row:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                        >
                          {sheet.name}
                        </Link>
                        <ChordPreviewStrip content={sheet.content} />
                      </div>
                    </th>

                    <TableCell className="py-3.5">
                      <span className="inline-flex items-center gap-1.5 text-sm text-foreground/85">
                        <InstrumentIcon
                          instrument={sheet.instrument}
                          className="size-3.5 shrink-0 text-primary/80"
                        />
                        {formatInstrument(sheet.instrument)}
                      </span>
                    </TableCell>

                    <TableCell className="py-3.5">
                      {sheet.key ? (
                        <Badge
                          variant="secondary"
                          className="border-primary/15 bg-primary/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-primary dark:bg-primary/15"
                        >
                          {sheet.key}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground/70">
                          <span className="sr-only">
                            {CHORD_SHEET_COPY.noKeyOption}
                          </span>
                          <span aria-hidden="true">—</span>
                        </span>
                      )}
                    </TableCell>

                    <TableCell className="py-3.5 text-right font-mono text-sm tabular-nums">
                      {tempoLabel ? (
                        <span className="text-foreground/90">{tempoLabel}</span>
                      ) : (
                        <span className="font-sans text-muted-foreground/70">
                          <span className="sr-only">
                            {CHORD_SHEET_COPY.noTempoOption}
                          </span>
                          <span aria-hidden="true">—</span>
                        </span>
                      )}
                    </TableCell>

                    <TableCell className="py-3.5">
                      {sheet.instrument === 'piano' ? (
                        <span className="text-muted-foreground/70">
                          <span className="sr-only">
                            {CHORD_SHEET_COPY.noCapoNotApplicable}
                          </span>
                          <span aria-hidden="true">—</span>
                        </span>
                      ) : sheet.capo > 0 ? (
                        <Badge
                          variant="outline"
                          className="font-normal text-foreground/90"
                        >
                          {formatCapo(sheet.capo)}
                        </Badge>
                      ) : (
                        <span className="text-sm text-muted-foreground">
                          {CHORD_SHEET_COPY.noCapo}
                        </span>
                      )}
                    </TableCell>

                    <TableCell className="py-3.5 text-sm tabular-nums text-muted-foreground">
                      <time dateTime={sheet.updatedAt.toISOString()}>
                        {formatShortSpanishDate(sheet.updatedAt)}
                      </time>
                    </TableCell>

                    <TableCell className="py-3.5 pr-5 pl-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Link
                              to={playUrl}
                              state={playNavState}
                              aria-label={CHORD_SHEET_COPY.playSheetAriaLabel(
                                sheet.name,
                              )}
                              className="inline-flex size-9 scroll-mt-20 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <Play aria-hidden="true" className="size-4" />
                            </Link>
                          </TooltipTrigger>
                          <TooltipContent>
                            {CHORD_SHEET_COPY.playAction}
                          </TooltipContent>
                        </Tooltip>

                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Link
                              to={editUrl}
                              state={navState}
                              aria-label={`${CHORD_SHEET_COPY.editAction} ${sheet.name}`}
                              className="inline-flex size-9 scroll-mt-20 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <Pencil aria-hidden="true" className="size-4" />
                            </Link>
                          </TooltipTrigger>
                          <TooltipContent>
                            {CHORD_SHEET_COPY.editAction}
                          </TooltipContent>
                        </Tooltip>

                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              aria-label={`${CHORD_SHEET_COPY.deleteAction} ${sheet.name}`}
                              onClick={() => onDeleteRequest(sheet)}
                              className="inline-flex size-9 cursor-pointer scroll-mt-20 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <Trash2 aria-hidden="true" className="size-4" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent>
                            {CHORD_SHEET_COPY.deleteAction}
                          </TooltipContent>
                        </Tooltip>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </TooltipProvider>
      ) : (
        <div className="flex flex-col">
          <div className="flex items-center gap-2 border-b border-border/70 bg-muted/25 px-4 py-3">
            <div className="min-w-0 flex-1">
              <Label htmlFor="chord-sheets-mobile-sort" className="sr-only">
                {CHORD_SHEET_COPY.sortLabel}
              </Label>
              <Select
                value={sortColumn}
                onValueChange={(value) =>
                  handleMobileColumnChange(value as ChordSheetSortColumn)
                }
              >
                <SelectTrigger
                  id="chord-sheets-mobile-sort"
                  className="h-9 w-full scroll-mt-20 rounded-xl bg-background/90 text-sm"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectGroup>
                    {CHORD_SHEET_SORT_COLUMNS.map((column) => (
                      <SelectItem key={column.id} value={column.id}>
                        {column.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <button
              type="button"
              onClick={handleMobileDirectionToggle}
              aria-label={CHORD_SHEET_COPY.mobileSortDirectionLabel(
                sortDirection,
              )}
              className="inline-flex h-9 shrink-0 cursor-pointer scroll-mt-20 items-center gap-1.5 rounded-xl border border-input bg-background/90 px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {sortDirection === 'asc' ? (
                <ArrowUp aria-hidden="true" className="size-3.5 text-primary" />
              ) : (
                <ArrowDown
                  aria-hidden="true"
                  className="size-3.5 text-primary"
                />
              )}
              <span>
                {sortDirection === 'asc'
                  ? CHORD_SHEET_COPY.sortDirectionAsc
                  : CHORD_SHEET_COPY.sortDirectionDesc}
              </span>
            </button>
          </div>

          <ul
            aria-label={CHORD_SHEET_COPY.tableCaption}
            className="divide-y divide-border/80"
          >
            {sheets.map((sheet) => {
              const detailUrl = CHORD_SHEETS_ROUTES.detail(sheet.id)
              const playUrl = CHORD_SHEETS_ROUTES.play(sheet.id)
              const editUrl = CHORD_SHEETS_ROUTES.edit(sheet.id)
              const tempoLabel = formatTempo(sheet.tempo)

              return (
                <li
                  key={sheet.id}
                  className="flex min-w-0 flex-col gap-2.5 px-4 py-4"
                >
                  <div className="flex min-w-0 items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <Link
                        to={detailUrl}
                        state={navState}
                        className="w-fit max-w-full rounded-sm font-heading text-base font-semibold leading-snug text-foreground break-words transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                      >
                        {sheet.name}
                      </Link>
                      <ChordPreviewStrip content={sheet.content} />
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <Link
                        to={playUrl}
                        state={playNavState}
                        aria-label={CHORD_SHEET_COPY.playSheetAriaLabel(
                          sheet.name,
                        )}
                        className="inline-flex size-9 scroll-mt-20 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Play aria-hidden="true" className="size-4" />
                      </Link>

                      <Link
                        to={editUrl}
                        state={navState}
                        aria-label={`${CHORD_SHEET_COPY.editAction} ${sheet.name}`}
                        className="inline-flex size-9 scroll-mt-20 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Pencil aria-hidden="true" className="size-4" />
                      </Link>

                      <button
                        type="button"
                        aria-label={`${CHORD_SHEET_COPY.deleteAction} ${sheet.name}`}
                        onClick={() => onDeleteRequest(sheet)}
                        className="inline-flex size-9 cursor-pointer scroll-mt-20 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1 text-foreground/85">
                      <InstrumentIcon
                        instrument={sheet.instrument}
                        className="size-3.5 shrink-0 text-primary/80"
                      />
                      {formatInstrument(sheet.instrument)}
                    </span>

                    {sheet.key && (
                      <Badge
                        variant="secondary"
                        className="border-primary/15 bg-primary/10 px-2 py-0 font-mono text-[11px] font-semibold text-primary dark:bg-primary/15"
                      >
                        {sheet.key}
                      </Badge>
                    )}

                    {tempoLabel && (
                      <span className="font-mono tabular-nums text-foreground/85">
                        {tempoLabel}
                      </span>
                    )}

                    {sheet.instrument === 'guitar' &&
                      (sheet.capo > 0 ? (
                        <Badge
                          variant="outline"
                          className="px-2 py-0 text-[11px] font-normal text-foreground/90"
                        >
                          {formatCapo(sheet.capo)}
                        </Badge>
                      ) : (
                        <span>{CHORD_SHEET_COPY.noCapo}</span>
                      ))}

                    <time
                      dateTime={sheet.updatedAt.toISOString()}
                      className="ml-auto tabular-nums"
                    >
                      {formatShortSpanishDate(sheet.updatedAt)}
                    </time>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
