import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { listChordSheetsByAuthorMock, getChordSheetByIdMock } = vi.hoisted(
  () => ({
    listChordSheetsByAuthorMock: vi.fn(),
    getChordSheetByIdMock: vi.fn(),
  }),
)

vi.mock('@/features/chord-sheets/apis/services/chordSheet.service', () => ({
  listChordSheetsByAuthor: listChordSheetsByAuthorMock,
  getChordSheetById: getChordSheetByIdMock,
  createChordSheet: vi.fn(),
  updateChordSheet: vi.fn(),
  deleteChordSheet: vi.fn(),
}))

import App from '@/app/App'
import { queryClient } from '@/app/queryClient'
import { router } from '@/routes/app.router'
import { useSessionStore } from '@/shared/stores/session.store'

describe('app router composition', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    queryClient.clear()
    listChordSheetsByAuthorMock.mockResolvedValue([])
    getChordSheetByIdMock.mockRejectedValue({
      status: 404,
      code: 'not-found',
      message: 'No encontramos el recurso solicitado.',
    })
    useSessionStore.setState({
      isAuthenticated: false,
      loading: false,
      profile: null,
      signingOut: false,
      logoutRequestId: 0,
    })
    await router.navigate('/login')
  })

  it('AC-1: unauthenticated / redirects to /login and omits portal sidebar', async () => {
    await router.navigate('/')
    render(<App />)

    await waitFor(() => expect(window.location.pathname).toBe('/login'))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Melodium' }),
    ).toBeInTheDocument()
    expect(document.querySelector('[data-shell="public"]')).toBeInTheDocument()
    expect(
      screen.queryByRole('complementary', { name: 'Menú lateral' }),
    ).not.toBeInTheDocument()
  })

  it('unauthenticated /chord-sheets redirects to /login', async () => {
    await router.navigate('/chord-sheets')
    render(<App />)

    await waitFor(() => expect(window.location.pathname).toBe('/login'))
  })

  it('unauthenticated /settings redirects to /login and authenticated /settings mounts SettingsPage', async () => {
    await router.navigate('/settings')
    const { unmount } = render(<App />)

    await waitFor(() => expect(window.location.pathname).toBe('/login'))
    unmount()

    useSessionStore.setState({
      isAuthenticated: true,
      profile: {
        id: 'user-1',
        displayName: 'Emmanuel Toledo',
        email: 'emmanuel@example.com',
        photoURL: null,
      },
    })
    await router.navigate('/settings')
    render(<App />)

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Configuración' }),
    ).toBeInTheDocument()
  })

  it('unauthenticated /chord-library redirects to /login and authenticated /chord-library mounts Biblioteca de acordes', async () => {
    await router.navigate('/chord-library')
    const { unmount } = render(<App />)

    await waitFor(() => expect(window.location.pathname).toBe('/login'))
    unmount()

    useSessionStore.setState({
      isAuthenticated: true,
      profile: {
        id: 'user-1',
        displayName: 'Emmanuel Toledo',
        email: 'emmanuel@example.com',
        photoURL: null,
      },
    })
    await router.navigate('/chord-library')
    render(<App />)

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Biblioteca de acordes',
      }),
    ).toBeInTheDocument()
  })

  it('AC-5: authenticated / renders Home inside portal shell without re-authenticating', async () => {
    useSessionStore.setState({
      isAuthenticated: true,
      profile: {
        id: 'user-1',
        displayName: 'Emmanuel Toledo',
        email: 'emmanuel@example.com',
        photoURL: null,
      },
    })
    await router.navigate('/')
    render(<App />)

    expect(
      await screen.findByRole('heading', { level: 3, name: 'Mi cuenta' }),
    ).toBeInTheDocument()
    expect(document.querySelector('[data-shell="portal"]')).toBeInTheDocument()
    expect(window.location.pathname).toBe('/')
  })

  it('authenticated /chord-sheets mounts under NuqsAdapter', async () => {
    useSessionStore.setState({
      isAuthenticated: true,
      profile: {
        id: 'user-1',
        displayName: 'Emmanuel Toledo',
        email: 'emmanuel@example.com',
        photoURL: null,
      },
    })
    await router.navigate('/chord-sheets')
    render(<App />)

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Hojas de acordes' }),
    ).toBeInTheDocument()
  })

  it('/chord-sheets/new/edit renders neutral not-found state and /chord-sheets/foo/bar renders 404', async () => {
    useSessionStore.setState({
      isAuthenticated: true,
      profile: {
        id: 'user-1',
        displayName: 'Emmanuel Toledo',
        email: 'emmanuel@example.com',
        photoURL: null,
      },
    })
    await router.navigate('/chord-sheets/new/edit')
    render(<App />)

    expect(
      await screen.findByText(
        'No encontramos esta hoja de acordes o no tienes permiso para verla.',
      ),
    ).toBeInTheDocument()

    await router.navigate('/chord-sheets/foo/bar')
    expect(
      await screen.findByRole('heading', { name: 'Página no encontrada' }),
    ).toBeInTheDocument()
  })

  it('FR-3: authenticated /login redirects to /', async () => {
    useSessionStore.setState({
      isAuthenticated: true,
      profile: {
        id: 'user-1',
        displayName: 'Emmanuel Toledo',
        email: 'emmanuel@example.com',
        photoURL: null,
      },
    })
    await router.navigate('/login')
    render(<App />)

    await waitFor(() => expect(window.location.pathname).toBe('/'))
    expect(
      await screen.findByRole('heading', { level: 3, name: 'Mi cuenta' }),
    ).toBeInTheDocument()
  })

  it('renders 404 page for unknown routes', async () => {
    await router.navigate('/unknown-route')
    render(<App />)

    expect(
      await screen.findByRole('heading', { name: 'Página no encontrada' }),
    ).toBeInTheDocument()
  })

  it('FR-8: exposes ThemeToggle on public routes', async () => {
    await router.navigate('/login')
    render(<App />)

    expect(
      await screen.findByRole('button', { name: /cambiar tema/i }),
    ).toBeInTheDocument()
  })
})
