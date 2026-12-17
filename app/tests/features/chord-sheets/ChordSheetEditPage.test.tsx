import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const {
  getMock,
  updateMock,
  toastSuccessMock,
  toastErrorMock,
  toastDismissMock,
} = vi.hoisted(() => ({
  getMock: vi.fn(),
  updateMock: vi.fn(),
  toastSuccessMock: vi.fn(),
  toastErrorMock: vi.fn(),
  toastDismissMock: vi.fn(),
}))

vi.mock('@/features/chord-sheets/apis/services/chordSheet.service', () => ({
  getChordSheetById: getMock,
  updateChordSheet: updateMock,
}))

vi.mock('sonner', () => ({
  toast: {
    success: toastSuccessMock,
    error: toastErrorMock,
    dismiss: toastDismissMock,
  },
}))

import type { ChordSheet } from '@/features/chord-sheets/interfaces/chordSheet.interface'
import { ChordSheetEditPage } from '@/features/chord-sheets/pages/ChordSheetEditPage'
import {
  DEFAULT_PREFERENCES,
  usePreferencesStore,
} from '@/shared/stores/preferences.store'
import { useSessionStore } from '@/shared/stores/session.store'

function mockDesktopXlViewport() {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches:
          query === '(min-width: 1024px)' || query === '(min-width: 1280px)',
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

const SHEET: ChordSheet = {
  id: 'cs-1',
  type: 'chord-sheet',
  authorId: 'u1',
  name: 'Original',
  instrument: 'guitar',
  key: 'G',
  tempo: 95,
  capo: 1,
  content: 'G  D  Em  C',
  createdAt: new Date(2026, 10, 1),
  updatedAt: new Date(2026, 10, 1),
}

function renderEditPage(
  pathname = '/chord-sheets/cs-1/edit',
  state?: Record<string, unknown>,
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const router = createMemoryRouter(
    [
      { path: '/chord-sheets', element: <div>Listado</div> },
      { path: '/chord-sheets/:chordSheetId', element: <div>Detalle actualizado</div> },
      { path: '/chord-sheets/:chordSheetId/edit', element: <ChordSheetEditPage /> },
    ],
    { initialEntries: [state ? { pathname, state } : pathname] },
  )
  return {
    ...render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
    router,
  }
}

describe('ChordSheetEditPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    localStorage.clear()
    usePreferencesStore.setState({ ...DEFAULT_PREFERENCES })
    mockDesktopXlViewport()
    useSessionStore.setState({
      isAuthenticated: true,
      loading: false,
      profile: {
        id: 'u1',
        displayName: 'Emmanuel',
        email: 'emmanuel@example.com',
        photoURL: null,
      },
      signingOut: false,
      logoutRequestId: 0,
    })
  })

  it('hydrates existing values without useEffect, saves edits, stays on edit page with clean state, shows toast, and passes jest-axe', async () => {
    const user = userEvent.setup()
    getMock
      .mockResolvedValueOnce(SHEET)
      .mockResolvedValueOnce({ ...SHEET, name: 'Original Editada' })
    updateMock.mockResolvedValueOnce(undefined)

    const { container, router } = renderEditPage()

    const nameInput = await screen.findByLabelText(/Nombre/)
    expect(nameInput).toHaveValue('Original')
    expect(
      screen.getByRole('heading', { level: 1, name: 'Original' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Volver a hojas de acordes/ }),
    ).toHaveAttribute('href', '/chord-sheets')
    expect(screen.getByRole('link', { name: 'Cancelar' })).toHaveAttribute(
      'href',
      '/chord-sheets/cs-1',
    )

    expect(await axe(container)).toHaveNoViolations()

    // Clearing Nombre falls back cleanly to "Editar" in the <h1> instead of sticking on the saved title
    await user.clear(nameInput)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Editar' }),
    ).toBeInTheDocument()

    await user.type(nameInput, 'Original Editada')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() =>
      expect(updateMock).toHaveBeenCalledWith('cs-1', {
        name: 'Original Editada',
        instrument: 'guitar',
        key: 'G',
        tempo: 95,
        capo: 1,
        content: 'G  D  Em  C',
      }),
    )
    expect(toastSuccessMock).toHaveBeenCalledWith('Cambios guardados.', {
      id: 'chord-sheet-updated',
    })
    expect(router.state.location.pathname).toBe('/chord-sheets/cs-1/edit')
    expect(
      screen.getByRole('button', { name: 'Guardar cambios' }),
    ).toBeDisabled()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Original Editada' }),
    ).toBeInTheDocument()
  })

  it('renders neutral not-found on 404 (preserving fromSearch backTo), retryable alert on 503, and unified toast on concurrent delete (403/404 on save)', async () => {
    const user = userEvent.setup()
    getMock.mockRejectedValueOnce({ status: 404, message: 'Not found' })
    const { unmount } = renderEditPage('/chord-sheets/cs-1/edit', {
      fromSearch: '?instrument=piano',
    })

    expect(
      await screen.findByText(
        'No encontramos esta hoja de acordes o no tienes permiso para verla.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Volver a hojas de acordes' }),
    ).toHaveAttribute('href', '/chord-sheets?instrument=piano')
    unmount()

    getMock
      .mockRejectedValueOnce({ status: 503, message: 'Offline' })
      .mockResolvedValueOnce(SHEET)
    updateMock
      .mockRejectedValueOnce({ status: 404, message: 'Deleted' })
      .mockRejectedValueOnce({ status: 403, message: 'Permission denied after delete' })

    renderEditPage()
    expect(
      await screen.findByText('No pudimos cargar esta hoja de acordes.'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    const nameInput = await screen.findByLabelText(/Nombre/)
    await user.type(nameInput, ' 2')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() =>
      expect(toastErrorMock).toHaveBeenCalledWith(
        'Esta hoja de acordes ya no existe.',
        { id: 'chord-sheet-save-error' },
      ),
    )

    // 403 permission-denied on concurrent delete maps to the same Spanish copy
    toastErrorMock.mockClear()
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() =>
      expect(toastErrorMock).toHaveBeenCalledWith(
        'Esta hoja de acordes ya no existe.',
        { id: 'chord-sheet-save-error' },
      ),
    )
  })

  it('Edit mode: dismisses active Undo toast on save and opens UnbracketedChordsDialog when content is modified', async () => {
    const user = userEvent.setup()
    getMock
      .mockResolvedValueOnce(SHEET)
      .mockResolvedValueOnce({ ...SHEET, content: '[G]  [D]  [Em]  [C]' })
      .mockResolvedValueOnce({
        ...SHEET,
        content: '[G]  [D]  [Em]  [C]\n[Am]   [F]\nNueva estrofa',
      })
    updateMock.mockResolvedValueOnce(undefined).mockResolvedValueOnce(undefined)

    renderEditPage()

    const contentInput = (await screen.findByRole('textbox', {
      name: /Contenido/,
    })) as HTMLTextAreaElement

    // Banner is immediately visible for legacy unbracketed sheet `'G  D  Em  C'`
    expect(
      screen.getByRole('region', {
        name: 'Sugerencia de acordes sin corchetes',
      }),
    ).toBeInTheDocument()

    // 1-click Adjust fires 8s Undo toast; Save immediately dismisses the active Undo toast
    await user.click(screen.getByRole('button', { name: 'Ajustar acordes' }))
    expect(toastSuccessMock).toHaveBeenCalledWith(
      '4 acordes ajustados con corchetes.',
      expect.objectContaining({
        id: 'chord-sheet-unbracketed-adjusted-1',
        duration: 8_000,
        action: expect.objectContaining({
          label: 'Deshacer',
          onClick: expect.any(Function),
        }),
      }),
    )
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() =>
      expect(updateMock).toHaveBeenCalledWith('cs-1', {
        name: 'Original',
        instrument: 'guitar',
        key: 'G',
        tempo: 95,
        capo: 1,
        content: '[G]  [D]  [Em]  [C]',
      }),
    )
    expect(toastDismissMock).toHaveBeenCalledWith(
      'chord-sheet-unbracketed-adjusted-1',
    )

    // Typing new unbracketed chords triggers UnbracketedChordsDialog on save
    await user.type(contentInput, '\nAm   F\nNueva estrofa')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    const dialog = await screen.findByRole('alertdialog')
    await user.click(
      dialog.querySelector('button:last-child') as HTMLButtonElement,
    )

    await waitFor(() =>
      expect(updateMock).toHaveBeenCalledWith('cs-1', {
        name: 'Original',
        instrument: 'guitar',
        key: 'G',
        tempo: 95,
        capo: 1,
        content: '[G]  [D]  [Em]  [C]\n[Am]   [F]\nNueva estrofa',
      }),
    )
  })

  it('retains committed wrapped content on 503 retry and dismisses active Undo toast on unmount', async () => {
    const user = userEvent.setup()
    getMock.mockResolvedValueOnce(SHEET)
    updateMock.mockRejectedValueOnce({ status: 503, message: 'Offline' })

    const { unmount } = renderEditPage()

    const contentInput = (await screen.findByRole('textbox', {
      name: /Contenido/,
    })) as HTMLTextAreaElement

    // Adjust from banner then unmount without saving -> dismisses active Undo toast cleanly
    await user.click(screen.getByRole('button', { name: 'Ajustar acordes' }))
    unmount()
    expect(toastDismissMock).toHaveBeenCalledWith(
      'chord-sheet-unbracketed-adjusted-1',
    )

    // Remount fresh Edit page -> edit content -> "Ajustar y guardar" -> 503 error retains committed wrapped content for retry
    vi.clearAllMocks()
    getMock.mockResolvedValueOnce(SHEET)
    updateMock.mockRejectedValueOnce({ status: 503, message: 'Offline' })

    renderEditPage()
    const freshContent = (await screen.findByRole('textbox', {
      name: /Contenido/,
    })) as HTMLTextAreaElement
    await user.type(freshContent, '\nVerso extra')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    const dialog = await screen.findByRole('alertdialog')
    await user.click(
      dialog.querySelector('button:last-child') as HTMLButtonElement,
    )

    await waitFor(() =>
      expect(toastErrorMock).toHaveBeenCalledWith(
        'No se pudo guardar la hoja de acordes. Intenta de nuevo.',
        { id: 'chord-sheet-save-error' },
      ),
    )
    expect(freshContent.value).toBe('[G]  [D]  [Em]  [C]\nVerso extra')
    expect(
      screen.getByRole('button', { name: 'Guardar cambios' }),
    ).not.toBeDisabled()
    expect(contentInput).toBeDefined()
  })
})
