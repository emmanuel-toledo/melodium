import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ChordSheetsTable } from '@/features/chord-sheets/components/list/ChordSheetsTable'
import type { ChordSheet } from '@/features/chord-sheets/interfaces/chordSheet.interface'
import type {
  ChordSheetSortColumn,
  ChordSheetSortDirection,
} from '@/features/chord-sheets/types/chordSheet.type'

const SAMPLE_SHEETS: ChordSheet[] = [
  {
    id: 'cs-1',
    type: 'chord-sheet',
    authorId: 'u1',
    name: 'Lamento Boliviano',
    instrument: 'guitar',
    key: 'Em',
    tempo: 120,
    capo: 2,
    content: '[Em] [Bm] [Am] [G] [D] [C] [F#m]\nMe quieren agitar',
    createdAt: new Date(2026, 10, 10),
    updatedAt: new Date(2026, 10, 22),
  },
  {
    id: 'cs-2',
    type: 'chord-sheet',
    authorId: 'u1',
    name: 'Acústica sin tono',
    instrument: 'guitar',
    key: null,
    tempo: null,
    capo: 0,
    content: 'Solo letra sin acordes entre corchetes',
    createdAt: new Date(2026, 10, 15),
    updatedAt: new Date(2026, 10, 18),
  },
]

function mockDesktopMatchMedia(matchesDesktop: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: query === '(min-width: 768px)' ? matchesDesktop : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  })
}

function renderTable(options?: {
  sheets?: ChordSheet[]
  sortColumn?: ChordSheetSortColumn
  sortDirection?: ChordSheetSortDirection
  fromSearch?: string
  onToggleColumnSort?: (column: ChordSheetSortColumn) => void
  onSelectSort?: (sort: string) => void
  onDeleteRequest?: (sheet: ChordSheet) => void
}) {
  const onToggleColumnSort = options?.onToggleColumnSort ?? vi.fn()
  const onSelectSort = options?.onSelectSort ?? vi.fn()
  const onDeleteRequest = options?.onDeleteRequest ?? vi.fn()

  const router = createMemoryRouter(
    [
      {
        path: '/chord-sheets',
        element: (
          <ChordSheetsTable
            sheets={options?.sheets ?? SAMPLE_SHEETS}
            sortColumn={options?.sortColumn ?? 'updated'}
            sortDirection={options?.sortDirection ?? 'desc'}
            fromSearch={options?.fromSearch ?? '?sort=name-asc'}
            onToggleColumnSort={onToggleColumnSort}
            onSelectSort={onSelectSort}
            onDeleteRequest={onDeleteRequest}
          />
        ),
      },
      {
        path: '/chord-sheets/:chordSheetId',
        element: <div>Vista detalle</div>,
      },
      {
        path: '/chord-sheets/:chordSheetId/edit',
        element: <div>Vista edición</div>,
      },
    ],
    { initialEntries: ['/chord-sheets'] },
  )

  return {
    ...render(<RouterProvider router={router} />),
    router,
    onToggleColumnSort,
    onSelectSort,
    onDeleteRequest,
  }
}

