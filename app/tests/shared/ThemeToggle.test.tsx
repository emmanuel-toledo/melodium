import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { beforeEach, describe, expect, it } from 'vitest'
import { ThemeToggle } from '@/shared/components/ui/ThemeToggle'
import {
  DEFAULT_PREFERENCES,
  usePreferencesStore,
} from '@/shared/stores/preferences.store'
import { useSessionStore } from '@/shared/stores/session.store'

describe('ThemeToggle (Spec 001 FR-8 / Spec 007 FR-3)', () => {
  beforeEach(() => {
    useSessionStore.setState({
      isAuthenticated: false,
      loading: false,
      profile: null,
      signingOut: false,
      logoutRequestId: 0,
    })
    usePreferencesStore.setState({
      ...DEFAULT_PREFERENCES,
      ownerUid: null,
      explicitUnauthTheme: false,
      systemTheme: 'light',
      resolvedTheme: 'light',
      lastAnnouncement: null,
    })
  })

  it('displays the current theme with unified Spanish labels in its accessible name', () => {
    render(<ThemeToggle />)

    expect(
      screen.getByRole('button', {
        name: /actual: sistema\. siguiente: modo día/i,
      }),
    ).toBeInTheDocument()
  })

  it('cycles sistema → modo día → modo noche → sistema and emits polite announcements', async () => {
    const user = userEvent.setup()
    render(<ThemeToggle />)
    const button = screen.getByRole('button')

    await user.click(button)
    expect(usePreferencesStore.getState().theme).toBe('light')
    expect(usePreferencesStore.getState().lastAnnouncement?.message).toBe(
      'Tema cambiado a Modo día',
    )
    expect(button).toHaveAccessibleName(/actual: modo día\. siguiente: modo noche/i)

    await user.click(button)
    expect(usePreferencesStore.getState().theme).toBe('dark')
    expect(usePreferencesStore.getState().lastAnnouncement?.message).toBe(
      'Tema cambiado a Modo noche',
    )
    expect(button).toHaveAccessibleName(/actual: modo noche\. siguiente: sistema/i)

    usePreferencesStore.setState({ systemTheme: 'dark' })
    await user.click(button)
    expect(usePreferencesStore.getState().theme).toBe('system')
    expect(usePreferencesStore.getState().lastAnnouncement?.message).toBe(
      'Tema cambiado a Sistema (actualmente Modo noche)',
    )
  })

  it('is keyboard operable with Enter, sets explicitUnauthTheme when signed out, and passes jest-axe', async () => {
    const user = userEvent.setup()
    render(<ThemeToggle />)

    screen.getByRole('button').focus()
    await user.keyboard('{Enter}')

    expect(usePreferencesStore.getState().theme).toBe('light')
    expect(usePreferencesStore.getState().explicitUnauthTheme).toBe(true)
    expect(
      await axe(document.body, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
