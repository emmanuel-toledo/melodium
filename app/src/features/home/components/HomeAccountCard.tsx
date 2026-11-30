import { LogOut } from 'lucide-react'
import { Badge } from '@/shared/components/shadcn/ui/badge'
import { Button } from '@/shared/components/shadcn/ui/button'
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from '@/shared/components/shadcn/ui/card'
import { Spinner } from '@/shared/components/shadcn/ui/spinner'
import type { SessionProfile } from '@/shared/interfaces/session.interface'
import { cn } from '@/shared/utils/cn'
import { resolveAccountName } from '../utils/formatAccount'
import { HOME_COPY } from '../utils/homeModules'
import { HomeAccountAvatar } from './HomeAccountAvatar'

interface HomeAccountCardProps {
  profile: SessionProfile | null
  signingOut: boolean
  className?: string
  onLogout: () => void
}

/**
 * Functional "Mi cuenta" Bento card displaying Google session profile and
 * immediate sign-out action (FR-5, FR-9, FR-10, EC-1..EC-4, EC-8, EC-9).
 */
export function HomeAccountCard({
  profile,
  signingOut,
  className,
  onLogout,
}: HomeAccountCardProps) {
  const displayName = profile?.displayName ?? null
  const trimmedEmail = profile?.email?.trim() ?? ''
  const resolvedName = resolveAccountName(displayName, trimmedEmail || null)

  return (
    <Card
      className={cn(
        'h-full scroll-mt-20 justify-between gap-5 py-6',
        className,
      )}
    >
      <CardHeader className="flex flex-wrap items-center justify-between gap-2 pb-0">
        <h3 className="font-heading text-base font-semibold tracking-tight text-foreground">
          {HOME_COPY.accountTitle}
        </h3>
        <Badge variant="outline" className="h-auto px-2.5 py-0.5 text-xs">
          {HOME_COPY.googleAccountLabel}
        </Badge>
      </CardHeader>

      <CardContent className="flex items-center gap-3.5">
        <HomeAccountAvatar
          displayName={displayName}
          photoURL={profile?.photoURL ?? null}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-foreground">{resolvedName}</p>
          {trimmedEmail !== '' && (
            <p className="truncate text-xs text-muted-foreground">
              {trimmedEmail}
            </p>
          )}
        </div>
      </CardContent>

      <CardFooter>
        <Button
          type="button"
          variant="outline"
          disabled={signingOut}
          onClick={onLogout}
          className="min-h-10 w-full cursor-pointer"
        >
          {signingOut ? (
            <Spinner data-icon="inline-start" aria-hidden="true" />
          ) : (
            <LogOut data-icon="inline-start" aria-hidden="true" />
          )}
          {signingOut ? HOME_COPY.loggingOutLabel : HOME_COPY.logoutLabel}
        </Button>
      </CardFooter>
    </Card>
  )
}
