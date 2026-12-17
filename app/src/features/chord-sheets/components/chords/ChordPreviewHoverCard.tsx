import { useCallback } from 'react'
import { Badge } from '@/shared/components/shadcn/ui/badge'
import { ChordDiagramCard } from '@/shared/components/ui/ChordDiagramCard'
import {
  getVoicingStorageKey,
  resolveChordDiagram,
} from '@/shared/utils/chordCatalog'
import type { InstrumentId } from '../../types/chordSheet.type'
import { CHORD_SHEET_COPY } from '../../utils/chordSheetConstants'
import type { ChordInteractionEvent } from './ChordSheetReader'

export interface ChordPreviewHoverCardProps {
  /** Active mouse-hovered chord interaction from `ChordSheetReader` (null hides preview). */
  hoveredChord: ChordInteractionEvent | null
  instrument: InstrumentId
  capo: number
  /** Non-null when viewing a Guitar capo sheet adapted to Piano real pitch. */
  capoAdaptedFrom?: number | null
  voicingBySymbol: Readonly<Record<string, number>>
  /** Invoked on global `Escape` or window scroll so hovercards dismiss cleanly even when focus sits on `<main>`. */
  onDismiss?: () => void
}

const GUITAR_HOVER_CARD_WIDTH = 192
const PIANO_HOVER_CARD_WIDTH = 248
const ESTIMATED_HOVER_CARD_HEIGHT = 248
const VIEWPORT_MARGIN = 12
const ANCHOR_GAP = 10

/**
 * Single parent-owned, non-blocking floating chord preview card shown on desktop
 * mouse hover (`pointer-events-none`, never steals focus — WCAG 3.2.1 & 1.4.13).
 * Uses a React 19 ref callback cleanup (zero `useEffect`) to listen for window
 * `Escape` and scroll events while mounted.
 */
export function ChordPreviewHoverCard({
  hoveredChord,
  instrument,
  capo,
  capoAdaptedFrom = null,
  voicingBySymbol,
  onDismiss,
}: ChordPreviewHoverCardProps) {
  const dismissLifecycleRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node || typeof window === 'undefined' || !onDismiss) {
        return undefined
      }

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          onDismiss()
        }
      }
      const handleScroll = () => {
        onDismiss()
      }

      window.addEventListener('keydown', handleKeyDown)
      window.addEventListener('scroll', handleScroll, { passive: true })
      return () => {
        window.removeEventListener('keydown', handleKeyDown)
        window.removeEventListener('scroll', handleScroll)
      }
    },
    [onDismiss],
  )

  if (hoveredChord === null) return null

  const { symbol, originalSymbol, anchorRect } = hoveredChord
  const resolved = resolveChordDiagram(symbol, instrument)
  const voicingKey = resolved.definition
    ? getVoicingStorageKey(instrument, symbol)
    : undefined
  const fallbackVoicingKey = resolved.definition?.symbol
    ? getVoicingStorageKey(instrument, resolved.definition.symbol)
    : undefined
  const voicingIndex =
    (voicingKey ? voicingBySymbol[voicingKey] : undefined) ??
    (fallbackVoicingKey ? voicingBySymbol[fallbackVoicingKey] : undefined) ??
    0
  const isTransposed = symbol !== originalSymbol
  const effectiveCapo = instrument === 'piano' ? 0 : capo
  const cardWidth =
    instrument === 'piano' ? PIANO_HOVER_CARD_WIDTH : GUITAR_HOVER_CARD_WIDTH

  const viewportWidth =
    typeof window !== 'undefined' ? window.innerWidth : 1024
  const viewportHeight =
    typeof window !== 'undefined' ? window.innerHeight : 768

  const idealLeft = anchorRect.left + anchorRect.width / 2 - cardWidth / 2
  const maxLeft = Math.max(
    VIEWPORT_MARGIN,
    viewportWidth - cardWidth - VIEWPORT_MARGIN,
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

  const showHeaderBadges = isTransposed || capoAdaptedFrom !== null

  return (
    <div
      ref={dismissLifecycleRef}
      role="tooltip"
      data-slot="chord-preview-hover-card"
      data-chord={symbol}
      data-instrument={instrument}
      style={{ width: `${cardWidth}px`, ...positionStyle }}
      className="pointer-events-none fixed z-50 rounded-2xl border border-border bg-popover/95 p-2 shadow-lg ring-1 ring-foreground/10 backdrop-blur-md animate-in fade-in-0 zoom-in-95 duration-150 motion-reduce:animate-none"
    >
      {showHeaderBadges && (
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 px-1">
          {isTransposed && (
            <Badge variant="secondary" className="font-mono text-[10px]">
              {CHORD_SHEET_COPY.transposeOriginalChordLabel(originalSymbol)}
            </Badge>
          )}
          {capoAdaptedFrom !== null && (
            <Badge variant="outline" className="text-[10px] text-primary">
              {CHORD_SHEET_COPY.capoAdaptedShortBadge(capoAdaptedFrom)}
            </Badge>
          )}
        </div>
      )}

      <ChordDiagramCard
        displaySymbol={symbol}
        definition={resolved.definition}
        instrument={instrument}
        isBaseFallback={resolved.isBaseFallback}
        capo={effectiveCapo}
        voicingIndex={voicingIndex}
        className="border-0 bg-transparent p-1.5 hover:border-transparent"
      />
    </div>
  )
}
