import {
  useMemo,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type Ref,
} from 'react'
import { cn } from '@/shared/utils/cn'
import type { ChordSheetReaderFontScale } from '../../types/chordSheet.type'
import { CHORD_SHEET_COPY } from '../../utils/chordSheetConstants'
import {
  parseChordSheetDocument,
  type ParsedChordDisplay,
  type ParsedSectionKind,
} from '../../utils/chordSheetContent'

/**
 * Decoupled payload emitted when a user hovers or clicks/activates a chord token
 * inside `ChordSheetReader` (Spec 003 v1.5.0 FR-24 / D36).
 */
export interface ChordInteractionEvent {
  /** Active chord symbol displayed to the user (already transposed if `transposeSemitones !== 0`). */
  symbol: string
  /** Underlying written chord symbol before visual transposition. */
  originalSymbol: string
  /** Bounding box of the triggering chord button for anchored floating previews. */
  anchorRect: DOMRect
  /** Triggering DOM button element. */
  triggerElement: HTMLButtonElement
}

export interface ChordSheetReaderProps {
  /** Raw chord sheet content string. */
  content: string
  /** Non-destructive visual transposition offset in semitones (`-11..+11`). */
  transposeSemitones?: number
  /**
   * Optional persisted reading font scale using `rem` base sizes and unitless
   * `line-height` so OS/browser text scaling composes cleanly (Spec 006 FR-7).
   */
  fontScale?: ChordSheetReaderFontScale
  /** Optional custom empty message for read-only contexts (e.g. Detail). */
  emptyMessage?: string
  /** Fired on desktop mouse hover (`pointerType === 'mouse'`). */
  onChordHover?: (event: ChordInteractionEvent) => void
  /** Fired on mouse leave, scroll, or `Escape` press (WCAG 1.4.13). */
  onChordHoverEnd?: () => void
  /** Fired on click, tap, or keyboard activation (`Enter` / `Space`). */
  onChordClick?: (event: ChordInteractionEvent) => void
  /**
   * Optional container ref for deterministic Read-mode focus handoff in the editor
   * (Spec 011 FR-3/FR-4). When omitted (e.g. Detail view), `tabIndex` is left unset.
   */
  containerRef?: Ref<HTMLDivElement>
  className?: string
}

const FONT_SCALE_CLASSES: Record<ChordSheetReaderFontScale, string> = {
  sm: 'text-[0.875rem] leading-[1.6]',
  md: 'text-[1rem] leading-[1.65]',
  lg: 'text-[1.1875rem] leading-[1.65]',
  xl: 'text-[1.375rem] leading-[1.7]',
}

const SECTION_STYLE_BY_KIND: Record<ParsedSectionKind, string> = {
  intro:
    'border-l-primary/70 bg-primary/8 text-primary dark:bg-primary/15',
  verso:
    'border-l-foreground/45 bg-muted/75 text-foreground',
  'pre-coro':
    'border-l-primary/80 bg-accent/70 text-accent-foreground',
  coro:
    'border-l-primary bg-primary/14 text-primary font-semibold dark:bg-primary/22',
  puente:
    'border-l-secondary-foreground/55 bg-secondary/80 text-secondary-foreground',
  solo:
    'border-l-primary/75 bg-accent/80 text-accent-foreground',
  outro:
    'border-l-muted-foreground/60 bg-muted/70 text-muted-foreground',
  custom:
    'border-l-primary/60 bg-muted/65 text-foreground',
}

function buildInteractionEvent(
  chord: ParsedChordDisplay,
  triggerElement: HTMLButtonElement,
): ChordInteractionEvent {
  return {
    symbol: chord.symbol,
    originalSymbol: chord.originalSymbol,
    anchorRect: triggerElement.getBoundingClientRect(),
    triggerElement,
  }
}

