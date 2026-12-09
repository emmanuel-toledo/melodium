import type { ChordTheoryInfo } from '@/shared/interfaces/chordDiagram.interface'
import { cn } from '@/shared/utils/cn'
import { CHORD_LIBRARY_COPY } from '../utils/chordLibraryConstants'

export interface ChordTheoryStripProps {
  theory: ChordTheoryInfo
}

/**
 * Structured music-theory strip rendered inside `ChordDetailDialog` (`Spec 009 FR-6`):
 * - Displays canonical sharp notes with non-color-only `"Raíz"` role cue on the root.
 * - Highlights slash bass notes distinctly, differentiating chord-tone inversions
 *   from external slash bass notes.
 * - Displays accurate harmonic interval formula chips (`add9` → `1, 3, 5, 9`) with
 *   Spanish interval names for screen readers and tooltips.
 */
export function ChordTheoryStrip({ theory }: ChordTheoryStripProps) {
  return (
    <section
      aria-label="Teoría del acorde"
      data-slot="chord-theory-strip"
      className="grid gap-3 rounded-2xl border border-border/80 bg-muted/35 p-3.5 sm:grid-cols-2 sm:p-4"
    >
      {/* Notes */}
      <div className="flex flex-col gap-2">
        <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          {CHORD_LIBRARY_COPY.notesHeading}
        </span>

        <div
          data-slot="chord-theory-notes"
          className="flex flex-wrap items-center gap-1.5"
        >
          {theory.intervals.map((interval) => (
            <span
              key={`${interval.degree}-${interval.note}`}
              data-slot={interval.isRoot ? 'chord-note-root' : 'chord-note'}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-xs font-semibold',
                interval.isRoot
                  ? 'border-primary/50 bg-primary/12 text-primary'
                  : 'border-border/80 bg-background text-foreground',
              )}
            >
              <span>{interval.note}</span>
              {interval.isRoot && (
                <span className="rounded-full bg-primary/15 px-1.5 py-0.25 font-sans text-[10px] font-semibold tracking-normal text-primary">
                  {CHORD_LIBRARY_COPY.rootNoteCue}
                </span>
              )}
            </span>
          ))}

          {theory.slashBass && (
            <span
              data-slot="chord-note-slash-bass"
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-primary/55 bg-accent/70 px-2.5 py-1 text-xs font-medium text-accent-foreground"
            >
              {theory.slashBass.matchingDegree !== null
                ? CHORD_LIBRARY_COPY.slashBassInversionCue(
                    theory.slashBass.displayNote,
                    theory.slashBass.matchingDegree,
                  )
                : CHORD_LIBRARY_COPY.slashBassExternalCue(
                    theory.slashBass.displayNote,
                  )}
            </span>
          )}
        </div>
      </div>

      {/* Intervals */}
      <div className="flex flex-col gap-2">
        <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          {CHORD_LIBRARY_COPY.intervalsHeading}
        </span>

        <div
          data-slot="chord-theory-intervals"
          className="flex flex-wrap items-center gap-1.5"
        >
          {theory.intervals.map((interval) => (
            <span
              key={`interval-${interval.degree}`}
              title={`${interval.spanishName} (${interval.note})`}
              aria-label={`${interval.degree}: ${interval.spanishName} (${interval.note})`}
              className={cn(
                'inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs',
                interval.isRoot
                  ? 'border-primary/40 bg-primary/10 font-semibold text-primary'
                  : 'border-border/80 bg-background text-foreground',
              )}
            >
              <span className="font-mono font-semibold">{interval.degree}</span>
              <span className="hidden text-[11px] text-muted-foreground sm:inline">
                · {interval.spanishName}
              </span>
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}
