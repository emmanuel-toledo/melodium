import { useRef, useState } from 'react'
import { LogOut, RotateCcw } from 'lucide-react'
import { Badge } from '@/shared/components/shadcn/ui/badge'
import { Button } from '@/shared/components/shadcn/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/shared/components/shadcn/ui/card'
import { Spinner } from '@/shared/components/shadcn/ui/spinner'
import { AccountAvatar } from '@/shared/components/ui/AccountAvatar'
import type { SessionProfile } from '@/shared/interfaces/session.interface'
import { resolveAccountName } from '@/shared/utils/accountFormat'
import { SETTINGS_COPY } from '../utils/settingsConstants'
import { ResetPreferencesDialog } from './ResetPreferencesDialog'

export interface AccountResetSectionProps {
  profile: SessionProfile | null
  signingOut: boolean
  isDefault: boolean
  onLogout: () => void
  onResetConfirm: () => void
}

/**
 * Section 3 — Cuenta y restablecimiento (Spec 007 FR-9 / FR-10):
 * - Connected Google account summary with immediate sign-out action.
 * - Confirmation-guarded preference reset card with WCAG 2.4.3 focus handoff
 *   to the section heading (`tabIndex={-1}`) when the trigger becomes disabled.
 */
export function AccountResetSection({
  profile,
  signingOut,
  isDefault,
  onLogout,
  onResetConfirm,
}: AccountResetSectionProps) {
  const [resetDialogOpen, setResetDialogOpen] = useState(false)
  const sectionHeadingRef = useRef<HTMLHeadingElement | null>(null)
  const resetTriggerRef = useRef<HTMLButtonElement | null>(null)

  const displayName = profile?.displayName ?? null
  const trimmedEmail = profile?.email?.trim() ?? ''
  const resolvedName = resolveAccountName(displayName, trimmedEmail || null)

  return (
    <section
      aria-labelledby="settings-account-heading"
      data-slot="settings-account-section"
      className="flex flex-col gap-6"
    >
      <h2
        ref={sectionHeadingRef}
        id="settings-account-heading"
        tabIndex={-1}
        className="font-heading text-xl font-semibold tracking-tight text-foreground outline-none focus-visible:rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        {SETTINGS_COPY.accountSectionHeading}
      </h2>

      <div className="flex flex-col gap-4">
        {/* Connected Google account card */}
        <Card className="border-border/80 bg-card/75 py-5 shadow-xs">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-0">
            <CardTitle className="font-heading text-base font-semibold">
              {SETTINGS_COPY.accountCardTitle}
            </CardTitle>
            <Badge variant="outline" className="h-auto px-2.5 py-0.5 text-xs">
              {SETTINGS_COPY.googleAccountBadge}
            </Badge>
          </CardHeader>

          <CardContent className="flex flex-col gap-4 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3.5">
              <AccountAvatar
                displayName={displayName}
                photoURL={profile?.photoURL ?? null}
                size="md"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-foreground">
                  {resolvedName}
                </p>
                {trimmedEmail !== '' && (
                  <p className="truncate text-xs text-muted-foreground">
                    {trimmedEmail}
                  </p>
                )}
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              disabled={signingOut}
              onClick={onLogout}
              className="min-h-11 w-full shrink-0 cursor-pointer sm:w-auto"
            >
              {signingOut ? (
                <Spinner data-icon="inline-center" aria-hidden="true" />
              ) : (
                <LogOut data-icon="inline-center" aria-hidden="true" />
              )}
              {signingOut
                ? SETTINGS_COPY.loggingOutLabel
                : SETTINGS_COPY.logoutLabel}
            </Button>
          </CardContent>
        </Card>

        {/* Reset preferences card */}
        <div
          data-slot="settings-reset-card"
          className="flex flex-col gap-4 rounded-2xl border border-border/80 bg-card/75 p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:gap-6"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h3 className="font-heading text-base font-semibold text-foreground">
              {SETTINGS_COPY.resetTitle}
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {SETTINGS_COPY.resetDescription}
            </p>
            {isDefault && (
              <p className="pt-0.5 text-xs font-medium text-muted-foreground">
                {SETTINGS_COPY.resetAlreadyDefault}
              </p>
            )}
          </div>

          <Button
            ref={resetTriggerRef}
            type="button"
            variant="outline"
            disabled={isDefault || signingOut}
            onClick={() => setResetDialogOpen(true)}
            className="min-h-11 w-full shrink-0 cursor-pointer sm:w-auto"
          >
            <RotateCcw data-icon="inline-center" aria-hidden="true" />
            {SETTINGS_COPY.resetButton}
          </Button>
        </div>
      </div>

      <ResetPreferencesDialog
        open={resetDialogOpen}
        disabled={signingOut}
        triggerRef={resetTriggerRef}
        focusAfterResetRef={sectionHeadingRef}
        onOpenChange={setResetDialogOpen}
        onConfirm={() => {
          setResetDialogOpen(false)
          onResetConfirm()
        }}
      />
    </section>
  )
}
