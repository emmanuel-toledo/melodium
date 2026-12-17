import { useState } from 'react'
import { User } from 'lucide-react'
import { getAccountInitials, normalizePhotoUrl } from '@/shared/utils/accountFormat'
import { cn } from '@/shared/utils/cn'

export type AccountAvatarSize = 'sm' | 'md'

export interface AccountAvatarProps {
  displayName: string | null
  photoURL: string | null
  size?: AccountAvatarSize
  className?: string
}

const SIZE_CONFIG: Record<
  AccountAvatarSize,
  { dimension: number; container: string; text: string; icon: string }
> = {
  sm: {
    dimension: 32,
    container: 'size-8',
    text: 'text-xs',
    icon: 'size-4',
  },
  md: {
    dimension: 48,
    container: 'size-12',
    text: 'text-sm',
    icon: 'size-5',
  },
}

/**
 * Domain-agnostic account avatar with explicit dimensions (CLS = 0),
 * `no-referrer` policy for external profile photos, and automatic error reset
 * keyed by URL without `useEffect` (Spec 002 FR-9, promoted via Spec 004 FR-7).
 */
export function AccountAvatar({
  displayName,
  photoURL,
  size = 'md',
  className,
}: AccountAvatarProps) {
  const url = normalizePhotoUrl(photoURL)
  const [prevUrl, setPrevUrl] = useState<string | null>(url)
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  if (url !== prevUrl) {
    setPrevUrl(url)
    if (failedUrl !== null) {
      setFailedUrl(null)
    }
  }
  const { dimension, container, text, icon } = SIZE_CONFIG[size]

  const showImage = url !== null && failedUrl !== url

  if (showImage) {
    return (
      <img
        src={url}
        alt=""
        width={dimension}
        height={dimension}
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(url)}
        className={cn(
          container,
          'shrink-0 rounded-full object-cover ring-1 ring-border',
          className,
        )}
      />
    )
  }

  const initials = getAccountInitials(displayName)

  return (
    <span
      aria-hidden="true"
      className={cn(
        container,
        text,
        'flex shrink-0 items-center justify-center rounded-full bg-primary/12 font-heading font-semibold text-primary ring-1 ring-primary/20',
        className,
      )}
    >
      {initials ?? <User aria-hidden="true" className={icon} />}
    </span>
  )
}
