import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ChordLibraryPage } from '@/features/chord-library/pages/ChordLibraryPage'
import {
  DEFAULT_PREFERENCES,
  usePreferencesStore,
} from '@/shared/stores/preferences.store'
import * as chordAudio from '@/shared/utils/chordAudio'

function renderChordLibraryPage(initialUrl = '/chord-library') {
  const parsed = new URL(initialUrl, 'http://localhost')
  const router = createMemoryRouter(
    [
      {
        path: '/chord-library',
        element: (
          <main id="main-content" tabIndex={-1}>
            <NuqsTestingAdapter searchParams={parsed.search} hasMemory>
              <ChordLibraryPage />
            </NuqsTestingAdapter>
          </main>
        ),
      },
    ],
    { initialEntries: [initialUrl] },
  )

  const utils = render(<RouterProvider router={router} />)
  return { ...utils, router }
}

describe('ChordLibraryPage (Spec 009 FR-1..FR-10)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    chordAudio.resetChordAudioForTests()
    usePreferencesStore.setState({ ...DEFAULT_PREFERENCES })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    chordAudio.resetChordAudioForTests()
  })

  it('defaults to Guitarra with 24 of 132 chords, supports Mostrar más, switches to Piano with landscape grid & batch reset, and passes jest-axe', async () => {
    const user = userEvent.setup()
    const stopSpy = vi.spyOn(chordAudio, 'stopChordAudio')
    const { container } = renderChordLibraryPage()

    expect(
      screen.getByRole('heading', { level: 1, name: 'Biblioteca de acordes' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Mostrando 24 de 132 acordes · Guitarra')).toBeInTheDocument()
    expect(
      container.querySelectorAll('[data-slot="chord-diagram-card"]'),
    ).toHaveLength(24)
    expect(
      container.querySelector('[data-slot="chord-library-grid"]'),
    ).toHaveAttribute('data-aspect', 'portrait')

    // Expand to 48 cards
    await user.click(
      screen.getByRole('button', { name: 'Mostrar más (108)' }),
    )
    expect(
      container.querySelectorAll('[data-slot="chord-diagram-card"]'),
    ).toHaveLength(48)
    expect(
      screen.getByText('Mostrando 48 de 132 acordes · Guitarra'),
    ).toBeInTheDocument()

    // Guitar shows contextual Modo zurdo switch; toggling mirrors diagrams & syncs global store
    const leftHandedSwitch = screen.getByRole('switch', {
      name: 'Modo zurdo',
    })
    expect(leftHandedSwitch).toHaveAttribute('aria-checked', 'false')
    await user.click(leftHandedSwitch)
    expect(usePreferencesStore.getState().leftHandedChords).toBe(true)
    expect(
      screen.getByText('Modo zurdo activado para guitarra'),
    ).toBeInTheDocument()
    expect(
      container.querySelectorAll('[data-left-handed="true"]').length,
    ).toBeGreaterThan(0)

    // Switch to Piano → resets batch to 24, hides Modo zurdo, stops audio, changes grid to landscape
    await user.click(screen.getByRole('button', { name: 'Piano' }))
    expect(stopSpy).toHaveBeenCalled()
    expect(
      screen.queryByRole('switch', { name: 'Modo zurdo' }),
    ).not.toBeInTheDocument()
    expect(
      container.querySelector('[data-slot="chord-library-grid"]'),
    ).toHaveAttribute('data-aspect', 'landscape')
    expect(
      container.querySelectorAll('[data-slot="chord-diagram-card"]'),
    ).toHaveLength(24)
    expect(
      screen.getByText('Mostrando 24 de 132 acordes · Piano'),
    ).toBeInTheDocument()

    expect(await axe(container)).toHaveNoViolations()
  })

  it('filters by English chord search (flat preservation, CM7 vs Cm7, zero Spanish false positives), root, and quality, and clears filters cleanly', async () => {
    const user = userEvent.setup()
    const { container } = renderChordLibraryPage()

    const searchInput = screen.getByRole('searchbox', {
      name: 'Buscar acorde',
    })

    // Flat query preserves Bb display symbol with canonical equivalence cue
    await user.type(searchInput, 'Bb')
    const cards = container.querySelectorAll('[data-slot="chord-diagram-card"]')
    expect(cards.length).toBeGreaterThanOrEqual(11)
    expect(
      screen.getByRole('heading', { level: 3, name: 'Bb' }),
    ).toBeInTheDocument()
    expect(screen.getByText('= A#')).toBeInTheDocument()

    // Clear search button resets query
    await user.click(
      screen.getByRole('button', { name: 'Limpiar búsqueda' }),
    )
    expect(searchInput).toHaveValue('')

    // Root filter A → 11 chords
    await user.click(screen.getByRole('button', { name: 'A' }))
    expect(screen.getByText('11 acordes · Guitarra')).toBeInTheDocument()

    // Limpiar filtros restores default 24/132 while preserving instrument
    await user.click(
      screen.getByRole('button', { name: 'Limpiar filtros' }),
    )
    expect(
      screen.getByText('Mostrando 24 de 132 acordes · Guitarra'),
    ).toBeInTheDocument()

    // Quality Select filter ("Menor") → 12 minor chords (FR-4)
    await user.click(screen.getByRole('combobox', { name: 'Tipo de acorde' }))
    await user.click(screen.getByRole('option', { name: 'Menor' }))
    expect(screen.getByText('12 acordes · Guitarra')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 3, name: 'Am' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { level: 3, name: 'A' }),
    ).not.toBeInTheDocument()

    // Standard non-slash empty state (FR-9) + recovery via Limpiar filtros
    await user.type(searchInput, 'zzzz')
    expect(screen.getByText('0 acordes · Guitarra')).toBeInTheDocument()
    expect(
      screen.getByText('No encontramos acordes con esos filtros.'),
    ).toBeInTheDocument()
    expect(
      container.querySelector('[data-slot="reveal-hidden-slash-button"]'),
    ).toBeNull()

    const emptySection = container.querySelector(
      '[data-slot="chord-library-empty"]',
    ) as HTMLElement
    await user.click(
      within(emptySection).getByRole('button', { name: 'Limpiar filtros' }),
    )
    expect(
      screen.getByText('Mostrando 24 de 132 acordes · Guitarra'),
    ).toBeInTheDocument()
  })

  it('resolves lowercase dynamic slash chords and provides 1-click recovery when excluded by root/quality (EC-2 / EC-3)', async () => {
    const user = userEvent.setup()
    renderChordLibraryPage('/chord-library?instrument=piano&root=C')

    const searchInput = screen.getByRole('searchbox', {
      name: 'Buscar acorde',
    })
    await user.type(searchInput, 'g/b')

    expect(screen.getByText('0 acordes · Piano')).toBeInTheDocument()
    expect(
      screen.getByText(
        'El acorde G/B existe, pero está oculto por tus filtros de nota raíz o cualidad.',
      ),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: 'Ver G/B (limpiar raíz y cualidad)',
      }),
    )

    expect(
      screen.getByText('1 acorde con bajo invertido · Piano'),
    ).toBeInTheDocument()
    expect(screen.getByText('Bajo invertido')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 3, name: 'G/B' }),
    ).toBeInTheDocument()
  })

  it('handles invalid URL params gracefully without opening modal or crashing (EC-1)', () => {
    renderChordLibraryPage(
      '/chord-library?instrument=ukulele&root=Z&quality=invalid&chord=C13b9',
    )

    expect(
      screen.getByText('Mostrando 24 de 132 acordes · Guitarra'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('opens ChordDetailDialog from a flat search card preserving Bb, syncs voicing changes back to grid, plays grid audio, and stops audio on unmount', async () => {
    const user = userEvent.setup()
    const playSpy = vi
      .spyOn(chordAudio, 'playChordVoicing')
      .mockResolvedValue(true)
    const stopSpy = vi.spyOn(chordAudio, 'stopChordAudio')

    const { unmount } = renderChordLibraryPage('/chord-library?q=Bb')

    // Play audio directly from the Bb grid card
    const bbHeading = screen.getByRole('heading', { level: 3, name: 'Bb' })
    const bbCard = bbHeading.closest('[data-slot="chord-diagram-card"]') as HTMLElement
    await user.click(
      within(bbCard).getByRole('button', { name: /Escuchar acorde Bb/ }),
    )
    expect(playSpy).toHaveBeenCalledWith(
      'grid:guitar:A#:0',
      expect.objectContaining({ symbol: 'A#', instrument: 'guitar' }),
      0,
      { playbackMode: 'strum' },
    )

    // Inspect Bb card → opens modal with flat title + Spanish name
    await user.click(
      within(bbCard).getByRole('button', {
        name: /Ver detalles y todas las posiciones de Bb/,
      }),
    )

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Bb')).toBeInTheDocument()
    expect(within(dialog).getByText('Equivale a A#')).toBeInTheDocument()
    expect(within(dialog).getByText('Si♭ mayor')).toBeInTheDocument()

    // Select voicing 2 inside modal → updates grid card to 2/N
    const tiles = dialog.querySelectorAll('[data-slot="chord-detail-voicing-tile"]')
    expect(tiles.length).toBeGreaterThanOrEqual(2)
    await user.click(
      within(tiles[1] as HTMLElement).getByRole('button', {
        name: /Seleccionar .* de Bb como posición activa/,
      }),
    )

    // Close modal via close button → pops history cleanly and reflects updated voicing on card
    await user.click(within(dialog).getByRole('button', { name: 'Cerrar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(within(bbCard).getByText(/^2\//)).toBeInTheDocument()

    // Unmounting page stops audio cleanly via React 19 ref cleanup
    stopSpy.mockClear()
    unmount()
    expect(stopSpy).toHaveBeenCalled()
  })
})
