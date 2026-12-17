import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { toastInfoMock } = vi.hoisted(() => ({
  toastInfoMock: vi.fn(),
}))

vi.mock('sonner', () => ({
  toast: {
    info: toastInfoMock,
  },
}))

import { PortalSidebar, type PortalSidebarProps } from '@/app/layouts/PortalSidebar'
import { TooltipProvider } from '@/shared/components/shadcn/ui/tooltip'
import type { SessionProfile } from '@/shared/interfaces/session.interface'

const PROFILE: SessionProfile = {
  id: 'u-1',
  displayName: 'Emmanuel Toledo',
  email: 'emmanuel@example.com',
  photoURL: null,
}

function renderSidebar(
  overrides: Partial<PortalSidebarProps> = {},
  initialPath = '/',
) {
  const props: PortalSidebarProps = {
    isDesktop: true,
    isExpanded: true,
    isMobileOpen: false,
    profile: PROFILE,
    signingOut: false,
    onMobileOpenChange: vi.fn(),
    onLogout: vi.fn(),
    ...overrides,
  }

  return {
    ...render(
      <MemoryRouter initialEntries={[initialPath]}>
        <TooltipProvider delayDuration={0}>
          <PortalSidebar {...props} />
        </TooltipProvider>
      </MemoryRouter>,
    ),
    props,
  }
}

