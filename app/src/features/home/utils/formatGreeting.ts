/**
 * Derives the time-of-day Spanish greeting from local browser hours (FR-3, EC-6):
 * - 05:00 – 11:59 → "Buenos días"
 * - 12:00 – 18:59 → "Buenas tardes"
 * - 19:00 – 04:59 → "Buenas noches"
 */
export function getTimeGreeting(date: Date): string {
  const hour = date.getHours()
  if (hour >= 5 && hour < 12) return 'Buenos días'
  if (hour >= 12 && hour < 19) return 'Buenas tardes'
  return 'Buenas noches'
}

const UNICODE_LETTER = /\p{L}/u
const EDGE_NON_LETTER_OR_DIGIT = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu

/** Extracts the first alphabetic whitespace-delimited token from `displayName`, stripping outer punctuation. */
export function extractFirstName(displayName: string | null): string | null {
  const trimmed = displayName?.trim().normalize('NFC') ?? ''
  if (!trimmed) return null
  for (const rawToken of trimmed.split(/\s+/)) {
    const cleaned = rawToken.replace(EDGE_NON_LETTER_OR_DIGIT, '')
    if (cleaned && UNICODE_LETTER.test(cleaned)) {
      return cleaned
    }
  }
  return null
}

/** Builds the personalized greeting with clean comma-free fallback (FR-3, EC-1). */
export function formatGreeting(
  date: Date,
  displayName: string | null,
): string {
  const base = getTimeGreeting(date)
  const firstName = extractFirstName(displayName)
  return firstName ? `${base}, ${firstName}` : base
}
