import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RootLayout } from '@/app/layouts/RootLayout'
import { TooltipProvider } from '@/shared/components/shadcn/ui/tooltip'
import { usePreferencesStore } from '@/shared/stores/preferences.store'
import { useSessionStore } from '@/shared/stores/session.store'
import { useSidebarStore } from '@/shared/stores/sidebar.store'

function mockDesktopViewport(isDesktop: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches: query === '(min-width: 1024px)' ? isDesktop : false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }) as unknown as MediaQueryList,
  )
}

function renderLayout(initialPath = '/') {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: <RootLayout />,
        children: [
          { index: true, element: <h1>Home</h1> },
          {
            path: 'login',
            element: <h1>Login</h1>,
            handle: { hideSidebar: true },
          },
          { path: 'chord-sheets', element: <h1>Chord sheets</h1> },
          { path: 'chord-library', element: <h1>Chord library</h1> },
          { path: 'settings', element: <h1>Settings</h1> },
          { path: 'settings/*', element: <h1>Settings subroute</h1> },
          {
            path: 'studio',
            element: <h1>Studio</h1>,
            handle: { layoutMode: 'studio' },
          },
          {
            path: 'studio-b',
            element: <h1>Studio B</h1>,
            handle: { layoutMode: 'studio' },
          },
          {
            path: 'no-header',
            element: <h1>No header</h1>,
            handle: { hideHeader: true },
          },
          {
            path: 'play',
            element: <h1>Playback viewer</h1>,
            handle: {
              layoutMode: 'playback',
              hideSidebar: true,
              hideHeader: true,
            },
          },
        ],
      },
    ],
    { initialEntries: [initialPath] },
  )
  const utils = render(
    <TooltipProvider delayDuration={0}>
      <RouterProvider router={router} />
    </TooltipProvider>,
  )
  return { ...utils, router }
}