describe('PortalSidebar (Spec 004 FR-2..FR-8)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders Melodium brand lockup at top, primary links, Repertorios, Configuración pinned at bottom, and compact account footer', async () => {
    const { container } = renderSidebar({}, '/')

    const aside = screen.getByRole('complementary', { name: 'Menú lateral' })
    expect(aside).toHaveAttribute('id', 'portal-sidebar')
    expect(aside).toHaveAttribute('data-state', 'expanded')

    // Brand lockup at top
    const brandSlot = aside.querySelector('[data-slot="portal-sidebar-brand"]')
    expect(brandSlot).toBeInTheDocument()
    const brandLink = within(brandSlot as HTMLElement).getByRole('link', {
      name: 'Melodium',
    })
    expect(brandLink).toHaveAttribute('href', '/')

    // Primary navigation landmark & lists
    const nav = within(aside).getByRole('navigation', { name: 'Principal' })
    const primaryList = nav.querySelector(
      '[data-slot="portal-sidebar-primary-list"]',
    ) as HTMLElement
    const bottomList = nav.querySelector(
      '[data-slot="portal-sidebar-bottom-list"]',
    ) as HTMLElement

    const homeLink = within(primaryList).getByRole('link', { name: 'Inicio' })
    const sheetsLink = within(primaryList).getByRole('link', {
      name: 'Hojas de acordes',
    })
    const libraryLink = within(primaryList).getByRole('link', {
      name: 'Biblioteca de acordes',
    })
    const setlistsBtn = within(primaryList).getByRole('button', {
      name: 'Repertorios',
    })
    const settingsLink = within(bottomList).getByRole('link', {
      name: 'Configuración',
    })

    expect(homeLink).toHaveAttribute('href', '/')
    expect(homeLink).toHaveAttribute('aria-current', 'page')
    expect(homeLink).toHaveClass(
      'aria-[current=page]:bg-accent/90',
      'aria-[current=page]:font-semibold',
    )
    expect(sheetsLink).toHaveAttribute('href', '/chord-sheets')
    expect(sheetsLink).not.toHaveAttribute('aria-current')
    expect(libraryLink).toHaveAttribute('href', '/chord-library')
    expect(libraryLink).not.toHaveAttribute('aria-current')
    expect(setlistsBtn).toHaveAttribute('aria-description', 'Próximamente')
    expect(settingsLink).toHaveAttribute('href', '/settings')
    expect(settingsLink).not.toHaveAttribute('aria-current')
    expect(bottomList).toHaveClass('mt-auto')

    // Account footer
    const account = aside.querySelector(
      '[data-slot="portal-sidebar-account"]',
    ) as HTMLElement
    expect(within(account).getByText('Emmanuel Toledo')).toBeInTheDocument()
    expect(within(account).getByText('emmanuel@example.com')).toBeInTheDocument()
    expect(
      within(account).getByRole('button', { name: 'Cerrar sesión' }),
    ).toBeInTheDocument()

    expect(await axe(container)).toHaveNoViolations()
  })

  it('marks "Hojas de acordes" active across nested /chord-sheets routes while leaving "Inicio" inactive', () => {
    renderSidebar({}, '/chord-sheets/song-42/edit')

    expect(screen.getByRole('link', { name: 'Inicio' })).not.toHaveAttribute(
      'aria-current',
    )
    expect(
      screen.getByRole('link', { name: 'Hojas de acordes' }),
    ).toHaveAttribute('aria-current', 'page')
  })

  it('marks "Biblioteca de acordes" active on /chord-library while leaving other links inactive (Spec 009 FR-1)', () => {
    renderSidebar({}, '/chord-library')

    expect(
      screen.getByRole('link', { name: 'Biblioteca de acordes' }),
    ).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Inicio' })).not.toHaveAttribute(
      'aria-current',
    )
    expect(
      screen.getByRole('link', { name: 'Hojas de acordes' }),
    ).not.toHaveAttribute('aria-current')
  })

  it('marks "Configuración" active on /settings while leaving other links inactive (Spec 007 FR-2)', () => {
    renderSidebar({}, '/settings')

    expect(screen.getByRole('link', { name: 'Configuración' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('link', { name: 'Inicio' })).not.toHaveAttribute(
      'aria-current',
    )
    expect(
      screen.getByRole('link', { name: 'Hojas de acordes' }),
    ).not.toHaveAttribute('aria-current')
  })

  it('fires Spanish Sonner toast with stable ID for Repertorios without navigating', async () => {
    const user = userEvent.setup()
    renderSidebar({}, '/')

    await user.click(screen.getByRole('button', { name: 'Repertorios' }))
    expect(toastInfoMock).toHaveBeenCalledWith(
      'Repertorios estarán disponibles próximamente.',
      { id: 'upcoming-module-setlists' },
    )
  })

  it('renders collapsed desktop mini-rail with accessible tooltips and zero axe violations', async () => {
    const user = userEvent.setup()
    const { container, props } = renderSidebar({ isExpanded: false }, '/')

    const aside = screen.getByRole('complementary', { name: 'Menú lateral' })
    expect(aside).toHaveAttribute('data-state', 'collapsed')

    await user.hover(screen.getByRole('button', { name: 'Repertorios' }))
    expect(
      await screen.findByRole('tooltip', {
        name: 'Repertorios · Próximamente',
      }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    expect(props.onLogout).toHaveBeenCalledTimes(1)

    expect(await axe(container)).toHaveNoViolations()
  })

  it('disables links, upcoming buttons, and logout safely while signingOut is true (expanded & collapsed)', () => {
    const { rerender } = renderSidebar({ signingOut: true, isExpanded: true })

    const brandLink = screen.getByRole('link', { name: 'Melodium' })
    const homeLink = screen.getByRole('link', { name: 'Inicio' })
    const libraryLink = screen.getByRole('link', {
      name: 'Biblioteca de acordes',
    })
    expect(brandLink).toHaveAttribute('aria-disabled', 'true')
    expect(brandLink).toHaveAttribute('tabindex', '-1')
    expect(homeLink).toHaveAttribute('aria-disabled', 'true')
    expect(homeLink).toHaveAttribute('tabindex', '-1')
    expect(libraryLink).toHaveAttribute('aria-disabled', 'true')
    expect(libraryLink).toHaveAttribute('tabindex', '-1')

    const brandClick = new MouseEvent('click', { bubbles: true, cancelable: true })
    fireEvent(brandLink, brandClick)
    expect(brandClick.defaultPrevented).toBe(true)

    const navClick = new MouseEvent('click', { bubbles: true, cancelable: true })
    fireEvent(homeLink, navClick)
    expect(navClick.defaultPrevented).toBe(true)

    expect(screen.getByRole('button', { name: 'Repertorios' })).toBeDisabled()
    const settingsLink = screen.getByRole('link', { name: 'Configuración' })
    expect(settingsLink).toHaveAttribute('aria-disabled', 'true')
    expect(settingsLink).toHaveAttribute('tabindex', '-1')
    expect(
      screen.getByRole('button', { name: 'Cerrando sesión…' }),
    ).toBeDisabled()

    rerender(
      <MemoryRouter initialEntries={['/']}>
        <TooltipProvider delayDuration={0}>
          <PortalSidebar
            isDesktop
            isExpanded={false}
            isMobileOpen={false}
            profile={null}
            signingOut
            onMobileOpenChange={vi.fn()}
            onLogout={vi.fn()}
          />
        </TooltipProvider>
      </MemoryRouter>,
    )
    expect(
      screen.getByRole('button', { name: 'Cerrando sesión…' }),
    ).toBeDisabled()
  })

  it('renders mobile Sheet drawer below lg, closes on nav/brand click, handles logout, and passes jest-axe', async () => {
    const user = userEvent.setup()
    const onMobileOpenChange = vi.fn()
    const onLogout = vi.fn()

    const { container } = renderSidebar({
      isDesktop: false,
      isExpanded: false,
      isMobileOpen: true,
      profile: { id: 'u-2', displayName: null, email: '   ', photoURL: null },
      onMobileOpenChange,
      onLogout,
    })

    expect(
      screen.queryByRole('complementary', { name: 'Menú lateral' }),
    ).not.toBeInTheDocument()

    const dialog = screen.getByRole('dialog', { name: 'Menú de navegación' })
    expect(within(dialog).getByText('Músico')).toBeInTheDocument()

    await user.click(within(dialog).getByRole('link', { name: 'Inicio' }))
    expect(onMobileOpenChange).toHaveBeenCalledWith(false)

    await user.click(within(dialog).getByRole('link', { name: 'Melodium' }))
    expect(onMobileOpenChange).toHaveBeenCalledTimes(2)

    await user.click(
      within(dialog).getByRole('button', { name: 'Cerrar sesión' }),
    )
    expect(onLogout).toHaveBeenCalledTimes(1)

    expect(await axe(container)).toHaveNoViolations()
  })

  it('shows disabled loading state in mobile drawer while signingOut', () => {
    renderSidebar({
      isDesktop: false,
      isMobileOpen: true,
      signingOut: true,
    })

    const dialog = screen.getByRole('dialog', { name: 'Menú de navegación' })
    expect(
      within(dialog).getByRole('button', { name: 'Cerrando sesión…' }),
    ).toBeDisabled()
  })
})
