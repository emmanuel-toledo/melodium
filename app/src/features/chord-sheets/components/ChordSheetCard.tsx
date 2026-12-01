import { Calendar, Guitar, Pencil, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/shared/components/shadcn/ui/badge'
import { Button } from '@/shared/components/shadcn/ui/button'
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/shared/components/shadcn/ui/card'
import type {
  ChordSheet,
  ChordSheetNavState,
} from '../interfaces/chordSheet.interface'
import {
  CHORD_SHEET_COPY,
  CHORD_SHEETS_ROUTES,
} from '../utils/chordSheetConstants'
import {
  extractPreviewLines,
  formatCapoBadge,
  formatInstrument,
  formatShortSpanishDate,
  formatTempo,
} from '../utils/formatChordSheet'

interface ChordSheetCardProps {
  sheet: ChordSheet
  fromSearch: string
  onDeleteRequest: (sheet: ChordSheet) => void
}

export function ChordSheetCard({
  sheet,
  fromSearch,
  onDeleteRequest,
}: ChordSheetCardProps) {
  const tempoLabel = formatTempo(sheet.tempo)
  const capoBadge = formatCapoBadge(sheet.capo)
  const preview = extractPreviewLines(sheet.content, 3)
  const createdLabel = formatShortSpanishDate(sheet.createdAt)
  const navState: ChordSheetNavState = { fromSearch }

  return (
    <Card className="flex h-full flex-col justify-between transition-colors hover:ring-primary/35 motion-reduce:transition-none">
      <CardHeader className="gap-3">
        <CardTitle className="text-lg leading-snug">
          <Link
            to={CHORD_SHEETS_ROUTES.detail(sheet.id)}
            state={navState}
            className="block scroll-mt-20 break-words text-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {sheet.name}
          </Link>
        </CardTitle>

        <div className="flex flex-wrap items-center gap-1.5">
          {sheet.key !== null && (
            <Badge variant="default" className="font-mono">
              {sheet.key}
            </Badge>
          )}
          <Badge variant="secondary" className="gap-1">
            <Guitar aria-hidden="true" className="size-3" />
            {formatInstrument(sheet.instrument)}
          </Badge>
          {tempoLabel !== null && (
            <Badge variant="outline">{tempoLabel}</Badge>
          )}
          {capoBadge !== null && <Badge variant="outline">{capoBadge}</Badge>}
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-3">
        <pre
          aria-hidden="true"
          className="line-clamp-3 overflow-hidden rounded-xl bg-muted/60 px-3 py-2.5 font-mono text-xs leading-relaxed whitespace-pre text-muted-foreground"
        >
          {preview}
        </pre>

        <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Calendar aria-hidden="true" className="size-3.5 shrink-0" />
          <span>{createdLabel}</span>
        </p>
      </CardContent>

      <CardFooter className="grid items-center justify-center grid-cols-2 gap-2 border-t border-border/60 pt-4">
        <Button
          variant="outline"
          size="sm"
          asChild
          className="scroll-mt-20 w-full gap-x-2 text-xs"
        >
          <Link
            to={CHORD_SHEETS_ROUTES.edit(sheet.id)}
            state={navState}
            aria-label={`${CHORD_SHEET_COPY.editAction} ${sheet.name}`}
          >
            <Pencil data-icon="inline-center text-xs" />
            {CHORD_SHEET_COPY.editAction}
          </Link>
        </Button>

        <Button
          type="button"
          variant="destructive"
          size="sm"
          onClick={() => onDeleteRequest(sheet)}
          aria-label={`${CHORD_SHEET_COPY.deleteAction} ${sheet.name}`}
          className="scroll-mt-20 w-full gap-x-2 text-xs"
        >
          <Trash2 data-icon="inline-center text-xs" />
          {CHORD_SHEET_COPY.deleteAction}
        </Button>
      </CardFooter>
    </Card>
  )
}
