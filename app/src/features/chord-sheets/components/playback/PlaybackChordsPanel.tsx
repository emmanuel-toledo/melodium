import { Badge } from '@/shared/components/shadcn/ui/badge'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/shared/components/shadcn/ui/sheet'
import { cn } from '@/shared/utils/cn'
import type { UsedChordItem } from '../../interfaces/chordSheet.interface'
import type { InstrumentId } from '../../types/chordSheet.type'
import { CHORD_SHEET_COPY } from '../../utils/chordSheetConstants'
import { UsedChordsPanel } from '../chords/UsedChordsPanel'

export interface PlaybackChordsPanelProps {
  id: string
  isDesktop: boolean
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  instrument: InstrumentId
  capo: number
  capoAdaptedFrom?: number | null
  transposeSemitones: number
  usedChords: readonly UsedChordItem[]
  voicingBySymbol: Readonly<Record<string, number>>
  onVoicingChange: (voicingKey: string, nextIndex: number) => void
}

/**
 * Strictly visual (zero-audio) chord diagrams panel for the Playback Viewer
 * (`Spec 010 v1.3.0 FR-2`, `EC-18`, `EC-19`):
 * - Desktop (`lg+`): animated collapsible left `<aside>` (`w-80 xl:w-[21rem]`)
 *   that stays visible beside the lyrics canvas even when top/bottom controls
 *   are hidden.
 * - Mobile (`< lg`): on-demand left slide-over `<Sheet>` drawer that starts
 *   closed on entry so it never covers lyrics or traps focus.
 */
export function PlaybackChordsPanel({
  id,
  isDesktop,
  isOpen,
  onOpenChange,
  instrument,
  capo,
  capoAdaptedFrom = null,
  transposeSemitones,
  usedChords,
  voicingBySymbol,
  onVoicingChange,
}: PlaybackChordsPanelProps) {
  if (isDesktop) {
    return (
      <div
        data-slot="playback-chords-pane"
        data-state={isOpen ? 'open' : 'closed'}
        className={cn(
          'flex min-h-0 shrink-0 overflow-hidden transition-[width] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none',
          isOpen ? 'w-80 xl:w-[21rem]' : 'pointer-events-none w-0',
        )}
      >
        <aside
          id={id}
          aria-label={CHORD_SHEET_COPY.usedChordsTitle}
          aria-hidden={!isOpen}
          inert={!isOpen}
          data-slot="playback-chords-sidebar"
          className={cn(
            'flex min-h-0 w-80 shrink-0 flex-col border-r border-border/80 bg-card/65 duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] xl:w-[21rem] motion-reduce:transition-none',
            isOpen
              ? 'visible translate-x-0 opacity-100 transition-[translate,opacity]'
              : 'invisible -translate-x-4 opacity-0 transition-[translate,opacity,visibility]',
          )}
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border/70 px-4 py-3">
            <h2 className="font-heading text-sm font-semibold tracking-tight text-foreground">
              {CHORD_SHEET_COPY.usedChordsTitle}
            </h2>
            <Badge
              variant="secondary"
              className="h-auto min-h-5 px-2 font-mono text-xs tabular-nums"
            >
              {usedChords.length}
            </Badge>
          </div>

          <div className="flex min-h-0 flex-1 flex-col p-3.5">
            <UsedChordsPanel
              usedChords={usedChords}
              instrument={instrument}
              capo={capo}
              capoAdaptedFrom={capoAdaptedFrom}
              transposeSemitones={transposeSemitones}
              voicingBySymbol={voicingBySymbol}
              onVoicingChange={onVoicingChange}
              disableAudio
              variant="studio"
            />
          </div>
        </aside>
      </div>
    )
  }

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        data-slot="playback-chords-drawer"
        className="gap-3 p-0"
      >
        <SheetHeader className="border-b border-border/80 pb-3">
          <SheetTitle className="flex items-center gap-2">
            <span>{CHORD_SHEET_COPY.usedChordsTitle}</span>
            <Badge
              variant="secondary"
              className="h-auto min-h-5 px-2 font-mono text-xs tabular-nums"
            >
              {usedChords.length}
            </Badge>
          </SheetTitle>
          <SheetDescription className="sr-only">
            {CHORD_SHEET_COPY.detailChordsDrawerDescription}
          </SheetDescription>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col px-4 pb-4">
          <UsedChordsPanel
            usedChords={usedChords}
            instrument={instrument}
            capo={capo}
            capoAdaptedFrom={capoAdaptedFrom}
            transposeSemitones={transposeSemitones}
            voicingBySymbol={voicingBySymbol}
            onVoicingChange={onVoicingChange}
            disableAudio
            variant="drawer"
          />
        </div>
      </SheetContent>
    </Sheet>
  )
}
