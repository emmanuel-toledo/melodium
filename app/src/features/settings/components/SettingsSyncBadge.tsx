import { Check, CloudOff, RefreshCw } from 'lucide-react'
import { Badge } from '@/shared/components/shadcn/ui/badge'
import { Button } from '@/shared/components/shadcn/ui/button'
import { Spinner } from '@/shared/components/shadcn/ui/spinner'
import type { PreferencesSyncStatus } from '@/shared/constants/preferences'
import { SETTINGS_COPY } from '../utils/settingsConstants'

export interface SettingsSyncBadgeProps {
  status: PreferencesSyncStatus
  disabled: boolean
  onRetry: () => void
}

/**
 * Compact header sync status indicator supporting all 5 `PreferencesSyncStatus`
 * states (`idle` hidden, `loading`, `saving`, `synced`, `error` + `Reintentar`,
 * Spec 007 FR-1).
 */
export function SettingsSyncBadge({
  status,
  disabled,
  onRetry,
}: SettingsSyncBadgeProps) {
  if (status === 'idle') return null

  if (status === 'loading') {
    return (
      <Badge
        variant="secondary"
        data-slot="settings-sync-badge"
        data-sync-status="loading"
        className="h-8 gap-1.5 px-3 text-xs font-medium"
      >
        <Spinner aria-hidden="true" className="size-3.5" />
        <span>{SETTINGS_COPY.syncLoading}</span>
      </Badge>
    )
  }

  if (status === 'saving') {
    return (
      <Badge
        variant="secondary"
        data-slot="settings-sync-badge"
        data-sync-status="saving"
        className="h-8 gap-1.5 px-3 text-xs font-medium"
      >
        <Spinner aria-hidden="true" className="size-3.5" />
        <span>{SETTINGS_COPY.syncSaving}</span>
      </Badge>
    )
  }

  if (status === 'synced') {
    return (
      <Badge
        variant="outline"
        data-slot="settings-sync-badge"
        data-sync-status="synced"
        className="h-8 gap-1.5 border-border/80 bg-card/80 px-3 text-xs font-medium text-muted-foreground"
      >
        <Check aria-hidden="true" className="size-3.5 text-primary" />
        <span>{SETTINGS_COPY.syncSynced}</span>
      </Badge>
    )
  }

  return (
    <div
      data-slot="settings-sync-badge"
      data-sync-status="error"
      className="flex flex-wrap items-center gap-2"
    >
      <Badge
        variant="destructive"
        className="h-8 gap-1.5 px-3 text-xs font-medium"
      >
        <CloudOff aria-hidden="true" className="size-3.5" />
        <span>{SETTINGS_COPY.syncErrorBadge}</span>
      </Badge>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={onRetry}
        className="h-8 cursor-pointer gap-1.5 rounded-full px-3 text-xs"
      >
        <RefreshCw data-icon="inline-start" aria-hidden="true" />
        {SETTINGS_COPY.syncRetryButton}
      </Button>
    </div>
  )
}
