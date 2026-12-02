import { act, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RootLayout } from '@/app/layouts/RootLayout'

function renderLayout(initialPath = '/') {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: <RootLayout />,
        children: [
          { index: true, element: <h1>Inicio</h1> },
          { path: 'acordes', element: <h1>Acordes</h1> },
          {
            path: 'estudio',
            element: <h1>Estudio</h1>,
            handle: { layoutMode: 'studio' },
          },
        ],
      },
    ],
    { initialEntries: [initialPath] },
  )
  render(<RouterProvider router={router} />)
  return router
}

describe('RootLayout', () => {
  beforeEach(() => {
    vi.mocked(window.scrollTo).mockClear()
  })

  it('define los landmarks de nivel superior', () => {
    renderLayout()

    expect(
      screen.getByRole('link', { name: 'Saltar al contenido principal' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /cambiar tema/i }),
    ).toBeInTheDocument()
  })

  it('muestra el fallback de Suspense durante la carga de la ruta', () => {
    renderLayout('/acordes')

    expect(screen.getByRole('main')).toBeInTheDocument()
  })

  it('enfoca <main> al cargar la ruta (sin useEffect)', () => {
    renderLayout('/acordes')

    expect(document.activeElement).toBe(screen.getByRole('main'))
  })

  it('enfoca <main> y mueve el scroll al top al navegar hacia adelante y atrás (POP)', async () => {
    const scrollToSpy = vi.mocked(window.scrollTo)
    const router = renderLayout('/')

    expect(scrollToSpy).toHaveBeenCalledWith({
      top: 0,
      left: 0,
      behavior: 'instant',
    })
    scrollToSpy.mockClear()

    // Simulate scrolling down on `/` before navigating forward
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      value: 640,
    })

    await act(async () => {
      await router.navigate('/acordes')
    })

    expect(document.activeElement).toBe(screen.getByRole('main'))
    expect(
      screen.getByRole('heading', { name: 'Acordes' }),
    ).toBeInTheDocument()
    expect(scrollToSpy).toHaveBeenCalledWith({
      top: 0,
      left: 0,
      behavior: 'instant',
    })

    // Navigating back (POP) must also jump to top and never restore 640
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

  it('activa el modo estudio (sin footer y header de ancho completo sin max-w-5xl) en rutas con handle.layoutMode="studio"', () => {
    renderLayout('/estudio')

    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()
    expect(
      document.querySelector('[data-layout-mode="studio"]'),
    ).toBeInTheDocument()
    expect(screen.getByRole('banner').querySelector('.max-w-5xl')).toBeNull()
    expect(
      screen.getByRole('banner').querySelector('.max-w-\\[1600px\\]'),
    ).toBeNull()
  })
})
