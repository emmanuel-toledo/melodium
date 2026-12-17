import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemeToggle } from '@/shared/components/ui/ThemeToggle'
import { DEFAULT_PREFERENCES } from '@/shared/constants/preferences'
import { usePreferencesStore } from '@/shared/stores/preferences.store'
import { useSessionStore } from '@/shared/stores/session.store'

const {
  toastSuccessMock,
  toastWarningMock,
  resetAndSyncMock,
} = vi.hoisted(() => ({
  toastSuccessMock: vi.fn(),
  toastWarningMock: vi.fn(),
  resetAndSyncMock: vi.fn(),
}))

vi.mock('sonner', () => ({
  toast: {
    success: toastSuccessMock,
    warning: toastWarningMock,
    error: vi.fn(),
  },
}))

vi.mock('@/features/settings/utils/initPreferencesSync', async () => {
  const actual = await vi.importActual<
    typeof import('@/features/settings/utils/initPreferencesSync')
  >('@/features/settings/utils/initPreferencesSync')
  return {
    ...actual,
    resetAndSyncPreferences: () => {
      usePreferencesStore.getState().resetPreferences()
      return resetAndSyncMock()
    },
  }
})

import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { SettingsLayout } from '@/features/settings/layouts/SettingsLayout'
import { SettingsPage } from '@/features/settings/pages/SettingsPage'

