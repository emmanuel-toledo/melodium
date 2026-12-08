import type { InstrumentId } from '../types/chordSheet.type'
import { CHORD_SHEET_COPY } from './chordSheetConstants'

const shortDateFormatter = new Intl.DateTimeFormat('es', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const timeFormatter = new Intl.DateTimeFormat('es', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

const numberFormatter = new Intl.NumberFormat('es')

export function formatInstrument(instrument: InstrumentId): string {
  switch (instrument) {
    case 'guitar':
      return CHORD_SHEET_COPY.instrumentGuitar
    case 'piano':
      return CHORD_SHEET_COPY.instrumentPiano
  }
}

export function formatCapo(capo: number): string {
  return capo === 0 ? CHORD_SHEET_COPY.noCapo : `Traste ${capo}`
}

export function formatCapoBadge(capo: number): string | null {
  return capo === 0 ? null : `Capo traste ${capo}`
}

export function formatTempo(tempo: number | null): string | null {
  return tempo === null ? null : `${tempo} ${CHORD_SHEET_COPY.fieldTempoUnit}`
}

/**
 * Formats a local date in concise Spanish short format, stripping any trailing
 * period inserted by ICU runtimes on abbreviated months (e.g. `"30 nov 2026"`).
 */
export function formatShortSpanishDate(date: Date): string {
  return shortDateFormatter.format(date).replace(/\./g, '')
}

function isSameLocalCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

/**
 * Formats the Detail page's edited date when `updatedAt > createdAt`:
 * includes `HH:mm` if edited on the same local calendar day (EC-26, D19).
 */
export function formatEditedLabel(
  createdAt: Date,
  updatedAt: Date,
): string | null {
  if (updatedAt.getTime() <= createdAt.getTime()) return null
  const datePart = formatShortSpanishDate(updatedAt)
  if (isSameLocalCalendarDay(createdAt, updatedAt)) {
    return `Editada el ${datePart}, ${timeFormatter.format(updatedAt)}`
  }
  return `Editada el ${datePart}`
}

/**
 * Extracts the first `maxLines` (default 3) non-empty lines from chord sheet
 * content, skipping leading blank lines while preserving each line's indentation
 * so monospace card previews stay readable (FR-5, EC-27).
 */
export function extractPreviewLines(content: string, maxLines = 3): string {
  return content
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .slice(0, maxLines)
    .join('\n')
}

export function formatCharacterCounter(length: number, max: number): string {
  return `${numberFormatter.format(length)} / ${numberFormatter.format(max)} caracteres`
}
