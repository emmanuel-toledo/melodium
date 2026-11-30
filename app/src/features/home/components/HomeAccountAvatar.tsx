import { useState } from 'react'
import { User } from 'lucide-react'
import { getAccountInitials, normalizePhotoUrl } from '../utils/formatAccount'

interface HomeAccountAvatarProps {
  displayName: string | null
  photoURL: string | null
}

/**
 * Account avatar with explicit dimensions (`48×48`, CLS = 0), `no-referrer`
 * policy for Google photos, and automatic error reset keyed by URL without
 * `useEffect` (FR-9, D8, D15, EC-2, EC-3).
 */
export function HomeAccountAvatar({
  displayName,
  photoURL,
}: HomeAccountAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  const url = normalizePhotoUrl(photoURL)
  const showImage = url !== null && failedUrl !== url

  if (showImage) {
    return (
      <img
        src={url}
        alt=""
        width={48}
        height={48}
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(url)}
        className="size-12 shrink-0 rounded-full object-cover ring-1 ring-border"
      />
    )
  }

  const initials = getAccountInitials(displayName)

  return (
    <span
      aria-hidden="true"
      className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/12 font-heading text-sm font-semibold text-primary ring-1 ring-primary/20"
    >
      {initials ?? <User aria-hidden="true" className="size-5" />}
    </span>
  )
}
