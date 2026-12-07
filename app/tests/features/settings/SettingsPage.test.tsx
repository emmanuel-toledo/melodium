import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { beforeEach, describe, expect, it, vi } from 'vitest'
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

import { SettingsPage } from '@/features/settings/pages/SettingsPage'

describe('SettingsPage (Spec 007 FR-1..FR-13)', () => {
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

    // Open & confirm online -> resets all 7 fields, moves focus to section heading, shows success toast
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
})