describe('SettingsPage & SettingsLayout', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    resetAndSyncMock.mockResolvedValue('synced')
    useSessionStore.setState({
      isAuthenticated: true,
      loading: false,
      profile: {
        id: 'user-1',
        displayName: 'Emmanuel Toledo',
        email: 'emmanuel@example.com',
        photoURL: null,
      },
      signingOut: false,
      logoutRequestId: 0,
    })
    usePreferencesStore.setState({
      ...DEFAULT_PREFERENCES,
      ownerUid: 'user-1',
      pendingFields: [],
      needsSeed: false,
      systemTheme: 'dark',
      resolvedTheme: 'dark',
      syncStatus: 'synced',
      syncError: null,
      failedPhase: null,
      localChangeId: 0,
      retrySyncRequestId: 0,
      lastAnnouncement: null,
    })
  })

  it('renders all 3 stacked sections, accurate systemTheme on Sistema even when overridden, and passes jest-axe', async () => {
    usePreferencesStore.setState({
      theme: 'light',
      systemTheme: 'dark',
      resolvedTheme: 'light',
    })

    const { container } = render(<SettingsPage />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'Configuración' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 2, name: 'Apariencia' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Lectura y estudio musical',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Cuenta y restablecimiento',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 3, name: 'Visor de reproducción' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 3, name: 'Paneles del estudio' }),
    ).toBeInTheDocument()
    const chordSheetsPanelGroup = document.querySelector(
      '[data-slot="studio-panel-group-chord-sheets"]',
    ) as HTMLElement
    expect(chordSheetsPanelGroup).toBeInTheDocument()
    expect(
      within(chordSheetsPanelGroup).getByRole('heading', {
        level: 4,
        name: 'Hojas de acordes',
      }),
    ).toBeInTheDocument()
    expect(within(chordSheetsPanelGroup).getByText('Módulo')).toBeInTheDocument()

    // Sistema card accurately reflects OS systemTheme ('Modo noche') even while pinned to 'Modo día'
    expect(
      screen.getByText('Sigue a tu dispositivo · Actualmente: Modo noche'),
    ).toBeInTheDocument()

    expect(screen.getByText('Sincronizado')).toBeInTheDocument()
    expect(screen.getByText('Emmanuel Toledo')).toBeInTheDocument()
    expect(screen.getByText('emmanuel@example.com')).toBeInTheDocument()
    expect(screen.getByText('Cuenta de Google')).toBeInTheDocument()

    expect(await axe(container)).toHaveNoViolations()
  })

  it('updates theme cards, accent swatches, font scale, left-handed switch, live preview, and tri-state studio panels independently', async () => {
    const user = userEvent.setup()
    render(<SettingsPage />)

    // Theme selection (dark -> light -> system with light OS)
    await user.click(screen.getByRole('radio', { name: /modo noche/i }))
    expect(usePreferencesStore.getState().theme).toBe('dark')
    expect(screen.getByRole('status')).toHaveTextContent(
      'Tema cambiado a Modo noche',
    )

    await user.click(screen.getByRole('radio', { name: /modo día/i }))
    expect(usePreferencesStore.getState().theme).toBe('light')
    expect(screen.getByRole('status')).toHaveTextContent(
      'Tema cambiado a Modo día',
    )

    act(() => {
      usePreferencesStore.setState({ systemTheme: 'light' })
    })
    await user.click(screen.getByRole('radio', { name: /sistema/i }))
    expect(usePreferencesStore.getState().theme).toBe('system')
    expect(screen.getByRole('status')).toHaveTextContent(
      'Tema cambiado a Sistema (actualmente Modo día)',
    )

    // Toggle left-handed OFF too so both announcement branches execute
    await user.click(
      screen.getByRole('switch', { name: 'Modo zurdo en diagramas' }),
    )
    await user.click(
      screen.getByRole('switch', { name: 'Modo zurdo en diagramas' }),
    )
    expect(screen.getByRole('status')).toHaveTextContent(
      'Modo zurdo desactivado',
    )

    // Accent color selection
    await user.click(screen.getByRole('radio', { name: 'Ámbar Vintage' }))
    expect(usePreferencesStore.getState().accentColor).toBe('amber')
    expect(screen.getByRole('status')).toHaveTextContent(
      'Color de acento cambiado a Ámbar Vintage',
    )

    // Reading font scale updates live preview
    await user.click(screen.getByRole('radio', { name: '119%' }))
    expect(usePreferencesStore.getState().readerFontScale).toBe('lg')
    expect(
      document.querySelector('[data-slot="settings-preview-snippet"]'),
    ).toHaveAttribute('data-font-scale', 'lg')

    // Left-handed switch flips live C major preview SVG
    const chordSvg = screen.getByRole('img', {
      name: 'Vista previa del acorde C en guitarra, vista para diestros',
    })
    expect(chordSvg).toHaveAttribute('data-left-handed', 'false')

    await user.click(
      screen.getByRole('switch', { name: 'Modo zurdo en diagramas' }),
    )
    expect(usePreferencesStore.getState().leftHandedChords).toBe(true)
    expect(
      screen.getByRole('img', {
        name: 'Vista previa del acorde C en guitarra, vista para zurdos',
      }),
    ).toHaveAttribute('data-left-handed', 'true')
    expect(screen.getByRole('status')).toHaveTextContent('Modo zurdo activado')

    // Independent tri-state studio panel controls (EC-23)
    const detailRow = document.querySelector(
      '[data-slot="studio-panel-row-detailChordsPanelMode"]',
    ) as HTMLElement
    await user.click(within(detailRow).getByRole('radio', { name: 'Cerrado' }))
    expect(usePreferencesStore.getState().detailChordsPanelMode).toBe('closed')
    expect(usePreferencesStore.getState().editorLeftPanelMode).toBe('auto')
    expect(usePreferencesStore.getState().editorRightPanelMode).toBe('auto')

    const editorLeftRow = document.querySelector(
      '[data-slot="studio-panel-row-editorLeftPanelMode"]',
    ) as HTMLElement
    await user.click(
      within(editorLeftRow).getByRole('radio', { name: 'Abierto' }),
    )
    expect(usePreferencesStore.getState().editorLeftPanelMode).toBe('open')
    expect(usePreferencesStore.getState().editorRightPanelMode).toBe('auto')

    const editorRightRow = document.querySelector(
      '[data-slot="studio-panel-row-editorRightPanelMode"]',
    ) as HTMLElement
    await user.click(
      within(editorRightRow).getByRole('radio', { name: 'Cerrado' }),
    )
    expect(usePreferencesStore.getState().editorRightPanelMode).toBe('closed')
  })

  it('FR-10 / EC-18: disables reset at defaults, restores focus on cancel, moves focus to section heading on confirm, and shows single offline toast when offline', async () => {
    const user = userEvent.setup()
    render(<SettingsPage />)

    const resetButton = screen.getByRole('button', {
      name: 'Restablecer preferencias',
    })
    expect(resetButton).toBeDisabled()
    expect(
      screen.getByText('Ya estás usando los valores predeterminados'),
    ).toBeInTheDocument()

    // Modify one preference -> reset enables
    await user.click(screen.getByRole('radio', { name: 'Coral Escenario' }))
    expect(resetButton).toBeEnabled()

    // Open & cancel -> preserves state and restores focus to trigger
    await user.click(resetButton)
    const dialog = await screen.findByRole('alertdialog', {
      name: '¿Restablecer tus preferencias?',
    })
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    expect(usePreferencesStore.getState().accentColor).toBe('coral')
    await waitFor(() => expect(resetButton).toHaveFocus())

    // Open & confirm online -> resets all 11 fields, moves focus to section heading, shows success toast
    await user.click(resetButton)
    const dialogConfirm = await screen.findByRole('alertdialog', {
      name: '¿Restablecer tus preferencias?',
    })
    await user.click(
      within(dialogConfirm).getByRole('button', { name: 'Sí, restablecer' }),
    )

    expect(usePreferencesStore.getState().accentColor).toBe('violet')
    expect(resetButton).toBeDisabled()
    await waitFor(() =>
      expect(
        screen.getByRole('heading', {
          level: 2,
          name: 'Cuenta y restablecimiento',
        }),
      ).toHaveFocus(),
    )
    await waitFor(() =>
      expect(toastSuccessMock).toHaveBeenCalledWith(
        'Preferencias restablecidas.',
        { id: 'settings-reset-success' },
      ),
    )

    // Offline reset -> single unified warning toast (EC-10)
    resetAndSyncMock.mockResolvedValueOnce('offline')
    await user.click(screen.getByRole('radio', { name: 'Esmeralda Acústica' }))
    await user.click(resetButton)
    const dialogOffline = await screen.findByRole('alertdialog')
    await user.click(
      within(dialogOffline).getByRole('button', { name: 'Sí, restablecer' }),
    )
    await waitFor(() =>
      expect(toastWarningMock).toHaveBeenCalledWith(
        'Preferencias restablecidas en este dispositivo. Se sincronizarán al recuperar conexión.',
        { id: 'settings-reset-offline' },
      ),
    )
  })

  it('renders all sync badge states (loading, saving, error + retry) and disables controls while signingOut', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<SettingsPage />)

    act(() => {
      usePreferencesStore.setState({ syncStatus: 'loading' })
    })
    rerender(<SettingsPage />)
    expect(screen.getByText('Cargando preferencias…')).toBeInTheDocument()

    act(() => {
      usePreferencesStore.setState({ syncStatus: 'saving' })
    })
    rerender(<SettingsPage />)
    expect(screen.getByText('Guardando…')).toBeInTheDocument()

    act(() => {
      usePreferencesStore.setState({ syncStatus: 'error' })
    })
    rerender(<SettingsPage />)
    expect(screen.getByText('Sin sincronizar')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(usePreferencesStore.getState().retrySyncRequestId).toBe(1)

    // Logout button triggers requestLogout
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    expect(useSessionStore.getState().logoutRequestId).toBe(1)

    // signingOut disables controls cleanly and recovers when false
    act(() => {
      useSessionStore.setState({ signingOut: true })
    })
    rerender(<SettingsPage />)
    expect(
      screen.getByRole('button', { name: 'Cerrando sesión…' }),
    ).toBeDisabled()
    expect(
      screen.getByRole('switch', { name: 'Modo zurdo en diagramas' }),
    ).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeDisabled()

    act(() => {
      useSessionStore.setState({ signingOut: false, profile: null })
    })
    rerender(<SettingsPage />)
    expect(
      screen.getByRole('switch', { name: 'Modo zurdo en diagramas' }),
    ).toBeEnabled()
    expect(screen.getByText('Músico')).toBeInTheDocument()

    // idle badge renders nothing
    act(() => {
      usePreferencesStore.setState({ syncStatus: 'idle' })
    })
    rerender(<SettingsPage />)
    expect(
      document.querySelector('[data-slot="settings-sync-badge"]'),
    ).not.toBeInTheDocument()
  })

  it('manages Playback Viewer defaults (including diagrams switch & no transposition setting), updates dedicated PlaybackSettingsPreview without altering SettingsMusicalPreview, and resets all 11 preferences', async () => {
    const user = userEvent.setup()
    render(<SettingsPage />)

    // Verify transposition is intentionally NOT a persisted setting in /settings
    expect(screen.queryByText(/transposición predeterminada/i)).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /subir un semitono/i }),
    ).not.toBeInTheDocument()

    // Verify default speed 3 renders pace "Moderado" & ARIA attributes on slider thumb
    const speedSlider = screen.getByRole('slider', {
      name: 'Velocidad predeterminada de desplazamiento',
    })
    expect(speedSlider).toHaveAttribute('aria-valuenow', '3')
    expect(speedSlider).toHaveAttribute(
      'aria-valuetext',
      'Velocidad 3 de 10 (Moderado)',
    )
    expect(
      document.querySelector('[data-slot="settings-playback-speed-value"]'),
    ).toHaveTextContent('3')
    expect(
      document.querySelector('[data-slot="settings-playback-speed-pace"]'),
    ).toHaveTextContent('Moderado')

    // Dedicated PlaybackSettingsPreview starts with chords visible, diagrams hidden & highlight active
    const playbackPreview = document.querySelector(
      '[data-slot="settings-playback-preview"]',
    ) as HTMLElement
    expect(playbackPreview).toBeInTheDocument()
    expect(playbackPreview).toHaveAttribute('data-show-chords', 'true')
    expect(playbackPreview).toHaveAttribute('data-show-diagrams', 'false')
    expect(playbackPreview).toHaveAttribute('data-highlight-enabled', 'true')
    expect(
      playbackPreview.querySelector(
        '[data-slot="settings-playback-preview-diagrams"]',
      ),
    ).toBeNull()
    expect(
      playbackPreview.querySelectorAll(
        '[data-slot="settings-playback-preview-chords"]',
      ).length,
    ).toBe(2)

    // Toggle "Mostrar diagramas de acordes al iniciar" ON -> updates store, announcement & mini diagrams in preview
    const showDiagramsSwitch = screen.getByRole('switch', {
      name: 'Mostrar diagramas de acordes al iniciar',
    })
    expect(showDiagramsSwitch).toHaveAttribute('aria-checked', 'false')
    await user.click(showDiagramsSwitch)
    expect(usePreferencesStore.getState().playbackShowChordDiagrams).toBe(true)
    expect(screen.getByRole('status')).toHaveTextContent(
      'Mostrar diagramas de acordes al iniciar activado',
    )
    expect(playbackPreview).toHaveAttribute('data-show-diagrams', 'true')
    expect(
      playbackPreview.querySelector(
        '[data-slot="settings-playback-preview-diagrams"]',
      ),
    ).toBeInTheDocument()
    expect(
      playbackPreview.querySelector(
        '[data-slot="settings-playback-preview-diagrams-badge"]',
      ),
    ).toHaveTextContent('Con diagramas')

    // Flipping left-handed also updates playback preview orientation attribute
    await user.click(
      screen.getByRole('switch', { name: 'Modo zurdo en diagramas' }),
    )
    expect(playbackPreview).toHaveAttribute('data-left-handed', 'true')
    await user.click(
      screen.getByRole('switch', { name: 'Modo zurdo en diagramas' }),
    )
    expect(playbackPreview).toHaveAttribute('data-left-handed', 'false')

    // Toggle diagrams OFF -> announces deactivated and hides mini diagrams
    await user.click(showDiagramsSwitch)
    expect(usePreferencesStore.getState().playbackShowChordDiagrams).toBe(false)
    expect(screen.getByRole('status')).toHaveTextContent(
      'Mostrar diagramas de acordes al iniciar desactivado',
    )
    expect(
      playbackPreview.querySelector(
        '[data-slot="settings-playback-preview-diagrams"]',
      ),
    ).toBeNull()
    await user.click(showDiagramsSwitch)
    expect(usePreferencesStore.getState().playbackShowChordDiagrams).toBe(true)

    // Toggle "Mostrar acordes al iniciar" OFF -> updates store, announcement & dedicated preview ONLY
    const showChordsSwitch = screen.getByRole('switch', {
      name: 'Mostrar acordes al iniciar',
    })
    await user.click(showChordsSwitch)
    expect(usePreferencesStore.getState().playbackShowChords).toBe(false)
    expect(screen.getByRole('status')).toHaveTextContent(
      'Mostrar acordes al iniciar desactivado',
    )
    expect(playbackPreview).toHaveAttribute('data-show-chords', 'false')
    expect(
      playbackPreview.querySelectorAll(
        '[data-slot="settings-playback-preview-chords"]',
      ).length,
    ).toBe(0)
    // SettingsMusicalPreview stays strictly scoped to Reading/Studio (still renders C/G chords)
    const musicalPreview = document.querySelector(
      '[data-slot="settings-musical-preview"]',
    ) as HTMLElement
    expect(within(musicalPreview).getByText('G')).toBeInTheDocument()

    // Toggle "Resaltar línea actual" OFF -> removes active/dimmed highlight markers
    const highlightSwitch = screen.getByRole('switch', {
      name: 'Resaltar línea actual',
    })
    await user.click(highlightSwitch)
    expect(usePreferencesStore.getState().playbackHighlightEnabled).toBe(false)
    expect(screen.getByRole('status')).toHaveTextContent(
      'Resaltado de línea actual desactivado',
    )
    expect(playbackPreview).toHaveAttribute('data-highlight-enabled', 'false')
    expect(
      playbackPreview.querySelector('[data-playback-active="true"]'),
    ).toBeNull()
    expect(
      playbackPreview.querySelector('[data-playback-dimmed="true"]'),
    ).toBeNull()

    // Keyboard adjustment on Slider updates speed via onValueCommit + announcement + pace descriptors
    speedSlider.focus()
    await user.keyboard('{End}')
    expect(usePreferencesStore.getState().playbackScrollSpeed).toBe(10)
    expect(
      document.querySelector('[data-slot="settings-playback-speed-pace"]'),
    ).toHaveTextContent('Rápido')
    expect(screen.getByRole('status')).toHaveTextContent(
      'Velocidad predeterminada ajustada a 10 de 10',
    )

    await user.keyboard('{Home}')
    expect(usePreferencesStore.getState().playbackScrollSpeed).toBe(1)
    expect(
      document.querySelector('[data-slot="settings-playback-speed-pace"]'),
    ).toHaveTextContent('Lento')

    // Pointer cancel clears any draft cleanly without throwing
    fireEvent.pointerCancel(speedSlider)

    // Reset button is enabled because playback prefs differ from defaults; confirming restores all 11
    const resetButton = screen.getByRole('button', {
      name: 'Restablecer preferencias',
    })
    expect(resetButton).toBeEnabled()
    await user.click(resetButton)
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent(
      /acordes visibles, diagramas ocultos, velocidad 3, resaltado activo/i,
    )
    await user.click(
      within(dialog).getByRole('button', { name: 'Sí, restablecer' }),
    )

    expect(usePreferencesStore.getState().playbackShowChords).toBe(true)
    expect(usePreferencesStore.getState().playbackShowChordDiagrams).toBe(false)
    expect(usePreferencesStore.getState().playbackScrollSpeed).toBe(3)
    expect(usePreferencesStore.getState().playbackHighlightEnabled).toBe(true)
    expect(resetButton).toBeDisabled()

    // Toggle switches back ON/OFF while testing signingOut disabled state
    act(() => {
      useSessionStore.setState({ signingOut: true })
    })
    expect(showChordsSwitch).toBeDisabled()
    expect(showDiagramsSwitch).toBeDisabled()
    expect(highlightSwitch).toBeDisabled()
    expect(speedSlider).toHaveAttribute('data-disabled')

    act(() => {
      useSessionStore.setState({ signingOut: false })
    })

    expect(
      await axe(document.body, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })

  it('syncs bidirectionally with ThemeToggle, exercises all 5 accents, blocks Escape inside open ResetPreferencesDialog while signingOut, and falls back focus to section heading if trigger disables remotely', async () => {
    const user = userEvent.setup()
    render(
      <div>
        <ThemeToggle />
        <SettingsPage />
      </div>,
    )

    // ThemeToggle updates ThemePreferenceCards radio selection bidirectionally
    await user.click(screen.getByRole('button', { name: /cambiar tema/i }))
    expect(
      screen.getByRole('radio', { name: /modo día/i }),
    ).toHaveAttribute('aria-checked', 'true')

    // All 5 OKLCH accents are selectable
    for (const label of [
      'Índigo Eléctrico',
      'Esmeralda Acústica',
      'Ámbar Vintage',
      'Coral Escenario',
      'Violeta Estudio',
    ]) {
      await user.click(screen.getByRole('radio', { name: label }))
      expect(screen.getByRole('radio', { name: label })).toHaveAttribute(
        'aria-checked',
        'true',
      )
    }

    // Open ResetPreferencesDialog (theme is 'light', so reset trigger is enabled)
    const resetTrigger = screen.getByRole('button', {
      name: 'Restablecer preferencias',
    })
    await user.click(resetTrigger)
    const dialog = await screen.findByRole('alertdialog')
    expect(
      await axe(document.body, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()

    // While signingOut is true, dialog buttons disable and Escape does NOT close dialog
    act(() => {
      useSessionStore.setState({ signingOut: true })
    })
    expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toBeDisabled()
    expect(
      within(dialog).getByRole('button', { name: 'Sí, restablecer' }),
    ).toBeDisabled()
    await user.keyboard('{Escape}')
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()

    // Signing out ends, then another device resets preferences remotely while dialog stays open
    act(() => {
      useSessionStore.setState({ signingOut: false })
      usePreferencesStore.setState({ ...DEFAULT_PREFERENCES })
    })
    expect(resetTrigger).toBeDisabled()

    // Canceling when trigger is now disabled focuses the section heading safely (WCAG 2.4.3)
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    })
    expect(
      screen.getByRole('heading', { name: 'Cuenta y restablecimiento' }),
    ).toHaveFocus()
  })

  it('suppresses post-reset toast if user signs out mid-reset, clears draftSpeed on remote update, and marks SettingsLayout fallback Spinner aria-hidden', async () => {
    const user = userEvent.setup()
    let resolveReset!: (value: 'synced' | 'offline') => void
    resetAndSyncMock.mockImplementationOnce(
      () =>
        new Promise<'synced' | 'offline'>((resolve) => {
          resolveReset = resolve
        }),
    )

    usePreferencesStore.setState({ accentColor: 'emerald' })
    const { unmount } = render(<SettingsPage />)

    // Trigger reset, then sign out before resetAndSyncPreferences settles
    await user.click(
      screen.getByRole('button', { name: 'Restablecer preferencias' }),
    )
    const dialog = await screen.findByRole('alertdialog')
    await user.click(
      within(dialog).getByRole('button', { name: 'Sí, restablecer' }),
    )

    act(() => {
      useSessionStore.setState({ isAuthenticated: false, profile: null })
    })
    resolveReset('synced')
    await Promise.resolve()
    await Promise.resolve()

    expect(toastSuccessMock).not.toHaveBeenCalled()
    expect(toastWarningMock).not.toHaveBeenCalled()

    // Re-authenticate and verify active draftSpeed clears when remote playbackScrollSpeed changes
    act(() => {
      useSessionStore.setState({
        isAuthenticated: true,
        profile: {
          id: 'user-1',
          displayName: 'Emmanuel Toledo',
          email: 'emmanuel@example.com',
          photoURL: null,
        },
      })
      usePreferencesStore.setState({ playbackScrollSpeed: 3 })
    })

    const speedSlider = screen.getByRole('slider', {
      name: 'Velocidad predeterminada de desplazamiento',
    })
    // Simulate remote update while slider is mounted -> displayed badge reflects remote 7.5
    act(() => {
      usePreferencesStore.setState({ playbackScrollSpeed: 7.5 })
    })
    expect(speedSlider).toHaveAttribute('aria-valuenow', '7.5')
    expect(
      document.querySelector('[data-slot="settings-playback-speed-value"]'),
    ).toHaveTextContent('7.5')
    unmount()

    // SettingsLayout Suspense fallback marks Spinner aria-hidden="true" so SR only speaks "Cargando configuración…"
    const neverResolving = new Promise<never>(() => {})
    const SuspendingChild = () => {
      throw neverResolving
    }
    const router = createMemoryRouter(
      [
        {
          path: '/settings',
          element: <SettingsLayout />,
          children: [{ index: true, element: <SuspendingChild /> }],
        },
      ],
      { initialEntries: ['/settings'] },
    )
    render(<RouterProvider router={router} />)

    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Cargando configuración…')
    const spinnerSvg = status.querySelector('svg')
    expect(spinnerSvg).toHaveAttribute('aria-hidden', 'true')
  })
})
