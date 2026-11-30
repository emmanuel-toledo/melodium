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

/** Extracts the trimmed first whitespace-delimited token from `displayName`. */
export function extractFirstName(displayName: string | null): string | null {
  const trimmed = displayName?.trim() ?? ''
  if (!trimmed) return null
  return trimmed.split(/\s+/)[0]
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
