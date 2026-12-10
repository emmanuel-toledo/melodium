import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RootLayout } from '@/app/layouts/RootLayout'
import { TooltipProvider } from '@/shared/components/shadcn/ui/tooltip'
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
          { index: true, element: <h1>Inicio</h1> },
          {
            path: 'login',
            element: <h1>Iniciar sesión</h1>,
            handle: { hideSidebar: true },
          },
          { path: 'chord-sheets', element: <h1>Hojas de acordes</h1> },
          { path: 'chord-library', element: <h1>Biblioteca de acordes</h1> },
          {
            path: 'estudio',
            element: <h1>Estudio</h1>,
            handle: { layoutMode: 'studio' },
          },
          {
            path: 'reproducir',
            element: <h1>Visor de reproducción</h1>,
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

describe('RootLayout (Spec 004 FR-1..FR-6)', () => {
  beforeEach(() => {
    vi.mocked(window.scrollTo).mockClear()
    useSidebarStore.setState({ desktopExpanded: true })
    useSessionStore.setState({
      isAuthenticated: false,
      loading: false,
      profile: null,
      signingOut: false,
      logoutRequestId: 0,
    })
  })

  it('define los landmarks de nivel superior en modo público (sin sidebar) y cumple jest-axe', async () => {
    mockDesktopViewport(true)
    const { container } = renderLayout('/login')

    expect(
      screen.getByRole('link', { name: 'Saltar al contenido principal' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /cambiar tema/i }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('complementary', { name: 'Menú lateral' }),
    ).not.toBeInTheDocument()
    expect(document.querySelector('[data-shell="public"]')).toBeInTheDocument()

    expect(await axe(container)).toHaveNoViolations()
  })

  it('ignora el menú lateral en rutas con handle.hideSidebar incluso si la sesión está activa', () => {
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

  it('enfoca <main> y mueve el scroll al top al navegar hacia adelante y atrás (POP, sin useEffect)', async () => {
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
      screen.getByRole('heading', { name: 'Hojas de acordes' }),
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
    expect(screen.getByRole('heading', { name: 'Inicio' })).toBeInTheDocument()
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

  it('preserva el desplazamiento al cerrar un modal con el mismo pathname mediante POP (Spec 009 FR-4 / EC-4)', async () => {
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

  it('renderiza el shell del portal en escritorio con sidebar expandible, header compacto y footer; auto-colapsa en modo estudio sin alterar la preferencia guardada', async () => {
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

    const { container, router } = renderLayout('/')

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
      await router.navigate('/estudio')
    })

    expect(
      document.querySelector('[data-layout-mode="studio"]'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()
    expect(
      screen.getByRole('complementary', { name: 'Menú lateral' }),
    ).toHaveAttribute('data-state', 'collapsed')
    expect(useSidebarStore.getState().desktopExpanded).toBe(true)

    // Manual toggle inside studio expands only for that studio visit
    await user.click(
      screen.getByRole('button', { name: 'Mostrar menú lateral' }),
    )
    expect(
      screen.getByRole('complementary', { name: 'Menú lateral' }),
    ).toHaveAttribute('data-state', 'expanded')

    // Leaving studio restores persisted state and footer
    await act(async () => {
      await router.navigate('/')
    })
    expect(
      screen.getByRole('complementary', { name: 'Menú lateral' }),
    ).toHaveAttribute('data-state', 'expanded')
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()

    expect(await axe(container)).toHaveNoViolations()
  })

  it('abre y cierra el drawer móvil en < lg y lo cierra automáticamente al navegar (sin useEffect)', async () => {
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
      screen.getByRole('heading', { name: 'Hojas de acordes' }),
    ).toBeInTheDocument()
  })

  it('Spec 010 FR-1: renderiza el shell fullscreen en layoutMode="playback" sin sidebar, header global ni footer, preservando skip link y <main>', async () => {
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

    const { container } = renderLayout('/reproducir')

    expect(
      document.querySelector('[data-layout-mode="playback"][data-shell="fullscreen"]'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Saltar al contenido principal' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Visor de reproducción' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('complementary', { name: 'Menú lateral' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('banner')).not.toBeInTheDocument()
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()

    expect(await axe(container)).toHaveNoViolations()
  })
})
