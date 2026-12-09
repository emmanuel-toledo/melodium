import { useCallback } from 'react'
import { Badge } from '@/shared/components/shadcn/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/shadcn/ui/dialog'
import { ChordDiagramCard } from '@/shared/components/ui/ChordDiagramCard'
import { useChordAudio } from '@/shared/hooks/useChordAudio'
import { stopChordAudio } from '@/shared/utils/chordAudio'
import {
  getVoicingStorageKey,
  resolveChordDiagram,
} from '@/shared/utils/chordCatalog'
import { cn } from '@/shared/utils/cn'
import type { InstrumentId } from '../../types/chordSheet.type'
import { CHORD_SHEET_COPY } from '../../utils/chordSheetConstants'
import { formatSemitoneOffset } from '../../utils/chordSheetContent'
import type { ChordInteractionEvent } from './ChordSheetReader'

export interface ChordDiagramModalProps {
  /** Active chord selected by click, tap, or keyboard activation (`null` closes modal). */
  chord: ChordInteractionEvent | null
  instrument: InstrumentId
  capo: number
  /** Non-null when viewing a Guitar capo sheet adapted to Piano real pitch (Spec 008 FR-7). */
  capoAdaptedFrom?: number | null
  /** Optional active manual transposition offset for combined adaptation notice. */
  transposeSemitones?: number
  voicingBySymbol: Readonly<Record<string, number>>
  onVoicingChange: (voicingKey: string, nextIndex: number) => void
  onClose: () => void
}

/**
 * Centered accessible chord diagram modal (`Dialog`) opened on click/tap/keyboard
 * from `ChordSheetReader`, optimized for mobile/tablet ergonomics and sharing
 * instrument-scoped voicing selection (`< 1/N >`) with the left studio sidebar
 * (Spec 003 v1.5.0 FR-24 / Spec 008 FR-3).
 */
export function ChordDiagramModal({
  chord,
  instrument,
  capo,
  capoAdaptedFrom = null,
  transposeSemitones = 0,
  voicingBySymbol,
  onVoicingChange,
  onClose,
}: ChordDiagramModalProps) {
  const { playingId, togglePlay } = useChordAudio()
  const audioCleanupRef = useCallback(() => () => stopChordAudio(), [])

  const symbol = chord?.symbol ?? ''
  const originalSymbol = chord?.originalSymbol ?? ''
  const isTransposed = chord !== null && symbol !== originalSymbol
  const isPiano = instrument === 'piano'
  const effectiveCapo = isPiano ? 0 : capo

  const resolved =
    chord !== null
      ? resolveChordDiagram(symbol, instrument)
      : { definition: null, isBaseFallback: false }

  const canonicalSymbol = resolved.definition?.symbol
  const voicingKey = canonicalSymbol
    ? getVoicingStorageKey(instrument, canonicalSymbol)
    : undefined
  const voicingIndex = voicingKey ? (voicingBySymbol[voicingKey] ?? 0) : 0
  const playId = voicingKey
    ? `sheet-modal:${voicingKey}:${voicingIndex}:${effectiveCapo}`
    : undefined

  const adaptationBadgeText =
    capoAdaptedFrom === null
      ? null
      : transposeSemitones !== 0
        ? CHORD_SHEET_COPY.capoAdaptedAndTransposedNotice(
            capoAdaptedFrom,
            formatSemitoneOffset(transposeSemitones),
          )
        : CHORD_SHEET_COPY.capoAdaptedNotice(capoAdaptedFrom)

  return (
    <Dialog
      open={chord !== null}
      onOpenChange={(open) => {
        if (!open) {
          stopChordAudio()
          onClose()
        }
      }}
    >
      <DialogContent
        data-slot="chord-diagram-modal"
        data-instrument={instrument}
        className="max-w-xs sm:max-w-sm"
      >
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 px-5">
            <DialogTitle className="font-mono text-xl">{symbol}</DialogTitle>
            {isTransposed && (
              <Badge variant="secondary" className="font-mono text-[11px]">
                {CHORD_SHEET_COPY.transposeOriginalChordLabel(originalSymbol)}
              </Badge>
            )}
            {effectiveCapo > 0 && (
              <Badge variant="default" className="ml-2 text-[11px]">
                {CHORD_SHEET_COPY.capoBarLabel(effectiveCapo)}
              </Badge>
            )}
            {adaptationBadgeText !== null && (
              <Badge variant="outline" className="text-[11px] text-primary">
                {adaptationBadgeText}
              </Badge>
            )}
          </div>
          <DialogDescription className="px-5 text-sm text-muted-foreground">
            {effectiveCapo > 0
              ? CHORD_SHEET_COPY.capoRelativeNote
              : CHORD_SHEET_COPY.chordModalDescription(symbol, instrument)}
          </DialogDescription>
        </DialogHeader>

        {chord !== null && (
          <div
            ref={audioCleanupRef}
            className={cn(
              'mx-auto w-full',
              isPiano ? 'max-w-[300px]' : 'max-w-[240px]',
            )}
          >
            <ChordDiagramCard
              displaySymbol={symbol}
              definition={resolved.definition}
              instrument={instrument}
              isBaseFallback={resolved.isBaseFallback}
              capo={effectiveCapo}
              voicingIndex={voicingIndex}
              onVoicingChange={
                voicingKey
                  ? (nextIndex) => onVoicingChange(voicingKey, nextIndex)
                  : undefined
              }
              onPlayAudio={
                resolved.definition && playId
                  ? () =>
                      togglePlay(playId, resolved.definition!, voicingIndex, {
                        capo: effectiveCapo,
                      })
                  : undefined
              }
              isPlaying={playId !== undefined && playingId === playId}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
