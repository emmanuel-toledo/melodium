import { HOME_COPY } from './homeModules'

const UNICODE_LETTER = /\p{L}/u

/**
 * Resolves the display name shown in "Mi cuenta" (FR-9, EC-1, EC-7, EC-8):
 * trimmed normalized `displayName` → email local-part (before `@`) → `"Músico"`.
 */
export function resolveAccountName(
  displayName: string | null,
  email: string | null,
): string {
  const normalizedName = displayName?.trim().replace(/\s+/g, ' ') ?? ''
  if (normalizedName) return normalizedName

  const trimmedEmail = email?.trim() ?? ''
  const localPart = trimmedEmail.split('@')[0].trim()
  if (localPart) return localPart

  return HOME_COPY.fallbackAccountName
}

/**
 * Derives up to 2 uppercase Unicode initials from `displayName` (first letter
 * of the first alphabetic word + first letter of the last alphabetic word).
 * Returns `null` when no alphabetic character is present (FR-9, EC-2, EC-7).
 */
export function getAccountInitials(displayName: string | null): string | null {
  const trimmed = displayName?.trim() ?? ''
  if (!trimmed) return null

  const letters = trimmed
    .split(/\s+/)
    .map((word) => word.match(UNICODE_LETTER)?.[0] ?? null)
    .filter((letter): letter is string => letter !== null)

  if (letters.length === 0) return null
  if (letters.length === 1) return letters[0].toLocaleUpperCase('es')

  return `${letters[0]}${letters[letters.length - 1]}`.toLocaleUpperCase('es')
}

/** Normalizes `photoURL` so empty or whitespace-only values become `null` (EC-2). */
export function normalizePhotoUrl(photoURL: string | null): string | null {
  const trimmed = photoURL?.trim() ?? ''
  return trimmed ? trimmed : null
}