describe('ChordSheetsTable (Spec 005 FR-4, FR-5, FR-8)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockDesktopMatchMedia(true)
  })

  it('renders 6 sortable columns + Acciones with exclusive aria-sort, keyboard-scrollable region, chord previews, and zero axe violations', async () => {
    const user = userEvent.setup()
    const { container, onToggleColumnSort } = renderTable()

    const region = screen.getByRole('region', {
      name: 'Lista de hojas de acordes',
    })
    expect(region).toHaveAttribute('tabindex', '0')

    const table = within(region).getByRole('table')
    expect(table).not.toHaveAttribute('aria-live')

    // Exclusive aria-sort on Modificación only
    const updatedHeader = screen.getByRole('columnheader', {
      name: 'Modificación',
    })
    expect(updatedHeader).toHaveAttribute('aria-sort', 'descending')

    for (const label of [
      'Nombre',
      'Instrumento original',
      'Tonalidad',
      'BPM',
      'Capotraste',
    ]) {
      const th = screen.getByRole('columnheader', { name: label })
      expect(th).not.toHaveAttribute('aria-sort')
      const btn = within(th).getByRole('button', { name: label })
      expect(btn).toHaveAttribute('aria-description', 'Ordenable')
    }

    // Acciones is non-sortable
    const actionsHeader = screen.getByRole('columnheader', { name: 'Acciones' })
    expect(actionsHeader).not.toHaveAttribute('aria-sort')
    expect(within(actionsHeader).queryByRole('button')).not.toBeInTheDocument()

    // Clicking BPM calls onToggleColumnSort and updates outside role="status"
    await user.click(screen.getByRole('button', { name: 'BPM' }))
    expect(onToggleColumnSort).toHaveBeenCalledWith('tempo')
    expect(screen.getByRole('status')).toHaveTextContent(
      'Ordenado por BPM, ascendente, 2 filas',
    )

    // Chord preview displays first 5 unique chords + overflow count (+2 for 7 chords)
    expect(screen.getByText('Em · Bm · Am · G · D')).toBeInTheDocument()
    expect(screen.getByText('+2')).toBeInTheDocument()

    // Null key / tempo expose screen-reader fallbacks alongside muted dashes
    expect(screen.getByText('Sin tonalidad')).toBeInTheDocument()
    expect(screen.getByText('Sin tempo')).toBeInTheDocument()
    expect(screen.getByText('Traste 2')).toBeInTheDocument()
    expect(screen.getByText('Sin capo')).toBeInTheDocument()
    expect(screen.getByText('120 BPM')).toBeInTheDocument()

    expect(await axe(container)).toHaveNoViolations()
  })

  it('sets aria-sort="ascending" exclusively on active sorted column and announces singular row count', async () => {
    const user = userEvent.setup()
    renderTable({
      sheets: [SAMPLE_SHEETS[0]],
      sortColumn: 'tempo',
      sortDirection: 'asc',
    })

    expect(
      screen.getByRole('columnheader', { name: 'BPM' }),
    ).toHaveAttribute('aria-sort', 'ascending')
    expect(
      screen.getByRole('columnheader', { name: 'Modificación' }),
    ).not.toHaveAttribute('aria-sort')

    await user.click(screen.getByRole('button', { name: 'BPM' }))
    expect(screen.getByRole('status')).toHaveTextContent(
      'Ordenado por BPM, descendente, 1 fila',
    )
  })

  it('navigates on free row click with fromSearch state, ignores text selection, and keeps Edit/Delete isolated', async () => {
    const user = userEvent.setup()
    const onDeleteRequest = vi.fn()
    const { router } = renderTable({ onDeleteRequest })

    // Clicking Delete does not trigger row navigation
    await user.click(
      screen.getByRole('button', { name: 'Eliminar Lamento Boliviano' }),
    )
    expect(onDeleteRequest).toHaveBeenCalledWith(SAMPLE_SHEETS[0])
    expect(router.state.location.pathname).toBe('/chord-sheets')

    // Active text selection prevents row-click navigation (EC-5)
    const getSelectionSpy = vi.spyOn(window, 'getSelection').mockReturnValue({
      toString: () => 'Lamento',
    } as Selection)
    await user.click(screen.getByText('120 BPM'))
    expect(router.state.location.pathname).toBe('/chord-sheets')
    getSelectionSpy.mockRestore()

    // Free cell click navigates to Detail carrying fromSearch state
    await user.click(screen.getByText('120 BPM'))
    expect(router.state.location.pathname).toBe('/chord-sheets/cs-1')
    expect(router.state.location.state).toEqual({
      fromSearch: '?sort=name-asc',
    })
  })

  it('renders adaptive stacked rows and compact mobile sort controls below 768px with zero axe violations', async () => {
    mockDesktopMatchMedia(false)
    const user = userEvent.setup()
    const onSelectSort = vi.fn()
    const onDeleteRequest = vi.fn()

    const { container } = renderTable({ onSelectSort, onDeleteRequest })

    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    const list = screen.getByRole('list', { name: 'Lista de hojas de acordes' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)

    // Change sort column via mobile Select (defaultDirection asc for 'tempo')
    await user.click(screen.getByRole('combobox', { name: 'Ordenar por' }))
    await user.click(screen.getByRole('option', { name: 'BPM' }))
    expect(onSelectSort).toHaveBeenCalledWith('tempo-asc')
    expect(screen.getByRole('status')).toHaveTextContent(
      'Ordenado por BPM, ascendente, 2 filas',
    )

    // Toggle mobile sort direction desc -> asc
    await user.click(
      screen.getByRole('button', {
        name: 'Orden descendente. Cambiar a ascendente',
      }),
    )
    expect(onSelectSort).toHaveBeenCalledWith('updated-asc')
    expect(screen.getByRole('status')).toHaveTextContent(
      'Ordenado por Modificación, ascendente, 2 filas',
    )

    // Delete works from mobile row
    await user.click(
      screen.getByRole('button', { name: 'Eliminar Acústica sin tono' }),
    )
    expect(onDeleteRequest).toHaveBeenCalledWith(SAMPLE_SHEETS[1])

    expect(await axe(container)).toHaveNoViolations()
  })

  it('toggles mobile sort direction from asc to desc cleanly', async () => {
    mockDesktopMatchMedia(false)
    const user = userEvent.setup()
    const onSelectSort = vi.fn()

    renderTable({
      sortColumn: 'name',
      sortDirection: 'asc',
      onSelectSort,
    })

    await user.click(
      screen.getByRole('button', {
        name: 'Orden ascendente. Cambiar a descendente',
      }),
    )
    expect(onSelectSort).toHaveBeenCalledWith('name-desc')
    expect(screen.getByRole('status')).toHaveTextContent(
      'Ordenado por Nombre, descendente, 2 filas',
    )
  })

  it('Spec 008 FR-9: renders Piano row with muted em-dash + sr-only "No aplica" on desktop and omits Capo on mobile with zero axe violations', async () => {
    const pianoSheet: ChordSheet = {
      id: 'cs-piano',
      type: 'chord-sheet',
      authorId: 'u1',
      name: 'Nocturno en Do',
      instrument: 'piano',
      key: 'C',
      tempo: 84,
      capo: 0,
      content: '[C] [G/B] [Am]',
      createdAt: new Date(2026, 10, 12),
      updatedAt: new Date(2026, 10, 24),
    }

    const desktopView = renderTable({ sheets: [pianoSheet, SAMPLE_SHEETS[0]] })
    expect(screen.getByText('Piano')).toBeInTheDocument()
    expect(screen.getByText('No aplica')).toBeInTheDocument()
    expect(await axe(desktopView.container)).toHaveNoViolations()
    desktopView.unmount()

    mockDesktopMatchMedia(false)
    const mobileView = renderTable({ sheets: [pianoSheet] })
    expect(screen.getByText('Piano')).toBeInTheDocument()
    expect(screen.queryByText('Sin capo')).not.toBeInTheDocument()
    expect(screen.queryByText(/Capo/)).not.toBeInTheDocument()
    expect(await axe(mobileView.container)).toHaveNoViolations()
  })
})
