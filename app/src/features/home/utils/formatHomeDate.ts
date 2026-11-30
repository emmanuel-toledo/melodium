const DATE_FORMATTER = new Intl.DateTimeFormat('es', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

/**
 * Formats a local date in Spanish short form without commas and with an
 * uppercase initial letter (e.g. `"Sábado 28 de noviembre"`, FR-2, D13).
 */
export function formatHomeDate(date: Date): string {
  const withoutCommas = DATE_FORMATTER.format(date).replace(/,/g, '').trim()
  return withoutCommas.charAt(0).toLocaleUpperCase('es') + withoutCommas.slice(1)
}