describe('RootLayout (portal shell)', () => {
  beforeEach(() => {
    vi.mocked(window.scrollTo).mockClear()
    useSidebarStore.setState({ desktopExpanded: true })
    usePreferencesStore.setState({ lastAnnouncement: null })
    useSessionStore.setState({
      isAuthenticated: false,
      loading: false,
      profile: null,
      signingOut: false,
      logoutRequestId: 0,
    })
  })

  it('defines top-level landmarks in public shell (no sidebar) and passes jest-axe', async () => {
    mockDesktopViewport(true)
    renderLayout('/login')

    expect(
      screen.getByRole('link', { name: 'Saltar al contenido principal' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(
      within(screen.getByRole('banner')).getByRole('link', { name: 'Melodium' }),
    ).toHaveAttribute('href', '/login')
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /cambiar tema/i }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('complementary', { name: 'Menú lateral' }),
    ).not.toBeInTheDocument()
    expect(document.querySelector('[data-shell="public"]')).toBeInTheDocument()

    expect(await axe(document.body)).toHaveNoViolations()
  })

  it('omits sidebar on routes declaring handle.hideSidebar even when authenticated', () => {
    mockDesktopViewport(true)
    useSessionStore.setState({
      isAuthenticated: true,
      profile: {
        id: 'u1',
        displayName: 'Emmanuel Toledo',
        email: 'emmanuel@example.com',
        photoURL: null,
      },
    })

    renderLayout('/login')

    expect(
      screen.queryByRole('complementary', { name: 'Menú lateral' }),
    ).not.toBeInTheDocument()
    expect(document.querySelector('[data-shell="public"]')).toBeInTheDocument()
  })

  it('focuses <main> and scrolls to top on forward and back (POP) navigation without useEffect', async () => {
    const scrollToSpy = vi.mocked(window.scrollTo)
    const { router } = renderLayout('/')

    expect(scrollToSpy).toHaveBeenCalledWith({
      top: 0,
      left: 0,
      behavior: 'instant',
    })
    scrollToSpy.mockClear()

    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      value: 640,
    })

    await act(async () => {
      await router.navigate('/chord-sheets')
    })

    expect(document.activeElement).toBe(screen.getByRole('main'))
    expect(
      screen.getByRole('heading', { name: 'Chord sheets' }),
    ).toBeInTheDocument()
    expect(scrollToSpy).toHaveBeenCalledWith({
      top: 0,
      left: 0,
      behavior: 'instant',
    })

    scrollToSpy.mockClear()
    await act(async () => {
      await router.navigate(-1)
    })

    expect(document.activeElement).toBe(screen.getByRole('main'))
    expect(screen.getByRole('heading', { name: 'Home' })).toBeInTheDocument()
    expect(scrollToSpy).not.toHaveBeenCalledWith(0, 640)
    expect(scrollToSpy).toHaveBeenCalledWith({
      top: 0,
      left: 0,
      behavior: 'instant',
    })

    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      value: 0,
    })
  })

  it('preserves scroll position when closing a same-pathname modal via POP', async () => {
    const scrollToSpy = vi.mocked(window.scrollTo)
    const { router } = renderLayout('/chord-library')
    scrollToSpy.mockClear()

    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      value: 720,
    })

    await act(async () => {
      await router.navigate('/chord-library?chord=Am', {
        preventScrollReset: true,
      })
    })
    scrollToSpy.mockClear()

    await act(async () => {
      await router.navigate(-1)
    })

    expect(scrollToSpy).toHaveBeenCalledWith(0, 720)

    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      value: 0,
    })
  })

  it('renders desktop portal shell with expandable sidebar, compact header, and footer; auto-collapses in studio mode without mutating saved preference and passes jest-axe', async () => {
    const user = userEvent.setup()
    mockDesktopViewport(true)
    useSessionStore.setState({
      isAuthenticated: true,
      profile: {
        id: 'u1',
        displayName: 'Emmanuel Toledo',
        email: 'emmanuel@example.com',
        photoURL: null,
      },
    })

    const { router } = renderLayout('/')

    expect(document.querySelector('[data-shell="portal"]')).toBeInTheDocument()
    const sidebar = await screen.findByRole('complementary', {
      name: 'Menú lateral',
    })
    expect(sidebar).toHaveAttribute('data-state', 'expanded')
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()

    // Compact desktop top bar has toggle + ThemeToggle and no duplicated Melodium logo
    const banner = screen.getByRole('banner')
    expect(within(banner).queryByRole('link', { name: 'Melodium' })).toBeNull()
    const toggle = within(banner).getByRole('button', {
      name: 'Ocultar menú lateral',
    })
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(toggle).toHaveAttribute('aria-controls', 'portal-sidebar')

    // Toggle collapses and persists to store
    await user.click(toggle)
    expect(sidebar).toHaveAttribute('data-state', 'collapsed')
    expect(useSidebarStore.getState().desktopExpanded).toBe(false)
    expect(
      within(banner).getByRole('button', { name: 'Mostrar menú lateral' }),
    ).toHaveAttribute('aria-expanded', 'false')

    // Re-expand so persisted state is true before entering studio mode
    await user.click(
      within(banner).getByRole('button', { name: 'Mostrar menú lateral' }),
    )
    expect(useSidebarStore.getState().desktopExpanded).toBe(true)

    // Studio mode auto-collapses without mutating persisted preference and omits footer
    await act(async () => {
      await router.navigate('/studio')
    })

    expect(
      document.querySelector('[data-layout-mode="studio"]'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()
    expect(
      screen.getByRole('complementary', { name: 'Menú lateral' }),
    ).toHaveAttribute('data-state', 'collapsed')
    expect(useSidebarStore.getState().desktopExpanded).toBe(true)
    expect(await axe(document.body)).toHaveNoViolations()

    // Manual toggle inside studio expands only for that studio visit (persists across query-param edits)
    await user.click(
      screen.getByRole('button', { name: 'Mostrar menú lateral' }),
    )
    expect(
      screen.getByRole('complementary', { name: 'Menú lateral' }),
    ).toHaveAttribute('data-state', 'expanded')

    await act(async () => {
      await router.navigate('/studio?tab=read')
    })
    expect(
      screen.getByRole('complementary', { name: 'Menú lateral' }),
    ).toHaveAttribute('data-state', 'expanded')

    // Navigating from one studio route directly to another studio route re-collapses cleanly
    await act(async () => {
      await router.navigate('/studio-b')
    })
    expect(
      screen.getByRole('complementary', { name: 'Menú lateral' }),
    ).toHaveAttribute('data-state', 'collapsed')

    // Expand inside /studio-b, leave to /, then re-enter /studio-b: fresh visit must auto-collapse again
    await user.click(
      screen.getByRole('button', { name: 'Mostrar menú lateral' }),
    )
    expect(
      screen.getByRole('complementary', { name: 'Menú lateral' }),
    ).toHaveAttribute('data-state', 'expanded')

    await act(async () => {
      await router.navigate('/')
    })
    expect(
      screen.getByRole('complementary', { name: 'Menú lateral' }),
    ).toHaveAttribute('data-state', 'expanded')
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()

    await act(async () => {
      await router.navigate('/studio-b')
    })
    expect(
      screen.getByRole('complementary', { name: 'Menú lateral' }),
    ).toHaveAttribute('data-state', 'collapsed')

    await act(async () => {
      await router.navigate('/')
    })
    expect(await axe(document.body)).toHaveNoViolations()
  })

  it('opens and closes mobile drawer below lg and auto-closes on navigation without useEffect', async () => {
    const user = userEvent.setup()
    mockDesktopViewport(false)
    useSessionStore.setState({
      isAuthenticated: true,
      profile: {
        id: 'u1',
        displayName: 'Emmanuel Toledo',
        email: 'emmanuel@example.com',
        photoURL: null,
      },
    })

    renderLayout('/')

    expect(
      screen.queryByRole('complementary', { name: 'Menú lateral' }),
    ).not.toBeInTheDocument()

    const banner = screen.getByRole('banner')
    expect(
      within(banner).getByRole('link', { name: 'Melodium' }),
    ).toBeInTheDocument()
    const trigger = within(banner).getByRole('button', {
      name: 'Abrir menú de navegación',
    })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')

    await user.click(trigger)
    const drawer = await screen.findByRole('dialog', {
      name: 'Menú de navegación',
    })
    expect(drawer).toBeInTheDocument()

    await user.click(
      within(drawer).getByRole('link', { name: 'Hojas de acordes' }),
    )

    expect(
      screen.queryByRole('dialog', { name: 'Menú de navegación' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Chord sheets' }),
    ).toBeInTheDocument()
  })

  it('renders fullscreen playback shell in layoutMode="playback" without sidebar, global header, or footer while preserving skip link and <main>', async () => {
    mockDesktopViewport(true)
    useSessionStore.setState({
      isAuthenticated: true,
      profile: {
        id: 'u1',
        displayName: 'Emmanuel Toledo',
        email: 'emmanuel@example.com',
        photoURL: null,
      },
    })

    renderLayout('/play')

    expect(
      document.querySelector('[data-layout-mode="playback"][data-shell="fullscreen"]'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Saltar al contenido principal' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Playback viewer' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('complementary', { name: 'Menú lateral' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('banner')).not.toBeInTheDocument()
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()

    expect(await axe(document.body)).toHaveNoViolations()
  })

  it('honors hideHeader independently of hideSidebar, scopes GlobalStatusAnnouncer suppression to exact /settings, clears stale announcements on navigation, and syncs data-accent across /login ↔ /', async () => {
    mockDesktopViewport(true)
    usePreferencesStore.setState({ accentColor: 'emerald' })
    useSessionStore.setState({
      isAuthenticated: true,
      profile: {
        id: 'u1',
        displayName: 'Emmanuel Toledo',
        email: 'emmanuel@example.com',
        photoURL: null,
      },
    })

    const { router } = renderLayout('/no-header')

    expect(
      screen.getByRole('complementary', { name: 'Menú lateral' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('banner')).not.toBeInTheDocument()
    expect(document.documentElement.dataset.accent).toBe('emerald')

    act(() => {
      usePreferencesStore.setState({
        lastAnnouncement: { id: 1, message: 'Tema cambiado a Modo noche' },
      })
    })
    expect(
      document.querySelector('[data-slot="global-status-announcer"]'),
    ).toHaveTextContent('Tema cambiado a Modo noche')

    // Pathname transition clears stale global announcement so it is never re-spoken on unrelated routes
    await act(async () => {
      await router.navigate('/chord-sheets')
    })
    expect(usePreferencesStore.getState().lastAnnouncement).toBeNull()
    expect(
      document.querySelector('[data-slot="global-status-announcer"]'),
    ).toHaveTextContent('')

    // Exact /settings suppresses GlobalStatusAnnouncer; unknown subpaths like /settings/unknown keep it
    await act(async () => {
      await router.navigate('/settings')
    })
    expect(
      document.querySelector('[data-slot="global-status-announcer"]'),
    ).toBeNull()

    await act(async () => {
      await router.navigate('/settings/unknown')
    })
    expect(
      document.querySelector('[data-slot="global-status-announcer"]'),
    ).toBeInTheDocument()

    // SPA navigation to /login forces violet identity, and returning to / restores user accent
    await act(async () => {
      await router.navigate('/login')
    })
    expect(document.documentElement.dataset.accent).toBe('violet')

    await act(async () => {
      await router.navigate('/')
    })
    expect(document.documentElement.dataset.accent).toBe('emerald')
  })

  it('clears mobile drawer state when resizing from mobile to desktop and back without reopening', async () => {
    const user = userEvent.setup()
    let isDesktop = false
    const listeners = new Set<() => void>()
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          get matches() {
            return query === '(min-width: 1024px)' ? isDesktop : false
          },
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: (_event: string, listener: () => void) => {
            listeners.add(listener)
          },
          removeEventListener: (_event: string, listener: () => void) => {
            listeners.delete(listener)
          },
          dispatchEvent: vi.fn(),
        }) as unknown as MediaQueryList,
    )

    useSessionStore.setState({
      isAuthenticated: true,
      profile: {
        id: 'u1',
        displayName: 'Emmanuel Toledo',
        email: 'emmanuel@example.com',
        photoURL: null,
      },
    })

    renderLayout('/')

    await user.click(
      screen.getByRole('button', { name: 'Abrir menú de navegación' }),
    )
    expect(
      await screen.findByRole('dialog', { name: 'Menú de navegación' }),
    ).toBeInTheDocument()

    // Rotate to desktop (>= lg): clears mobile drawer state
    act(() => {
      isDesktop = true
      listeners.forEach((fn) => fn())
    })
    expect(
      screen.queryByRole('dialog', { name: 'Menú de navegación' }),
    ).not.toBeInTheDocument()

    // Rotate back to mobile (< lg): drawer must stay closed
    act(() => {
      isDesktop = false
      listeners.forEach((fn) => fn())
    })
    expect(
      screen.queryByRole('dialog', { name: 'Menú de navegación' }),
    ).not.toBeInTheDocument()
  })
})
