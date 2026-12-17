import { Eye } from 'lucide-react'
import { Button } from '@/shared/components/shadcn/ui/button'
import { cn } from '@/shared/utils/cn'
import type { ChordSheetReaderFontScale } from '../../types/chordSheet.type'
import { CHORD_SHEET_COPY } from '../../utils/chordSheetConstants'
import type {
  ChordOnlyToken,
  ParsedSectionKind,
} from '../../utils/chordSheetContent'
import type { PlaybackBlock } from '../../utils/playbackContent'

export interface PlaybackCanvasProps {
  blocks: readonly PlaybackBlock[]
  fontScale: ChordSheetReaderFontScale
  highlightEnabled: boolean
  activeHighlightIndex: number
  leadOutHeightPx: number
  hiddenChordsOnlySheet: boolean
  onShowChordsCta: () => void
  scrollContainerRef: (node: HTMLElement | null) => (() => void) | undefined
  linesRef: (node: HTMLElement | null) => (() => void) | undefined
}

const FONT_SCALE_CLASSES: Record<ChordSheetReaderFontScale, string> = {
  sm: 'text-[0.875rem] leading-[1.6]',
  md: 'text-[1rem] leading-[1.65]',
  lg: 'text-[1.1875rem] leading-[1.65]',
  xl: 'text-[1.375rem] leading-[1.7]',
}

const SECTION_STYLE_BY_KIND: Record<ParsedSectionKind, string> = {
  intro: 'border-l-primary/70 bg-primary/8 text-primary dark:bg-primary/15',
  verso: 'border-l-foreground/45 bg-muted/75 text-foreground',
  'pre-coro': 'border-l-primary/80 bg-accent/70 text-accent-foreground',
  coro: 'border-l-primary bg-primary/14 text-primary font-semibold dark:bg-primary/22',
  puente:
    'border-l-secondary-foreground/55 bg-secondary/80 text-secondary-foreground',
  solo: 'border-l-primary/75 bg-accent/80 text-accent-foreground',
  outro: 'border-l-muted-foreground/60 bg-muted/70 text-muted-foreground',
  custom: 'border-l-primary/60 bg-muted/65 text-foreground',
}

function ChordsOnlyRow({
  tokens,
  isActive = false,
}: {
  tokens: readonly ChordOnlyToken[]
  isActive?: boolean
}) {
  return (
    <div
      data-slot="playback-chords-row"
      className="whitespace-pre text-foreground"
    >
      {tokens.map((token, tokenIndex) => {
        if (token.type === 'space') {
          return <span key={`space-${tokenIndex}`}>{token.text}</span>
        }
        return (
          <span
            key={`chord-${tokenIndex}`}
            data-slot="playback-chord-badge"
            data-chord={token.chord.symbol}
            className={cn(
              'inline-flex items-baseline rounded-md px-[0.35em] py-[0.08em] font-mono text-[1em] font-semibold text-primary',
              isActive
                ? 'border border-primary/35 bg-background/95 dark:bg-background'
                : 'bg-primary/12 dark:bg-primary/20',
            )}
          >
            {token.chord.symbol}
          </span>
        )
      })}
    </div>
  )
}

/**
 * Scrollable full-viewport stage canvas (`Spec 010 FR-2`, `FR-4`, `FR-7`):
 * - Preserves original line breaks, spaces, and horizontal alignment with
 *   STRICT zero text wrapping (`whitespace-pre`, `flex-nowrap`, `w-max min-w-full`).
 * - Renders non-interactive visual chord `<span>` pills (zero hover/modal/audio).
 * - Measures natural song height on independent `[data-slot="playback-lines"]`
 *   so short songs never receive artificial scrollbars while scrollable songs
 *   receive exact conditional `32%` bottom lead-out clearance when highlighting
 *   is enabled.
 */
