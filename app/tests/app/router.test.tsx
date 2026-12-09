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

describe('app router (composición)', () => {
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

  it('AC-1: / sin sesión redirige a /login y omite el menú lateral del portal', async () => {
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

  it('Spec 003 AC-2: /chord-sheets sin sesión redirige a /login', async () => {
    await router.navigate('/chord-sheets')
    render(<App />)

    await waitFor(() => expect(window.location.pathname).toBe('/login'))
  })

  it('Spec 007 AC-1: /settings sin sesión redirige a /login y con sesión monta SettingsPage', async () => {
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

  it('Spec 009 AC-1: /chord-library sin sesión redirige a /login y con sesión monta Biblioteca de acordes', async () => {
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

  it('AC-5: / con sesión muestra el home dentro del shell del portal sin volver a iniciar sesión', async () => {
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

  it('Spec 003 FR-1/FR-7: /chord-sheets con sesión monta bajo NuqsAdapter', async () => {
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

  it('Spec 003 EC-16: /chord-sheets/new/edit renderiza estado neutro no encontrado y /chord-sheets/foo/bar muestra 404', async () => {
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

  it('FR-3: /login con sesión redirige a /', async () => {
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

  it('muestra la página 404 para rutas desconocidas', async () => {
    await router.navigate('/ruta-que-no-existe')
    render(<App />)

    expect(
      await screen.findByRole('heading', { name: 'Página no encontrada' }),
    ).toBeInTheDocument()
  })

  it('FR-8: el toggle de tema está disponible en todas las rutas', async () => {
    await router.navigate('/login')
    render(<App />)

    expect(
      await screen.findByRole('button', { name: /cambiar tema/i }),
    ).toBeInTheDocument()
  })
})