/**
 * Pure, data-source-decoupled monospace hybrid ChordPro reader (Spec 003 v1.5.0 FR-24,
 * extended with `rem`/`em` reading font scales in Spec 006 FR-4/FR-7).
 * - Uses monospace typography (`font-mono`, Constitution §2) so both inline `[Em]Me quieren`
 *   lines and space-aligned chord lines (`[Am]   [G]` above lyrics) align cleanly.
 * - Imports zero chord catalogs, dialogs, or stores; delegates chord diagram previews
 *   strictly via `onChordHover` / `onChordHoverEnd` / `onChordClick` callbacks.
 */
export function ChordSheetReader({
  content,
  transposeSemitones = 0,
  fontScale,
  emptyMessage,
  onChordHover,
  onChordHoverEnd,
  onChordClick,
  containerRef,
  className,
}: ChordSheetReaderProps) {
  const lines = useMemo(
    () => parseChordSheetDocument(content, transposeSemitones),
    [content, transposeSemitones],
  )
  const usesScaledTypography = fontScale !== undefined

  const handlePointerEnter = (
    chord: ParsedChordDisplay,
    event: PointerEvent<HTMLButtonElement>,
  ) => {
    if (event.pointerType !== 'mouse') return
    onChordHover?.(buildInteractionEvent(chord, event.currentTarget))
  }

  const handlePointerLeave = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType !== 'mouse') return
    onChordHoverEnd?.()
  }

  const handleClick = (
    chord: ParsedChordDisplay,
    event: MouseEvent<HTMLButtonElement>,
  ) => {
    onChordClick?.(buildInteractionEvent(chord, event.currentTarget))
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      onChordHoverEnd?.()
    }
  }

  if (lines.length === 0) {
    return (
      <div
        ref={containerRef}
        tabIndex={containerRef ? -1 : undefined}
        role="region"
        aria-label={CHORD_SHEET_COPY.readerAriaLabel}
        data-slot="chord-sheet-reader"
        data-font-scale={fontScale}
        className={cn(
          'flex min-h-[52dvh] flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/25 p-6 text-center outline-none focus-visible:ring-2 focus-visible:ring-ring lg:min-h-0',
          className,
        )}
      >
        <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
          {emptyMessage ?? CHORD_SHEET_COPY.readerEmptyState}
        </p>
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      tabIndex={containerRef ? -1 : undefined}
      role="region"
      aria-label={CHORD_SHEET_COPY.readerAriaLabel}
      data-slot="chord-sheet-reader"
      data-font-scale={fontScale}
      onScroll={() => onChordHoverEnd?.()}
      onKeyDown={handleKeyDown}
      className={cn(
        'studio-scroll min-h-[52dvh] flex-1 overflow-auto rounded-xl border border-border/70 bg-background/60 p-4 font-mono outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-6 lg:min-h-0',
        usesScaledTypography
          ? FONT_SCALE_CLASSES[fontScale]
          : 'text-sm leading-relaxed sm:text-base',
        className,
      )}
    >
      <div className="flex flex-col gap-1.5">
        {lines.map((line, lineIndex) => {
          if (line.type === 'blank') {
            return (
              <div
                key={`blank-${lineIndex}`}
                aria-hidden="true"
                className="h-3"
              />
            )
          }

          if (line.type === 'section') {
            return (
              <div
                key={`section-${lineIndex}`}
                data-slot="reader-section"
                data-section-kind={line.kind}
                className="mt-4 mb-1 first:mt-0"
              >
                <span
                  className={cn(
                    'inline-flex items-center rounded-r-lg border-l-[3px] font-heading font-semibold tracking-wide uppercase',
                    usesScaledTypography
                      ? 'px-[0.75em] py-[0.18em] text-[0.75em]'
                      : 'px-2.5 py-0.5 text-xs sm:text-[13px]',
                    SECTION_STYLE_BY_KIND[line.kind],
                  )}
                >
                  {line.label}
                </span>
              </div>
            )
          }

          if (line.type === 'chords-only') {
            return (
              <div
                key={`chords-${lineIndex}`}
                data-slot="reader-chords-line"
                className="whitespace-pre text-foreground"
              >
                {line.tokens.map((token, tokenIndex) => {
                  if (token.type === 'space') {
                    return (
                      <span key={`space-${tokenIndex}`}>{token.text}</span>
                    )
                  }

                  return (
                    <button
                      key={`chord-${tokenIndex}`}
                      type="button"
                      data-slot="reader-chord-button"
                      data-chord={token.chord.symbol}
                      data-original-chord={token.chord.originalSymbol}
                      aria-label={CHORD_SHEET_COPY.readerChordAriaLabel(
                        token.chord.symbol,
                      )}
                      onPointerEnter={(event) =>
                        handlePointerEnter(token.chord, event)
                      }
                      onPointerLeave={handlePointerLeave}
                      onClick={(event) => handleClick(token.chord, event)}
                      className={cn(
                        'inline-flex cursor-pointer items-baseline rounded-md bg-primary/12 font-mono font-semibold text-primary transition-colors hover:bg-primary/22 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-primary/20 dark:hover:bg-primary/30 motion-reduce:transition-none',
                        usesScaledTypography
                          ? 'px-[0.35em] py-[0.1em] text-[1em]'
                          : 'px-1 py-0.5 text-sm sm:text-base',
                      )}
                    >
                      {token.chord.symbol}
                    </button>
                  )
                })}
              </div>
            )
          }

          if (line.type === 'chord-lyric') {
            return (
              <div
                key={`chord-lyric-${lineIndex}`}
                data-slot="reader-chord-lyric-line"
                className="flex flex-wrap items-end gap-y-2 py-0.5"
              >
                {line.segments.map((segment, segIndex) => {
                  const hasEmptyLyric = segment.lyric.length === 0
                  return (
                    <span
                      key={`seg-${segIndex}`}
                      className={cn(
                        'inline-flex flex-col items-start',
                        hasEmptyLyric && segment.chord !== null && 'mr-1.5',
                      )}
                    >
                      {segment.chord !== null ? (
                        <button
                          type="button"
                          data-slot="reader-chord-button"
                          data-chord={segment.chord.symbol}
                          data-original-chord={segment.chord.originalSymbol}
                          aria-label={CHORD_SHEET_COPY.readerChordAriaLabel(
                            segment.chord.symbol,
                          )}
                          onPointerEnter={(event) =>
                            handlePointerEnter(segment.chord!, event)
                          }
                          onPointerLeave={handlePointerLeave}
                          onClick={(event) => handleClick(segment.chord!, event)}
                          className={cn(
                            'mb-0.5 inline-flex cursor-pointer items-center rounded-md bg-primary/12 font-mono font-semibold leading-none text-primary transition-colors hover:bg-primary/22 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-primary/20 dark:hover:bg-primary/30 motion-reduce:transition-none',
                            usesScaledTypography
                              ? 'min-h-[1.5em] px-[0.4em] py-[0.15em] text-[0.875em]'
                              : 'min-h-6 px-1.5 py-0.5 text-xs sm:text-sm',
                          )}
                        >
                          {segment.chord.symbol}
                        </button>
                      ) : (
                        <span
                          aria-hidden="true"
                          className={cn(
                            'mb-0.5',
                            usesScaledTypography ? 'min-h-[1.5em]' : 'min-h-6',
                          )}
                        />
                      )}

                      <span className="whitespace-pre-wrap text-foreground">
                        {hasEmptyLyric ? '\u00A0' : segment.lyric}
                      </span>
                    </span>
                  )
                })}
              </div>
            )
          }

          return (
            <p
              key={`lyric-${lineIndex}`}
              data-slot="reader-lyric-line"
              className="whitespace-pre-wrap text-foreground"
            >
              {line.text}
            </p>
          )
        })}
      </div>
    </div>
  )
}
