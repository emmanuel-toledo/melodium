import { AccountAvatar } from '@/shared/components/ui/AccountAvatar'

interface HomeAccountAvatarProps {
  displayName: string | null
  photoURL: string | null
}

/** Home feature wrapper around the promoted shared `AccountAvatar` (`48×48`). */
export function HomeAccountAvatar({
  displayName,
  photoURL,
}: HomeAccountAvatarProps) {
  return (
    <AccountAvatar displayName={displayName} photoURL={photoURL} size="md" />
  )
}
