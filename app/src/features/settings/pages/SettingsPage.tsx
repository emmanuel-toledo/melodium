import { useId } from 'react'
import { toast } from 'sonner'
import { Separator } from '@/shared/components/shadcn/ui/separator'
import {
  isDefaultPreferences,
  type AccentColor,
  type ReaderFontScale,
  type StudioPanelMode,
  type ThemePreference,
} from '@/shared/constants/preferences'
import { usePreferencesStore } from '@/shared/stores/preferences.store'
import { useSessionStore } from '@/shared/stores/session.store'
import { AccentColorPicker } from '../components/AccentColorPicker'
import { AccountResetSection } from '../components/AccountResetSection'
import { ReadingStudioSection } from '../components/ReadingStudioSection'
import { SettingsSyncBadge } from '../components/SettingsSyncBadge'
import { ThemePreferenceCards } from '../components/ThemePreferenceCards'
import type { StudioPanelField } from '../interfaces/settings.interface'
import { resetAndSyncPreferences } from '../utils/initPreferencesSync'
import { SETTINGS_COPY, SETTINGS_TOAST_IDS } from '../utils/settingsConstants'

/**
 * Authenticated `/settings` configuration page structured as three editorial
 * stacked sections: appearance, reading/music studio, and account/reset
 * (zero `useEffect`).
 */
