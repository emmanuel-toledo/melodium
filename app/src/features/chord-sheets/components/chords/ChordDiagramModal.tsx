import { Badge } from '@/shared/components/shadcn/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/shadcn/ui/dialog'
import type { InstrumentId } from '../../types/chordSheet.type'
import { CHORD_SHEET_COPY } from '../../utils/chordSheetConstants'
import { resolveChordDiagram } from '../../utils/guitarChords'
import { ChordDiagramCard } from './ChordDiagramCard'
import type { ChordInteractionEvent } from './ChordSheetReader'

export interface ChordDiagramModalProps {
  /** Active chord selected by click, tap, or keyboard activation (`null` closes modal). */
  chord: ChordInteractionEvent | null
  instrument: InstrumentId
  capo: number
  voicingBySymbol: Readonly<Record<string, number>>
  onVoicingChange: (canonicalSymbol: string, nextIndex: number) => void
  onClose: () => void
}

/**
 * Centered accessible chord diagram modal (`Dialog`) opened on click/tap/keyboard
 * from `ChordSheetReader`, optimized for mobile/tablet ergonomics and sharing
 * voicing selection (`< 1/N >`) with the left studio sidebar (Spec 003 v1.5.0 FR-24 / D38).
 */
export function ChordDiagramModal({
  chord,
  instrument,
  capo,
  voicingBySymbol,
  onVoicingChange,
  onClose,
}: ChordDiagramModalProps) {
  const symbol = chord?.symbol ?? ''
  const originalSymbol = chord?.originalSymbol ?? ''
  const isTransposed = chord !== null && symbol !== originalSymbol

  const resolved =
    chord !== null
      ? resolveChordDiagram(symbol, instrument)
      : { definition: null, isBaseFallback: false }

  const canonicalSymbol = resolved.definition?.symbol
  const voicingIndex = canonicalSymbol
    ? (voicingBySymbol[canonicalSymbol] ?? 0)
    : 0

  return (
    <Dialog
      open={chord !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent data-slot="chord-diagram-modal" className="max-w-xs sm:max-w-sm">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 px-5">
            <DialogTitle className="font-mono text-xl">{symbol}</DialogTitle>
            {isTransposed && (
              <Badge variant="secondary" className="font-mono text-[11px]">
                {CHORD_SHEET_COPY.transposeOriginalChordLabel(originalSymbol)}
              </Badge>
            )}
            {capo > 0 && (
              <Badge variant="default" className="text-[11px] ml-2">
                {CHORD_SHEET_COPY.capoBarLabel(capo)}
              </Badge>
            )}
          </div>
          <DialogDescription className="px-5 text-sm text-muted-foreground">
            {capo > 0
              ? CHORD_SHEET_COPY.capoRelativeNote
              : CHORD_SHEET_COPY.chordModalDescription(symbol)}
          </DialogDescription>
        </DialogHeader>

        {chord !== null && (
          <div className="mx-auto w-full max-w-[240px]">
            <ChordDiagramCard
              displaySymbol={symbol}
              definition={resolved.definition}
              isBaseFallback={resolved.isBaseFallback}
              capo={capo}
              voicingIndex={voicingIndex}
              onVoicingChange={
                canonicalSymbol
                  ? (nextIndex) => onVoicingChange(canonicalSymbol, nextIndex)
                  : undefined
              }
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
