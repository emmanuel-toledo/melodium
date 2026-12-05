import { Badge } from '@/shared/components/shadcn/ui/badge'
import type { InstrumentId } from '../../types/chordSheet.type'
import { CHORD_SHEET_COPY } from '../../utils/chordSheetConstants'
import { resolveChordDiagram } from '../../utils/guitarChords'
import { ChordDiagramCard } from './ChordDiagramCard'
import type { ChordInteractionEvent } from './ChordSheetReader'

export interface ChordPreviewHoverCardProps {
  /** Active mouse-hovered chord interaction from `ChordSheetReader` (null hides preview). */
  hoveredChord: ChordInteractionEvent | null
  instrument: InstrumentId
  capo: number
  voicingBySymbol: Readonly<Record<string, number>>
}

const HOVER_CARD_WIDTH = 192
const ESTIMATED_HOVER_CARD_HEIGHT = 248
const VIEWPORT_MARGIN = 12
const ANCHOR_GAP = 10

/**
 * Single parent-owned, non-blocking floating chord preview card shown on desktop
 * mouse hover (`pointer-events-none`, never steals focus — WCAG 3.2.1 & 1.4.13,
 * Spec 003 v1.5.0 FR-24 / D38).
 * Applies exact order: visual transposition (via `hoveredChord.symbol`) → diagram
 * resolution → active `capo`.
 */
export function ChordPreviewHoverCard({
  hoveredChord,
  instrument,
  capo,
  voicingBySymbol,
}: ChordPreviewHoverCardProps) {
  if (hoveredChord === null) return null

  const { symbol, originalSymbol, anchorRect } = hoveredChord
  const resolved = resolveChordDiagram(symbol, instrument)
  const canonicalSymbol = resolved.definition?.symbol
  const voicingIndex = canonicalSymbol
    ? (voicingBySymbol[canonicalSymbol] ?? 0)
    : 0
  const isTransposed = symbol !== originalSymbol

  const viewportWidth =
    typeof window !== 'undefined' ? window.innerWidth : 1024
  const viewportHeight =
    typeof window !== 'undefined' ? window.innerHeight : 768

  const idealLeft =
    anchorRect.left + anchorRect.width / 2 - HOVER_CARD_WIDTH / 2
  const maxLeft = Math.max(
    VIEWPORT_MARGIN,
    viewportWidth - HOVER_CARD_WIDTH - VIEWPORT_MARGIN,
  )
  const left = Math.min(Math.max(VIEWPORT_MARGIN, idealLeft), maxLeft)

  const fitsAbove =
    anchorRect.top - ESTIMATED_HOVER_CARD_HEIGHT - ANCHOR_GAP >= VIEWPORT_MARGIN

  const positionStyle = fitsAbove
    ? {
        left: `${left}px`,
        bottom: `${Math.max(VIEWPORT_MARGIN, viewportHeight - anchorRect.top + ANCHOR_GAP)}px`,
      }
    : {
        left: `${left}px`,
        top: `${Math.min(
          anchorRect.bottom + ANCHOR_GAP,
          Math.max(
            VIEWPORT_MARGIN,
            viewportHeight - ESTIMATED_HOVER_CARD_HEIGHT - VIEWPORT_MARGIN,
          ),
        )}px`,
      }

  return (
    <div
      role="tooltip"
      data-slot="chord-preview-hover-card"
      data-chord={symbol}
      style={{ width: `${HOVER_CARD_WIDTH}px`, ...positionStyle }}
      className="pointer-events-none fixed z-50 rounded-2xl border border-border bg-popover/95 p-2 shadow-lg ring-1 ring-foreground/10 backdrop-blur-md animate-in fade-in-0 zoom-in-95 duration-150 motion-reduce:animate-none"
    >
      {isTransposed && (
        <div className="mb-1.5 flex items-center justify-between px-1">
          <Badge variant="secondary" className="font-mono text-[10px]">
            {CHORD_SHEET_COPY.transposeOriginalChordLabel(originalSymbol)}
          </Badge>
        </div>
      )}

      <ChordDiagramCard
        displaySymbol={symbol}
        definition={resolved.definition}
        isBaseFallback={resolved.isBaseFallback}
        capo={capo}
        voicingIndex={voicingIndex}
        className="border-0 bg-transparent p-1.5 hover:border-transparent"
      />
    </div>
  )
}
