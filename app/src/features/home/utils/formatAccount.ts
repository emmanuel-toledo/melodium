import {
  getAccountInitials,
  normalizePhotoUrl,
  resolveAccountName as resolveSharedAccountName,
} from '@/shared/utils/accountFormat'
import { HOME_COPY } from './homeModules'

export { getAccountInitials, normalizePhotoUrl }

/**
 * Resolves the display name shown in "Mi cuenta" using the promoted shared
 * formatter with Home's configured fallback label.
 */
export function resolveAccountName(
  displayName: string | null,
  email: string | null,
): string {
  return resolveSharedAccountName(
    displayName,
    email,
    HOME_COPY.fallbackAccountName,
  )
}
