const UNICODE_LETTER = /\p{L}/u

export const DEFAULT_ACCOUNT_FALLBACK_NAME = 'Músico' as const

/**
 * Resolves the display name shown across account surfaces (`PortalSidebar`,
 * `HomeAccountCard`): trimmed normalized `displayName` → email local-part
 * (before `@`) → `fallbackName` (`"Músico"`).
 */
export function resolveAccountName(
  displayName: string | null,
  email: string | null,
  fallbackName: string = DEFAULT_ACCOUNT_FALLBACK_NAME,
): string {
  const normalizedName = displayName?.trim().replace(/\s+/g, ' ') ?? ''
  if (normalizedName) return normalizedName

  const trimmedEmail = email?.trim() ?? ''
  const localPart = trimmedEmail.split('@')[0].trim()
  if (localPart) return localPart

  return fallbackName
}

/**
 * Derives up to 2 uppercase Unicode initials from `displayName` (first letter
 * of the first alphabetic word + first letter of the last alphabetic word).
 * Returns `null` when no alphabetic character is present.
 */
export function getAccountInitials(displayName: string | null): string | null {
  const trimmed = displayName?.trim().normalize('NFC') ?? ''
  if (!trimmed) return null

  const letters = trimmed
    .split(/\s+/)
    .map((word) => word.match(UNICODE_LETTER)?.[0] ?? null)
    .filter((letter): letter is string => letter !== null)

  if (letters.length === 0) return null
  if (letters.length === 1) return letters[0].toLocaleUpperCase('es')

  return `${letters[0]}${letters[letters.length - 1]}`.toLocaleUpperCase('es')
}

/**
 * Normalizes `photoURL` so empty, whitespace-only, relative, or non-HTTP(S)
 * values become `null` (preventing broken same-origin 404s or unsafe schemes).
 */
export function normalizePhotoUrl(photoURL: string | null): string | null {
  const trimmed = photoURL?.trim() ?? ''
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
      ? trimmed
      : null
  } catch {
    return null
  }
}