export function SettingsPage() {
  const themeLabelId = useId()
  const accentLabelId = useId()

  const profile = useSessionStore((state) => state.profile)
  const signingOut = useSessionStore((state) => state.signingOut)
  const requestLogout = useSessionStore((state) => state.requestLogout)

  const theme = usePreferencesStore((state) => state.theme)
  const accentColor = usePreferencesStore((state) => state.accentColor)
  const readerFontScale = usePreferencesStore((state) => state.readerFontScale)
  const leftHandedChords = usePreferencesStore(
    (state) => state.leftHandedChords,
  )
  const detailChordsPanelMode = usePreferencesStore(
    (state) => state.detailChordsPanelMode,
  )
  const editorLeftPanelMode = usePreferencesStore(
    (state) => state.editorLeftPanelMode,
  )
  const editorRightPanelMode = usePreferencesStore(
    (state) => state.editorRightPanelMode,
  )
  const playbackShowChords = usePreferencesStore(
    (state) => state.playbackShowChords,
  )
  const playbackShowChordDiagrams = usePreferencesStore(
    (state) => state.playbackShowChordDiagrams,
  )
  const playbackScrollSpeed = usePreferencesStore(
    (state) => state.playbackScrollSpeed,
  )
  const playbackHighlightEnabled = usePreferencesStore(
    (state) => state.playbackHighlightEnabled,
  )
  const systemTheme = usePreferencesStore((state) => state.systemTheme)
  const resolvedTheme = usePreferencesStore((state) => state.resolvedTheme)
  const syncStatus = usePreferencesStore((state) => state.syncStatus)
  const lastAnnouncement = usePreferencesStore(
    (state) => state.lastAnnouncement,
  )

  const setTheme = usePreferencesStore((state) => state.setTheme)
  const setAccentColor = usePreferencesStore((state) => state.setAccentColor)
  const setReaderFontScale = usePreferencesStore(
    (state) => state.setReaderFontScale,
  )
  const setLeftHandedChords = usePreferencesStore(
    (state) => state.setLeftHandedChords,
  )
  const setDetailChordsPanelMode = usePreferencesStore(
    (state) => state.setDetailChordsPanelMode,
  )
  const setEditorLeftPanelMode = usePreferencesStore(
    (state) => state.setEditorLeftPanelMode,
  )
  const setEditorRightPanelMode = usePreferencesStore(
    (state) => state.setEditorRightPanelMode,
  )
  const setPlaybackShowChords = usePreferencesStore(
    (state) => state.setPlaybackShowChords,
  )
  const setPlaybackShowChordDiagrams = usePreferencesStore(
    (state) => state.setPlaybackShowChordDiagrams,
  )
  const setPlaybackScrollSpeed = usePreferencesStore(
    (state) => state.setPlaybackScrollSpeed,
  )
  const setPlaybackHighlightEnabled = usePreferencesStore(
    (state) => state.setPlaybackHighlightEnabled,
  )
  const requestRetrySync = usePreferencesStore(
    (state) => state.requestRetrySync,
  )
  const announce = usePreferencesStore((state) => state.announce)

  const isDefault = isDefaultPreferences({
    theme,
    accentColor,
    readerFontScale,
    leftHandedChords,
    detailChordsPanelMode,
    editorLeftPanelMode,
    editorRightPanelMode,
    playbackShowChords,
    playbackShowChordDiagrams,
    playbackScrollSpeed,
    playbackHighlightEnabled,
  })

  const handleThemeChange = (next: ThemePreference) => {
    setTheme(next)
    announce(SETTINGS_COPY.announcements.theme(next, systemTheme))
  }

  const handleAccentChange = (next: AccentColor) => {
    setAccentColor(next)
    announce(SETTINGS_COPY.announcements.accent(next))
  }

  const handleFontScaleChange = (next: ReaderFontScale) => {
    setReaderFontScale(next)
    announce(SETTINGS_COPY.announcements.fontScale(next))
  }

  const handleLeftHandedChange = (enabled: boolean) => {
    setLeftHandedChords(enabled)
    announce(SETTINGS_COPY.announcements.leftHanded(enabled))
  }

  const handlePanelModeChange = (
    field: StudioPanelField,
    label: string,
    mode: StudioPanelMode,
  ) => {
    if (field === 'detailChordsPanelMode') {
      setDetailChordsPanelMode(mode)
    } else if (field === 'editorLeftPanelMode') {
      setEditorLeftPanelMode(mode)
    } else {
      setEditorRightPanelMode(mode)
    }
    announce(SETTINGS_COPY.announcements.panel(label, mode))
  }

  const handlePlaybackShowChordsChange = (enabled: boolean) => {
    setPlaybackShowChords(enabled)
    announce(SETTINGS_COPY.announcements.playbackShowChords(enabled))
  }

  const handlePlaybackShowChordDiagramsChange = (enabled: boolean) => {
    setPlaybackShowChordDiagrams(enabled)
    announce(SETTINGS_COPY.announcements.playbackShowChordDiagrams(enabled))
  }

  const handlePlaybackScrollSpeedCommit = (speed: number) => {
    setPlaybackScrollSpeed(speed)
    announce(SETTINGS_COPY.announcements.playbackScrollSpeed(speed))
  }

  const handlePlaybackHighlightChange = (enabled: boolean) => {
    setPlaybackHighlightEnabled(enabled)
    announce(SETTINGS_COPY.announcements.playbackHighlight(enabled))
  }

  const handleResetConfirm = () => {
    announce(SETTINGS_COPY.announcements.reset)
    void resetAndSyncPreferences().then((result) => {
      if (!useSessionStore.getState().isAuthenticated) return
      if (result === 'synced') {
        toast.success(SETTINGS_COPY.toastResetSuccess, {
          id: SETTINGS_TOAST_IDS.resetSuccess,
        })
      } else {
        toast.warning(SETTINGS_COPY.toastResetOffline, {
          id: SETTINGS_TOAST_IDS.resetOffline,
        })
      }
    })
  }

  return (
    <div
      data-slot="settings-page"
      className="mx-auto flex w-full max-w-4xl flex-col gap-10 px-4 py-8 sm:py-10"
    >
      {/* Editorial page header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            {SETTINGS_COPY.pageTitle}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            {SETTINGS_COPY.pageSubtitle}
          </p>
        </div>

        <div className="shrink-0 sm:pt-1">
          <SettingsSyncBadge
            status={syncStatus}
            disabled={signingOut}
            onRetry={requestRetrySync}
          />
        </div>
      </header>

      {/* Section 1 — Apariencia */}
      <section
        aria-labelledby="settings-appearance-heading"
        data-slot="settings-appearance-section"
        className="flex flex-col gap-6"
      >
        <div className="flex flex-col gap-1">
          <h2
            id="settings-appearance-heading"
            className="font-heading text-xl font-semibold tracking-tight text-foreground"
          >
            {SETTINGS_COPY.appearanceHeading}
          </h2>
          <p className="text-sm text-muted-foreground">
            {SETTINGS_COPY.appearanceDescription}
          </p>
        </div>

        <div className="flex flex-col gap-6 rounded-2xl border border-border/80 bg-card/75 p-5 shadow-xs sm:p-6">
          <div className="flex flex-col gap-3">
            <p
              id={themeLabelId}
              className="text-sm font-medium text-foreground"
            >
              {SETTINGS_COPY.themeLabel}
            </p>
            <ThemePreferenceCards
              value={theme}
              accentColor={accentColor}
              systemTheme={systemTheme}
              labelId={themeLabelId}
              disabled={signingOut}
              onChange={handleThemeChange}
            />
            <p className="text-xs text-muted-foreground">
              {SETTINGS_COPY.themeHelper}
            </p>
          </div>

          <Separator />

          <div className="flex flex-col gap-3">
            <p
              id={accentLabelId}
              className="text-sm font-medium text-foreground"
            >
              {SETTINGS_COPY.accentLabel}
            </p>
            <AccentColorPicker
              value={accentColor}
              resolvedTheme={resolvedTheme}
              labelId={accentLabelId}
              disabled={signingOut}
              onChange={handleAccentChange}
            />
          </div>
        </div>
      </section>

      {/* Section 2 — Lectura y estudio musical */}
      <ReadingStudioSection
        readerFontScale={readerFontScale}
        leftHandedChords={leftHandedChords}
        detailChordsPanelMode={detailChordsPanelMode}
        editorLeftPanelMode={editorLeftPanelMode}
        editorRightPanelMode={editorRightPanelMode}
        playbackShowChords={playbackShowChords}
        playbackShowChordDiagrams={playbackShowChordDiagrams}
        playbackScrollSpeed={playbackScrollSpeed}
        playbackHighlightEnabled={playbackHighlightEnabled}
        disabled={signingOut}
        onFontScaleChange={handleFontScaleChange}
        onLeftHandedChange={handleLeftHandedChange}
        onPanelModeChange={handlePanelModeChange}
        onPlaybackShowChordsChange={handlePlaybackShowChordsChange}
        onPlaybackShowChordDiagramsChange={handlePlaybackShowChordDiagramsChange}
        onPlaybackScrollSpeedCommit={handlePlaybackScrollSpeedCommit}
        onPlaybackHighlightChange={handlePlaybackHighlightChange}
      />

      {/* Section 3 — Cuenta y restablecimiento */}
      <AccountResetSection
        profile={profile}
        signingOut={signingOut}
        isDefault={isDefault}
        onLogout={requestLogout}
        onResetConfirm={handleResetConfirm}
      />

      {/* Single polite live region driven by store state (zero useEffect) */}
      <p
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-slot="settings-live-status"
        className="sr-only"
      >
        {lastAnnouncement ? (
          <span key={lastAnnouncement.id}>{lastAnnouncement.message}</span>
        ) : null}
      </p>
    </div>
  )
}