export function PlaybackCanvas({
  blocks,
  fontScale,
  highlightEnabled,
  activeHighlightIndex,
  leadOutHeightPx,
  hiddenChordsOnlySheet,
  onShowChordsCta,
  scrollContainerRef,
  linesRef,
}: PlaybackCanvasProps) {
  return (
    <div
      ref={scrollContainerRef}
      role="region"
      tabIndex={0}
      aria-label={CHORD_SHEET_COPY.playbackCanvasAriaLabel}
      data-slot="playback-canvas"
      data-font-scale={fontScale}
      data-highlight-enabled={highlightEnabled ? 'true' : 'false'}
      className={cn(
        'studio-scroll relative min-h-0 flex-1 overflow-auto bg-background font-mono outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        FONT_SCALE_CLASSES[fontScale],
      )}
    >
      {hiddenChordsOnlySheet ? (
        <div
          data-slot="playback-chords-hidden-notice"
          className="flex min-h-full w-full flex-col items-center justify-center px-6 py-12 text-center font-sans"
        >
          <div className="flex max-w-md flex-col items-center gap-4 rounded-2xl border border-border/80 bg-card/90 p-6 shadow-xs">
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              {CHORD_SHEET_COPY.playbackHiddenChordsOnlyNotice}
            </p>
            <Button
              type="button"
              onClick={onShowChordsCta}
              className="min-h-10 rounded-full px-5"
            >
              <Eye aria-hidden="true" data-icon="inline-start" />
              {CHORD_SHEET_COPY.playbackShowChordsCta}
            </Button>
          </div>
        </div>
      ) : blocks.length === 0 ? (
        <div className="flex min-h-full w-full items-center justify-center px-6 py-12 text-center font-sans">
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
            {CHORD_SHEET_COPY.detailReaderEmptyState}
          </p>
        </div>
      ) : (
        <div
          data-slot="playback-content"
          className="w-max min-w-full px-3 pt-5 pb-8 sm:px-8 sm:pt-6 lg:px-12"
        >
          <div
            ref={linesRef}
            data-slot="playback-lines"
            className="flex flex-col gap-[0.45em]"
          >
            {blocks.map((block) => {
              if (block.type === 'blank') {
                return (
                  <div
                    key={block.id}
                    data-slot="playback-blank"
                    aria-hidden="true"
                    className="h-[0.95em]"
                  />
                )
              }

              if (block.type === 'section') {
                return (
                  <div
                    key={block.id}
                    data-slot="playback-section"
                    data-section-kind={block.kind}
                    className="mt-[0.9em] mb-[0.2em] pl-3.5 first:mt-0"
                  >
                    <span
                      className={cn(
                        'inline-flex items-center rounded-r-lg border-l-[3px] px-[0.75em] py-[0.18em] font-heading text-[0.75em] font-semibold tracking-wide whitespace-pre uppercase',
                        SECTION_STYLE_BY_KIND[block.kind],
                      )}
                    >
                      {block.label}
                    </span>
                  </div>
                )
              }

              const isActive =
                highlightEnabled &&
                activeHighlightIndex === block.highlightIndex
              const isDimmed =
                highlightEnabled &&
                activeHighlightIndex !== -1 &&
                !isActive

              return (
                <div
                  key={block.id}
                  data-slot="playback-block"
                  data-block-type={block.type}
                  data-playback-highlight-index={block.highlightIndex}
                  data-playback-active={isActive ? 'true' : undefined}
                  data-playback-dimmed={isDimmed ? 'true' : undefined}
                  aria-current={isActive ? 'location' : undefined}
                  className={cn(
                    'rounded-r-xl py-[0.25em] pr-4 transition-[background-color,border-color,opacity] duration-150 ease-out motion-reduce:transition-none',
                    highlightEnabled
                      ? cn(
                          'border-l-[3px] pl-3',
                          isActive
                            ? 'border-l-primary bg-primary/10 opacity-100 dark:bg-primary/16'
                            : isDimmed
                              ? 'border-l-transparent opacity-55'
                              : 'border-l-transparent opacity-100',
                        )
                      : 'pl-3.5 opacity-100',
                  )}
                >
                  {block.type === 'chord-lyric-pair' && (
                    <div className="flex flex-col gap-[0.12em]">
                      <ChordsOnlyRow
                        tokens={block.chordTokens}
                        isActive={isActive}
                      />
                      <p
                        data-slot="playback-lyric-line"
                        className="whitespace-pre text-foreground"
                      >
                        {block.lyricText}
                      </p>
                    </div>
                  )}

                  {block.type === 'chords-only' && (
                    <ChordsOnlyRow tokens={block.tokens} isActive={isActive} />
                  )}

                  {block.type === 'chord-lyric' && (
                    <div
                      data-slot="playback-chord-lyric-row"
                      className="flex flex-nowrap items-end py-[0.08em]"
                    >
                      {block.segments.map((segment, segIndex) => {
                        const hasEmptyLyric = segment.lyric.length === 0
                        return (
                          <span
                            key={`seg-${segIndex}`}
                            className={cn(
                              'inline-flex shrink-0 flex-col items-start',
                              hasEmptyLyric &&
                                segment.chord !== null &&
                                'mr-1.5',
                            )}
                          >
                            {segment.chord !== null ? (
                              <span
                                data-slot="playback-chord-badge"
                                data-chord={segment.chord.symbol}
                                className={cn(
                                  'mb-0.5 inline-flex min-h-[1.45em] items-center rounded-md px-[0.4em] py-[0.12em] font-mono text-[0.875em] leading-none font-semibold text-primary',
                                  isActive
                                    ? 'border border-primary/35 bg-background/95 dark:bg-background'
                                    : 'bg-primary/12 dark:bg-primary/20',
                                )}
                              >
                                {segment.chord.symbol}
                              </span>
                            ) : (
                              <span
                                aria-hidden="true"
                                className="mb-0.5 min-h-[1.45em]"
                              />
                            )}
                            <span className="whitespace-pre text-foreground">
                              {hasEmptyLyric ? '\u00A0' : segment.lyric}
                            </span>
                          </span>
                        )
                      })}
                    </div>
                  )}

                  {block.type === 'lyric' && (
                    <p
                      data-slot="playback-lyric-line"
                      className="whitespace-pre text-foreground"
                    >
                      {block.text}
                    </p>
                  )}
                </div>
              )
            })}
          </div>

          {highlightEnabled && leadOutHeightPx > 0 && (
            <div
              aria-hidden="true"
              data-slot="playback-lead-out"
              style={{ height: `${leadOutHeightPx}px` }}
            />
          )}
        </div>
      )}
    </div>
  )
}
