import { StrictMode } from 'react'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { Toaster } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ChordSheetForm,
  type ChordSheetFormSubmitHelpers,
} from '@/features/chord-sheets/components/editor/ChordSheetForm'
import type { CreateChordSheetInput } from '@/features/chord-sheets/interfaces/chordSheet.interface'
import {
  DEFAULT_PREFERENCES,
  usePreferencesStore,
} from '@/shared/stores/preferences.store'
import type { ChordSheetFormValues } from '@/features/chord-sheets/types/chordSheet.form.type'
import { CHORD_SHEET_COPY } from '@/features/chord-sheets/utils/chordSheetConstants'
import { useSessionStore } from '@/shared/stores/session.store'

import * as chordAudio from '@/shared/utils/chordAudio'

type OnSubmitHandler = (
  input: CreateChordSheetInput,
  values: ChordSheetFormValues,
  helpers: ChordSheetFormSubmitHelpers,
) => void | Promise<void>

function mockViewport(size: 'xl' | 'lg' | 'mobile') {
  const isDesktop = size === 'xl' || size === 'lg'
  const isWide = size === 'xl'

  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches:
          query === '(min-width: 1280px)'
            ? isWide
            : query === '(min-width: 1024px)'
              ? isDesktop
              : false,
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

function renderForm({
  mode = 'create',
  defaultValues,
  isSubmitting = false,
  onSubmit = vi.fn<OnSubmitHandler>(),
}: {
  mode?: 'create' | 'edit'
  defaultValues?: ChordSheetFormValues
  isSubmitting?: boolean
  onSubmit?: ReturnType<typeof vi.fn<OnSubmitHandler>>
} = {}) {
  const router = createMemoryRouter(
    [
      {
        path: '/form',
        element: (
          <ChordSheetForm
            mode={mode}
            defaultValues={defaultValues}
            cancelTo="/chord-sheets"
            isSubmitting={isSubmitting}
            onSubmit={onSubmit}
          />
        ),
      },
      { path: '/chord-sheets', element: <div>Listado</div> },
    ],
    { initialEntries: ['/form'] },
  )
  return {
    ...render(
      <>
        <Toaster />
        <RouterProvider router={router} />
      </>,
    ),
    onSubmit,
  }
}

describe('ChordSheetForm (3-panel collapsible studio)', () => {
  beforeEach(() => {
    localStorage.clear()
    usePreferencesStore.setState({ ...DEFAULT_PREFERENCES })
    mockViewport('xl')
    useSessionStore.setState({
      isAuthenticated: true,
      loading: false,
      profile: {
        id: 'u1',
        displayName: 'User',
        email: 'u@example.com',
        photoURL: null,
      },
      signingOut: false,
      logoutRequestId: 0,
    })
  })

  it('validates required fields with exact Spanish copy, focuses first invalid input, and rejects "12e" in tempo', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm()

    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.createSubmit }),
    )

    expect(
      await screen.findByText(CHORD_SHEET_COPY.validation.nameRequired),
    ).toBeInTheDocument()
    expect(
      screen.getByText(CHORD_SHEET_COPY.validation.contentRequired),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/Nombre/)).toHaveFocus()
    expect(onSubmit).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText(/Nombre/), 'Canción de prueba')
    await user.type(screen.getByLabelText(/Tempo/), '12e')
    await user.type(screen.getByRole('textbox', { name: /Contenido/ }), 'Solo letra normal')
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.createSubmit }),
    )

    expect(
      await screen.findByText(CHORD_SHEET_COPY.validation.tempoInvalid),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/Tempo/)).toHaveFocus()
  })

  it('FR-9 & AC-19 inline key detection: applies detected key, ignores without dirtying, auto-resets on key shift, and relocates to center canvas when right panel is collapsed', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm()

    const contentInput = screen.getByRole('textbox', { name: /Contenido/ })
    fireEvent.change(contentInput, {
      target: { value: '[Am]   [G]   [C]   [F]\nLetra en la menor' },
    })

    // While right panel is open, banner lives inside metadata aside
    const metadataAside = screen.getByRole('complementary', {
      name: CHORD_SHEET_COPY.metadataPanelAriaLabel,
    })
    expect(
      await within(metadataAside).findByText('Tonalidad detectada: Am'),
    ).toBeInTheDocument()

    // Collapse right panel → banner relocates seamlessly to center content canvas (single instance!)
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.editorHideMetadataLabel,
      }),
    )
    expect(
      screen.queryByRole('complementary', {
        name: CHORD_SHEET_COPY.metadataPanelAriaLabel,
      }),
    ).not.toBeInTheDocument()

    const centerCanvas = document.querySelector(
      '[data-slot="editor-content-canvas"]',
    ) as HTMLElement
    expect(
      within(centerCanvas).getByText('Tonalidad detectada: Am'),
    ).toBeInTheDocument()
    expect(screen.getAllByText('Tonalidad detectada: Am')).toHaveLength(1)

    // Ignore Am → banner hides, then shift chords to G → new banner surfaces automatically
    await user.click(screen.getByRole('button', { name: 'Ignorar' }))
    expect(
      screen.queryByText('Tonalidad detectada: Am'),
    ).not.toBeInTheDocument()

    fireEvent.change(contentInput, {
      target: { value: '[G]   [D]   [Em]   [C]\nLetra en sol mayor' },
    })
    expect(
      await within(centerCanvas).findByText('Tonalidad detectada: G'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Aplicar G' }))
    expect(
      screen.queryByText('Tonalidad detectada: G'),
    ).not.toBeInTheDocument()

    // Re-open right panel via toggle, fill Nombre, and submit
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.editorShowMetadataLabel,
      }),
    )
    await user.type(screen.getByLabelText(/Nombre/), 'Sol Mayor')
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.createSubmit }),
    )

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      name: 'Sol Mayor',
      key: 'G',
    })
  })

  it('FR-9 submit dialog: prompts on create when key is unset, supports Cancel, Decline, and Accept', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm()

    await user.type(screen.getByLabelText(/Nombre/), 'Mi Canción')
    fireEvent.change(screen.getByRole('textbox', { name: /Contenido/ }), {
      target: { value: '   [Am]   [Dm]   [E7]   [Am]\nCon espacios al inicio' },
    })

    // First submit opens KeyDetectionDialog
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.createSubmit }),
    )
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument()

    // Cancel returns without submitting
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: 'Cancelar',
      }),
    )
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()

    // Re-submit and decline ("Guardar sin tonalidad")
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.createSubmit }),
    )
    await user.click(
      await screen.findByRole('button', { name: 'Guardar sin tonalidad' }),
    )

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      name: 'Mi Canción',
      key: null,
      content: '   [Am]   [Dm]   [E7]   [Am]\nCon espacios al inicio',
    })

    // Re-submit and accept ("Usar Am y guardar")
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.createSubmit }),
    )
    await user.click(
      await screen.findByRole('button', { name: 'Usar Am y guardar' }),
    )

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2))
    expect(onSubmit.mock.calls[1][0]).toMatchObject({ key: 'Am' })
  })

  it('FR-9 & EC-15/EC-25 Edit mode: disables submit while !isDirty and skips submit dialog when key was null and content untouched', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm({
      mode: 'edit',
      defaultValues: {
        name: 'Hoja sin tono',
        instrument: 'guitar',
        key: 'none',
        tempo: '',
        capo: '2',
        content: '[G]   [D]   [Em]   [C]\nCapo 2 en formas de G',
      },
    })

    // Capo-independent inline suggestion shows G (not A)
    expect(
      await screen.findByText('Tonalidad detectada: G'),
    ).toBeInTheDocument()

    const submitButton = screen.getByRole('button', {
      name: CHORD_SHEET_COPY.editSubmit,
    })
    expect(submitButton).toBeDisabled()

    // Ignoring does NOT mark form dirty
    await user.click(screen.getByRole('button', { name: 'Ignorar' }))
    expect(submitButton).toBeDisabled()

    // Edit only the title (content untouched) → saves directly without KeyDetectionDialog
    const nameInput = screen.getByLabelText(/Nombre/)
    await user.type(nameInput, ' v2')
    expect(submitButton).toBeEnabled()

    await user.click(submitButton)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      name: 'Hoja sin tono v2',
      key: null,
      capo: 2,
    })
  })

  it('shows live character counter >= 40,000, disables controls while submitting, allows standard Tab, and passes jest-axe', async () => {
    const user = userEvent.setup()
    const { container, unmount } = renderForm()

    const contentInput = screen.getByRole('textbox', { name: /Contenido/ })
    fireEvent.change(contentInput, { target: { value: 'x'.repeat(40_050) } })
    expect(await screen.findByText(/40.*050/)).toBeInTheDocument()

    // Standard Tab advances focus cleanly (WCAG 2.2 2.1.2)
    contentInput.focus()
    await user.tab()
    expect(contentInput).not.toHaveFocus()

    expect(await axe(container)).toHaveNoViolations()
    unmount()

    renderForm({ isSubmitting: true })
    expect(screen.getByRole('button', { name: /Guardando…/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled()
    expect(
      screen.getByRole('button', { name: 'Insertar acorde C' }),
    ).toBeDisabled()
  })

  it('FR-18..FR-21 desktop left tabbed panel: inserts bracketed chords without Edit selectionStart=0 trap, keeps voicing cycler non-dirtying, supports selection replacement, and enforces 50k limit toast', async () => {
    const user = userEvent.setup()
    renderForm({
      mode: 'edit',
      defaultValues: {
        name: 'Canción con acordes',
        instrument: 'guitar',
        key: 'G',
        tempo: '120',
        capo: '2',
        content: '[G]   [D]',
      },
    })

    const submitButton = screen.getByRole('button', {
      name: CHORD_SHEET_COPY.editSubmit,
    })
    expect(submitButton).toBeDisabled()

    const sidebar = screen.getByRole('complementary', {
      name: CHORD_SHEET_COPY.chordToolsAriaLabel,
    })

    // Edit with existing chords starts on "En esta hoja" tab
    const usedPanel = sidebar.querySelector(
      '[data-slot="used-chords-panel"]',
    ) as HTMLElement
    expect(
      within(usedPanel).getByRole('heading', { name: 'G' }),
    ).toBeInTheDocument()
    expect(within(usedPanel).getByText('Suena como A')).toBeInTheDocument()

    // Cycling voicings does NOT mark form dirty
    await user.click(
      within(usedPanel).getByRole('button', { name: 'Siguiente posición de G' }),
    )
    expect(submitButton).toBeDisabled()

    // Switch to "Biblioteca" tab and click Insertar before touching textarea → APPENDS "[C] "
    await user.click(
      within(sidebar).getByRole('tab', {
        name: CHORD_SHEET_COPY.chordLibraryTabLabel,
      }),
    )
    const libraryPanel = sidebar.querySelector(
      '[data-slot="chord-library-panel"]',
    ) as HTMLElement
    await user.click(
      within(libraryPanel).getByRole('button', { name: 'Insertar acorde C' }),
    )

    const contentInput = screen.getByRole('textbox', {
      name: /Contenido/,
    }) as HTMLTextAreaElement
    expect(contentInput.value).toBe('[G]   [D] [C] ')
    expect(submitButton).toBeEnabled()

    // Switch back to "En esta hoja" → C appears live
    await user.click(within(sidebar).getByRole('tab', { name: /En esta hoja/ }))
    expect(
      await within(sidebar).findByRole('heading', { name: 'C' }),
    ).toBeInTheDocument()

    // Selecting "[D]" inside Contenido and clicking Insertar replaces that range with "[Cm]"
    await user.click(
      within(sidebar).getByRole('tab', {
        name: CHORD_SHEET_COPY.chordLibraryTabLabel,
      }),
    )
    contentInput.focus()
    contentInput.setSelectionRange(6, 9)
    fireEvent.select(contentInput)
    await user.click(
      within(sidebar).getByRole('button', { name: 'Insertar acorde Cm' }),
    )
    expect(contentInput.value).toBe('[G]   [Cm] [C] ')

    // 50,000-char overflow guard shows Spanish toast without truncating
    const maxedContent = 'A'.repeat(49_999)
    fireEvent.change(contentInput, { target: { value: maxedContent } })
    await user.click(
      within(sidebar).getByRole('button', { name: 'Insertar acorde C' }),
    )
    expect(contentInput.value).toBe(maxedContent)
    expect(
      await screen.findByText(CHORD_SHEET_COPY.toastContentLimitReached),
    ).toBeInTheDocument()
  })

  it('AC-14/AC-19/EC-40 desktop collapse: groups Acordes beside Información, animates collapse with inert/aria-hidden, persists preferences, preserves metadata values across collapse, auto-expands & focuses invalid metadata field on submit, and adapts on lg', async () => {
    const user = userEvent.setup()
    const { container, unmount } = renderForm()

    // Acordes toggle is paired immediately beside Información inside the panel-controls group
    const togglesGroup = screen.getByRole('group', {
      name: CHORD_SHEET_COPY.editorPanelsGroupAriaLabel,
    })
    const toggleButtons = within(togglesGroup).getAllByRole('button')
    expect(toggleButtons).toHaveLength(2)
    expect(toggleButtons[0]).toHaveAttribute('data-slot', 'toggle-chords-panel')
    expect(toggleButtons[1]).toHaveAttribute(
      'data-slot',
      'toggle-metadata-panel',
    )

    // Both panels start open on xl+
    expect(
      document.querySelector('[data-slot="editor-left-pane"]'),
    ).toHaveAttribute('data-state', 'open')
    expect(
      document.querySelector('[data-slot="editor-right-pane"]'),
    ).toHaveAttribute('data-state', 'open')
    expect(
      screen.getByRole('complementary', {
        name: CHORD_SHEET_COPY.chordToolsAriaLabel,
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('complementary', {
        name: CHORD_SHEET_COPY.metadataPanelAriaLabel,
      }),
    ).toBeInTheDocument()

    // Enter Tempo and collapse both panels
    await user.type(screen.getByLabelText(/Tempo/), '112')
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.editorHideChordsLabel,
      }),
    )
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.editorHideMetadataLabel,
      }),
    )

    expect(
      document.querySelector('[data-slot="editor-left-pane"]'),
    ).toHaveAttribute('data-state', 'closed')
    expect(
      document.querySelector('[data-slot="editor-right-pane"]'),
    ).toHaveAttribute('data-state', 'closed')
    expect(
      document.querySelector('[data-slot="chord-sheet-metadata-aside"]'),
    ).toHaveAttribute('inert')
    expect(
      screen.queryByRole('complementary', {
        name: CHORD_SHEET_COPY.chordToolsAriaLabel,
      }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('complementary', {
        name: CHORD_SHEET_COPY.metadataPanelAriaLabel,
      }),
    ).not.toBeInTheDocument()

    // Collapsed metadata HUD reflects entered Tempo (112 BPM) and passes jest-axe
    const hud = document.querySelector(
      '[data-slot="editor-metadata-hud"]',
    ) as HTMLElement
    expect(within(hud).getByText('112 BPM')).toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()

    // Submitting with blank Nombre while right panel is collapsed auto-expands right panel & focuses Nombre!
    await user.type(screen.getByRole('textbox', { name: /Contenido/ }), 'Solo letra')
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.createSubmit }),
    )

    expect(
      document.querySelector('[data-slot="editor-right-pane"]'),
    ).toHaveAttribute('data-state', 'open')
    expect(
      screen.getByRole('complementary', {
        name: CHORD_SHEET_COPY.metadataPanelAriaLabel,
      }),
    ).toBeInTheDocument()
    const reopenedName = await screen.findByLabelText(/Nombre/)
    expect(
      await screen.findByText(CHORD_SHEET_COPY.validation.nameRequired),
    ).toBeInTheDocument()
    // Entered Tempo survived the collapse/expand cycle cleanly via Controller
    expect(screen.getByLabelText(/Tempo/)).toHaveValue('112')
    await waitFor(() => expect(reopenedName).toHaveFocus())
    unmount()

    // Verify lg (1024-1279px) initial adaptation before any manual toggle
    usePreferencesStore.setState({ ...DEFAULT_PREFERENCES })
    mockViewport('lg')

    const createLg = renderForm({ mode: 'create' })
    expect(
      screen.queryByRole('complementary', {
        name: CHORD_SHEET_COPY.chordToolsAriaLabel,
      }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('complementary', {
        name: CHORD_SHEET_COPY.metadataPanelAriaLabel,
      }),
    ).toBeInTheDocument()
    createLg.unmount()

    const editLg = renderForm({
      mode: 'edit',
      defaultValues: {
        name: 'Edit en lg',
        instrument: 'guitar',
        key: 'C',
        tempo: '100',
        capo: '0',
        content: '[C] [G]',
      },
    })
    expect(
      screen.getByRole('complementary', {
        name: CHORD_SHEET_COPY.chordToolsAriaLabel,
      }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('complementary', {
        name: CHORD_SHEET_COPY.metadataPanelAriaLabel,
      }),
    ).not.toBeInTheDocument()
    editLg.unmount()
  })

  it('AC-14/AC-19/EC-38 mobile < lg dual-Sheet flow: left chords multi-insert + caret restore, validation auto-opens right metadata Sheet & focuses Nombre, preserves values across close, and passes jest-axe', async () => {
    const user = userEvent.setup()
    mockViewport('mobile')
    const { container, onSubmit } = renderForm()

    // Neither desktop aside is mounted on mobile
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()

    // Open left chords Sheet (side="left"), insert C7 while staying open, press Escape → focus returns to Contenido
    await user.click(
      document.querySelector(
        '[data-slot="toggle-chords-panel"]',
      ) as HTMLElement,
    )
    const chordsDialog = await screen.findByRole('dialog')
    expect(chordsDialog).toHaveAttribute('data-side', 'left')

    await user.click(
      within(chordsDialog).getByRole('button', { name: 'Insertar acorde C7' }),
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(await screen.findByText('Acorde C7 insertado.')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    const contentInput = screen.getByRole('textbox', {
      name: /Contenido/,
    }) as HTMLTextAreaElement
    expect(contentInput).toHaveFocus()
    expect(contentInput.value).toBe('[C7] ')

    // Attempt submit with blank Nombre on mobile → right Metadata Sheet (side="right") opens automatically & focuses Nombre!
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.createSubmit }),
    )
    const metadataDialog = await screen.findByRole('dialog')
    expect(metadataDialog).toHaveAttribute('data-side', 'right')
    const mobileNameInput = within(metadataDialog).getByLabelText(/Nombre/)
    await waitFor(() => expect(mobileNameInput).toHaveFocus())
    expect(
      within(metadataDialog).getByText(CHORD_SHEET_COPY.validation.nameRequired),
    ).toBeInTheDocument()

    // Fill Nombre inside right Sheet, close Sheet, then submit → updated Nombre is persisted!
    await user.type(mobileNameInput, 'Creada en móvil')
    await user.keyboard('{Escape}')
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )

    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.createSubmit }),
    )
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      name: 'Creada en móvil',
      content: '[C7] ',
    })
  })

  it('FR-24 / AC-20..AC-22 (v1.5.0): quick sections, Write/Read switch with disabled sidebar insert, visual transposition syncing sidebar & hiding FR-9 banner, hovercard + click modal synced voicing, and confirmed ApplyTranspositionDialog', async () => {
    const user = userEvent.setup()
    const { container } = renderForm({
      mode: 'edit',
      defaultValues: {
        name: 'Canción en Mi menor',
        instrument: 'guitar',
        key: 'Em',
        tempo: '120',
        capo: '0',
        content: '[Em]Me quieren agitar\n[G]   [C13b9]',
      },
    })

    // Save button starts disabled in Edit (!isDirty)
    const saveButton = screen.getByRole('button', {
      name: CHORD_SHEET_COPY.editSubmit,
    })
    expect(saveButton).toBeDisabled()

    // Quick section in Edit before touching cursor appends cleanly at end (EC-41) and marks isDirty
    await user.click(
      screen.getByRole('button', { name: 'Insertar sección Coro' }),
    )
    const textarea = screen.getByRole('textbox', { name: /Contenido/ }) as HTMLTextAreaElement
    expect(textarea.value).toBe('[Em]Me quieren agitar\n[G]   [C13b9]\n\n[Coro]\n')
    expect(saveButton).toBeEnabled()

    // Switch to Read mode: disables "+ Insertar" in left sidebar, preserves value via Controller
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewReadLabel,
      }),
    )
    expect(
      screen.getByText(CHORD_SHEET_COPY.readModeInsertDisabledHint),
    ).toBeInTheDocument()
    const leftAside = screen.getByRole('complementary', {
      name: CHORD_SHEET_COPY.chordToolsAriaLabel,
    })
    expect(
      within(leftAside).getByRole('button', { name: 'Insertar acorde Em' }),
    ).toBeDisabled()

    // Visual transpose +2 semitones: updates reader & temporarily syncs left sidebar ("Vista transpuesta (+2 st)")
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    expect(screen.getByText('+2 st')).toBeInTheDocument()
    expect(
      document.querySelector('[data-slot="transpose-key-preview"]'),
    ).toHaveTextContent('EmF#m')
    expect(
      within(leftAside).getByText('Vista transpuesta (+2 st)'),
    ).toBeInTheDocument()
    expect(
      within(leftAside).getByRole('heading', { name: /^A$/ }),
    ).toBeInTheDocument()

    // Hover transposed chord "A" (original "G") → shows non-blocking hovercard with Original: G, Escape dismisses (WCAG 1.4.13)
    const readerABtn = screen.getByRole('button', {
      name: CHORD_SHEET_COPY.readerChordAriaLabel('A'),
    })
    fireEvent.pointerEnter(readerABtn, { pointerType: 'mouse' })
    const hoverCard = screen.getByRole('tooltip')
    expect(hoverCard).toHaveAttribute('data-chord', 'A')
    expect(within(hoverCard).getByText('Original: G')).toBeInTheDocument()
    fireEvent.keyDown(
      screen.getByRole('region', { name: CHORD_SHEET_COPY.readerAriaLabel }),
      { key: 'Escape' },
    )
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    // Click transposed chord "A" → opens centered Dialog modal, cycle voicing 1/3 -> 2/3, verify sidebar syncs!
    await user.click(readerABtn)
    const modal = await screen.findByRole('dialog')
    expect(within(modal).getByText('Original: G')).toBeInTheDocument()
    await user.click(
      within(modal).getByRole('button', { name: 'Siguiente posición de A' }),
    )
    expect(within(modal).getByText('2/3')).toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
    await user.keyboard('{Escape}')
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )

    // Left sidebar card for "A" now reflects synced voicing 2/3!
    const sidebarACard = within(leftAside)
      .getByRole('heading', { name: /^A$/ })
      .closest('article[data-slot="chord-diagram-card"]')
    expect(sidebarACard).not.toBeNull()
    expect(within(sidebarACard as HTMLElement).getByText('2/3')).toBeInTheDocument()

    // Click exotic chord D13b9 (transposed from C13b9) → shows calm "Diagrama no disponible" fallback (EC-33/EC-46)
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.readerChordAriaLabel('D13b9'),
      }),
    )
    const exoticModal = await screen.findByRole('dialog')
    expect(
      within(exoticModal).getByText(CHORD_SHEET_COPY.diagramUnavailable),
    ).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )

    // Switch back to Write and return to Read → +2 offset persists while underlying content stays Em / G
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewWriteLabel,
      }),
    )
    expect(screen.getByText('Lectura: +2 st')).toBeInTheDocument()
    expect((screen.getByRole('textbox', { name: /Contenido/ }) as HTMLTextAreaElement).value).toContain(
      '[Em]Me quieren agitar',
    )

    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewReadLabel,
      }),
    )
    expect(screen.getByText('+2 st')).toBeInTheDocument()

    // Apply transposition via AlertDialog → rewrites content, updates Tonalidad Em -> F#m, resets to 0
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.transposeApplyLabel,
      }),
    )
    const applyDialog = await screen.findByRole('alertdialog')
    expect(
      within(applyDialog).getByText(
        'La tonalidad también se actualizará de Em a F#m.',
      ),
    ).toBeInTheDocument()
    await user.click(
      within(applyDialog).getByRole('button', {
        name: CHORD_SHEET_COPY.transposeApplyConfirmAction,
      }),
    )

    expect(
      await screen.findByText(
        CHORD_SHEET_COPY.toastTranspositionApplied('+2'),
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('0 st')).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewWriteLabel,
      }),
    )
    expect((screen.getByRole('textbox', { name: /Contenido/ }) as HTMLTextAreaElement).value).toBe(
      '[F#m]Me quieren agitar\n[A]   [D13b9]\n\n[Coro]\n',
    )
    expect(screen.getByLabelText('Tonalidad')).toHaveTextContent('F#m')
  })

  it('FR-24 / EC-42 / EC-45: auto-switches to Write on blank content validation error, hides FR-9 banner during visual transposition, and prompts Aplicar y guardar vs Guardar tono original on submit', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm()

    await user.type(screen.getByLabelText(/Nombre/), 'Tema Transpuesto')

    // Switch to Read while content is blank and submit → auto-switches back to Write & focuses Textarea (EC-42)
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewReadLabel,
      }),
    )
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.createSubmit }),
    )
    expect(
      await screen.findByText(CHORD_SHEET_COPY.validation.contentRequired),
    ).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /Contenido/ })).toBeInTheDocument()

    // Enter chords in Em (Tonalidad unset) → FR-9 banner suggests Em
    fireEvent.change(screen.getByRole('textbox', { name: /Contenido/ }), {
      target: { value: '[Em]   [Bm]   [Am]   [Em]\nLetra de prueba' },
    })
    expect(
      await screen.findByText('Tonalidad detectada: Em'),
    ).toBeInTheDocument()

    // Switch to Read and preview +2 semitones → FR-9 banner hides to avoid contradicting F#m preview
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewReadLabel,
      }),
    )
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    expect(
      screen.queryByText('Tonalidad detectada: Em'),
    ).not.toBeInTheDocument()

    // Click Save with unapplied +2 → opens 3-action dialog; test Cancel, then Guardar tono original, then Aplicar y guardar
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.createSubmit }),
    )
    const submitDialog = await screen.findByRole('alertdialog')
    expect(
      within(submitDialog).getByText(
        CHORD_SHEET_COPY.transposeSubmitDialogTitle,
      ),
    ).toBeInTheDocument()

    // Cancel returns without submitting
    await user.click(
      within(submitDialog).getByRole('button', { name: CHORD_SHEET_COPY.cancel }),
    )
    await waitFor(() =>
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
    )
    expect(onSubmit).not.toHaveBeenCalled()

    // Submit again → choose "Aplicar y guardar" → chains cleanly into KeyDetectionDialog for F#m!
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.createSubmit }),
    )
    const submitDialog2 = await screen.findByRole('alertdialog')
    await user.click(
      within(submitDialog2).getByRole('button', {
        name: CHORD_SHEET_COPY.transposeSubmitApplyAndSave,
      }),
    )

    const keyDialog = await screen.findByRole('alertdialog')
    expect(
      within(keyDialog).getByText('Tonalidad detectada: F#m'),
    ).toBeInTheDocument()
    await user.click(
      within(keyDialog).getByRole('button', { name: 'Usar F#m y guardar' }),
    )

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      name: 'Tema Transpuesto',
      key: 'F#m',
      content: '[F#m]   [C#m]   [Bm]   [F#m]\nLetra de prueba',
    })
  })

  it('FR-24 / EC-41 / EC-45: supports Guardar tono original on pending transposition submit and shows limit toast when section insertion exceeds 50k chars', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm({
      defaultValues: {
        name: 'Tono Original',
        instrument: 'guitar',
        key: 'Em',
        tempo: '',
        capo: '0',
        content: '[Em]   [G]\nLetra',
      },
    })

    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewReadLabel,
      }),
    )
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.createSubmit }),
    )

    const submitDialog = await screen.findByRole('alertdialog')
    await user.click(
      within(submitDialog).getByRole('button', {
        name: CHORD_SHEET_COPY.transposeSubmitKeepOriginal,
      }),
    )

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      name: 'Tono Original',
      key: 'Em',
      content: '[Em]   [G]\nLetra',
    })

    // Return to Write, fill near 50,000 chars, and attempt inserting a section → limit toast
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewWriteLabel,
      }),
    )
    fireEvent.change(screen.getByRole('textbox', { name: /Contenido/ }), {
      target: { value: 'a'.repeat(49_998) },
    })
    await user.click(
      screen.getByRole('button', { name: 'Insertar sección Outro' }),
    )
    expect(
      await screen.findByText(CHORD_SHEET_COPY.toastContentLimitReached),
    ).toBeInTheDocument()
  })

  it('FR-24 / Spec 006 FR-7: scales Read-mode typography via shared Detail store without dirtying the form or altering Write mode', async () => {
    const user = userEvent.setup()
    renderForm({
      mode: 'edit',
      defaultValues: {
        name: 'Canción en Lectura',
        instrument: 'guitar',
        key: 'Em',
        tempo: '120',
        capo: '0',
        content: '[Em]Me quieren agi[Bm]tar',
      },
    })

    const saveButton = screen.getByRole('button', {
      name: CHORD_SHEET_COPY.editSubmit,
    })
    expect(saveButton).toBeDisabled()
    expect(
      screen.queryByRole('group', {
        name: CHORD_SHEET_COPY.detailFontScaleGroupLabel,
      }),
    ).not.toBeInTheDocument()

    // Switch to Read mode -> shared font scale controls appear at 100%
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewReadLabel,
      }),
    )
    const increaseBtn = screen.getByRole('button', {
      name: CHORD_SHEET_COPY.detailFontScaleIncrease,
    })
    const resetBtn = screen.getByRole('button', {
      name: CHORD_SHEET_COPY.detailFontScaleReset,
    })
    const reader = screen.getByRole('region', {
      name: CHORD_SHEET_COPY.readerAriaLabel,
    })

    expect(resetBtn).toHaveTextContent('100%')
    expect(reader).toHaveAttribute('data-font-scale', 'md')

    // Bump to lg (119%) and xl (138%) -> persists in shared store & keeps form clean (!isDirty)
    await user.click(increaseBtn)
    expect(resetBtn).toHaveTextContent('119%')
    expect(reader).toHaveAttribute('data-font-scale', 'lg')

    await user.click(increaseBtn)
    expect(resetBtn).toHaveTextContent('138%')
    expect(increaseBtn).toBeDisabled()
    expect(reader).toHaveAttribute('data-font-scale', 'xl')
    expect(usePreferencesStore.getState().readerFontScale).toBe('xl')
    expect(saveButton).toBeDisabled()

    // Return to Write mode -> font scale controls hidden, form still clean
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewWriteLabel,
      }),
    )
    expect(
      screen.queryByRole('group', {
        name: CHORD_SHEET_COPY.detailFontScaleGroupLabel,
      }),
    ).not.toBeInTheDocument()
    expect(saveButton).toBeDisabled()

    // Switch back to Read -> 138% preserved; reset returns to 100% without dirtying
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewReadLabel,
      }),
    )
    expect(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.detailFontScaleReset,
      }),
    ).toHaveTextContent('138%')
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.detailFontScaleReset,
      }),
    )
    expect(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.detailFontScaleReset,
      }),
    ).toHaveTextContent('100%')
    expect(usePreferencesStore.getState().readerFontScale).toBe('md')
    expect(saveButton).toBeDisabled()
  })

  it('Spec 008 FR-3/FR-4/FR-5: handles Guitar→Piano Capo conversion dialog (Cancel, Keep, Transpose + key update, 50k guard) and hides Capotraste for Piano', async () => {
    const user = userEvent.setup()
    const { onSubmit, container } = renderForm({
      defaultValues: {
        name: 'Canción con Capo 7',
        instrument: 'guitar',
        key: 'Am',
        tempo: '100',
        capo: '7',
        content: '[Verso]\n[Am]   [G]\nLetra',
      },
    })

    // Helper to choose Instrumento original in right metadata panel
    const selectInstrument = async (label: 'Guitarra' | 'Piano') => {
      await user.click(
        screen.getByRole('combobox', { name: CHORD_SHEET_COPY.fieldInstrument }),
      )
      await user.click(await screen.findByRole('option', { name: label }))
    }

    // 1) Switch Guitar (capo 7, [Am]) -> Piano opens GuitarToPianoCapoDialog with dynamic example [Am] → [Em]
    await selectInstrument('Piano')
    const dialog = await screen.findByRole('alertdialog')
    expect(
      within(dialog).getByText(CHORD_SHEET_COPY.capoConversionTitle),
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText(/\[Am\] → \[Em\]/),
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText(
        CHORD_SHEET_COPY.capoConversionKeyNote('Am', 'Em'),
      ),
    ).toBeInTheDocument()

    // Cancel keeps Guitar, capo 7, [Am], and key Am unchanged
    await user.click(
      within(dialog).getByRole('button', { name: CHORD_SHEET_COPY.cancel }),
    )
    await waitFor(() =>
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
    )
    expect(
      screen.getByRole('combobox', { name: CHORD_SHEET_COPY.fieldInstrument }),
    ).toHaveTextContent('Guitarra')
    expect(
      screen.getByRole('combobox', { name: CHORD_SHEET_COPY.fieldCapo }),
    ).toHaveTextContent('Traste 7')

    // 2) Re-select Piano and choose "Mantener acordes originales"
    await selectInstrument('Piano')
    const dialog2 = await screen.findByRole('alertdialog')
    await user.click(
      within(dialog2).getByRole('button', {
        name: CHORD_SHEET_COPY.capoConversionKeepAction,
      }),
    )
    expect(
      await screen.findByText(CHORD_SHEET_COPY.toastSwitchedToPianoKept),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('combobox', { name: CHORD_SHEET_COPY.fieldCapo }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByText(CHORD_SHEET_COPY.metadataPanelSubtitlePiano),
    ).toBeInTheDocument()
    expect(
      (screen.getByRole('textbox', { name: /Contenido/ }) as HTMLTextAreaElement)
        .value,
    ).toBe('[Verso]\n[Am]   [G]\nLetra')
    expect(screen.getByLabelText('Tonalidad')).toHaveTextContent('Am')
    expect(
      container.querySelectorAll('[data-slot="piano-chord-diagram"]').length,
    ).toBeGreaterThanOrEqual(2)

    // FR-4: collapsing right metadata panel while Piano is selected shows Piano HUD without Capo badge
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.editorHideMetadataLabel,
      }),
    )
    const pianoHud = container.querySelector(
      '[data-slot="editor-metadata-hud"]',
    ) as HTMLElement
    expect(within(pianoHud).getByText('Piano')).toBeInTheDocument()
    expect(within(pianoHud).queryByText(/Capo/)).not.toBeInTheDocument()
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.editorShowMetadataLabel,
      }),
    )

    // 3) Switch back to Guitarra silently (no dialog), set Capo 7 again, switch to Piano & choose "Transponer acordes"
    await selectInstrument('Guitarra')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    const capoSelect = screen.getByRole('combobox', {
      name: CHORD_SHEET_COPY.fieldCapo,
    })
    expect(capoSelect).toHaveTextContent('Sin capo')
    await user.click(capoSelect)
    await user.click(await screen.findByRole('option', { name: 'Traste 7' }))

    await selectInstrument('Piano')
    const dialog3 = await screen.findByRole('alertdialog')
    await user.click(
      within(dialog3).getByRole('button', {
        name: CHORD_SHEET_COPY.capoConversionTransposeAction,
      }),
    )
    expect(
      await screen.findByText(CHORD_SHEET_COPY.toastCapoTransposedToPiano(7)),
    ).toBeInTheDocument()
    expect(
      (screen.getByRole('textbox', { name: /Contenido/ }) as HTMLTextAreaElement)
        .value,
    ).toBe('[Verso]\n[Em]   [D]\nLetra')
    expect(screen.getByLabelText('Tonalidad')).toHaveTextContent('Em')

    // Submit saves instrument='piano' and capo=0
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.createSubmit }),
    )
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      instrument: 'piano',
      capo: 0,
      key: 'Em',
      content: '[Verso]\n[Em]   [D]\nLetra',
    })

    // 4) Silent bypass for capo === 12 and 0-chord sheets (EC-3) + 50,000-char overflow guard
    await selectInstrument('Guitarra')
    await user.click(
      screen.getByRole('combobox', { name: CHORD_SHEET_COPY.fieldCapo }),
    )
    await user.click(await screen.findByRole('option', { name: 'Traste 12' }))
    await selectInstrument('Piano')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()

    // EC-3: Guitar with capo > 0 and 0 bracketed chords switches to Piano immediately without dialog
    await selectInstrument('Guitarra')
    await user.click(
      screen.getByRole('combobox', { name: CHORD_SHEET_COPY.fieldCapo }),
    )
    await user.click(await screen.findByRole('option', { name: 'Traste 5' }))
    fireEvent.change(screen.getByRole('textbox', { name: /Contenido/ }), {
      target: { value: 'Solo letra sin acordes entre corchetes' },
    })
    await selectInstrument('Piano')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('combobox', { name: CHORD_SHEET_COPY.fieldCapo }),
    ).not.toBeInTheDocument()

    // 50,000-char limit guard when transposing [A] (+1 -> [A#])
    await selectInstrument('Guitarra')
    await user.click(
      screen.getByRole('combobox', { name: CHORD_SHEET_COPY.fieldCapo }),
    )
    await user.click(await screen.findByRole('option', { name: 'Traste 1' }))
    fireEvent.change(screen.getByRole('textbox', { name: /Contenido/ }), {
      target: { value: `${'x'.repeat(49_997)}[A]` },
    })
    await selectInstrument('Piano')
    const overflowDialog = await screen.findByRole('alertdialog')
    await user.click(
      within(overflowDialog).getByRole('button', {
        name: CHORD_SHEET_COPY.capoConversionTransposeAction,
      }),
    )
    expect(
      await screen.findByText(CHORD_SHEET_COPY.toastContentLimitReached),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('combobox', { name: CHORD_SHEET_COPY.fieldInstrument }),
    ).toHaveTextContent('Guitarra')

    expect(await axe(container)).toHaveNoViolations()
  })

  it('Spec 008 FR-6/FR-7/FR-8: Editor Read-mode ReadingInstrumentSwitcher adapts capo, hides FR-9 banner, keeps Aplicar transposición scoped to manual semitones, and resets on returning to Escritura', async () => {
    const user = userEvent.setup()
    const { container } = renderForm({
      defaultValues: {
        name: 'Lectura Multi-Instrumento',
        instrument: 'guitar',
        key: 'none',
        tempo: '',
        capo: '7',
        content: '[Am]   [G]   [C]   [F]\nLetra en la menor',
      },
    })

    // Inline key detection banner suggests Am in Write mode
    expect(
      await screen.findByText('Tonalidad detectada: Am'),
    ).toBeInTheDocument()

    // Switch to Read mode and switch viewing instrument to Piano
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewReadLabel,
      }),
    )
    const switcher = screen.getByRole('group', {
      name: CHORD_SHEET_COPY.viewInstrumentGroupLabel,
    })
    await user.click(within(switcher).getByRole('button', { name: /Piano/ }))

    // Capo adaptation adapts [Am] -> [Em], hides KeyDetectionBanner, shows Piano diagrams & notice
    expect(
      screen.queryByText('Tonalidad detectada: Am'),
    ).not.toBeInTheDocument()
    expect(
      container.querySelector('[data-slot="reader-capo-adapted-badge"]'),
    ).toHaveTextContent('Adaptado al tono real (capo 7)')
    const leftAside = screen.getByRole('complementary', {
      name: CHORD_SHEET_COPY.chordToolsAriaLabel,
    })
    // Library updates immediately to Piano diagrams; switch to "En esta hoja" for the 4 adapted chords
    expect(
      leftAside.querySelectorAll('[data-slot="piano-chord-diagram"]').length,
    ).toBe(24)
    await user.click(
      within(leftAside).getByRole('tab', { name: /En esta hoja/ }),
    )
    expect(
      leftAside.querySelectorAll('[data-slot="piano-chord-diagram"]').length,
    ).toBe(4)
    expect(within(leftAside).getByRole('heading', { name: 'Em' })).toBeInTheDocument()

    // Step manual transposition +2 st -> Aplicar transposición stays scoped strictly to +2 (not +9!)
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    expect(
      container.querySelector('[data-slot="reader-capo-adapted-badge"]'),
    ).toHaveTextContent('Adaptado al tono real (capo 7) · +2 st')

    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeApplyLabel }),
    )
    const applyDialog = await screen.findByRole('alertdialog')
    expect(
      within(applyDialog).getByText(
        CHORD_SHEET_COPY.transposeApplyDialogDescription('+2'),
      ),
    ).toBeInTheDocument()
    await user.click(
      within(applyDialog).getByRole('button', {
        name: CHORD_SHEET_COPY.transposeApplyConfirmAction,
      }),
    )

    // Returning to Escritura resets readViewInstrumentOverride back to Guitarra and shows [Bm] (+2 from [Am])
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewWriteLabel,
      }),
    )
    expect(
      (screen.getByRole('textbox', { name: /Contenido/ }) as HTMLTextAreaElement)
        .value,
    ).toContain('[Bm]   [A]   [D]   [G]')
    expect(
      leftAside.querySelectorAll('[data-slot="guitar-chord-diagram"]').length,
    ).toBe(4)
  })

  it('Spec 011 FR-3 / AC-1 / AC-2: shows live banner in Write & Read modes, wraps in 1 click with focus handoff + safe + Insertar + 8s guarded content-only Undo, and passes jest-axe', async () => {
    const user = userEvent.setup()
    const { container } = renderForm({
      mode: 'edit',
      defaultValues: {
        name: 'Hoja Sin Corchetes',
        instrument: 'guitar',
        key: 'none',
        tempo: '',
        capo: '0',
        content: 'Am       G\nMe quieren agitar\nC       F\nMe incitan a gritar',
      },
    })

    // Banner visible immediately in Write mode with exact count & preview
    const banner = await screen.findByRole('region', {
      name: CHORD_SHEET_COPY.unbracketedBannerRegionAriaLabel,
    })
    expect(
      within(banner).getByText(
        'Detectamos 4 acordes sin corchetes (Am, G, C, F)',
      ),
    ).toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()

    // Switch to Read mode -> banner stays visible and actionable
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewReadLabel,
      }),
    )
    expect(
      screen.getByRole('region', {
        name: CHORD_SHEET_COPY.unbracketedBannerRegionAriaLabel,
      }),
    ).toBeInTheDocument()

    // Click "Ajustar acordes" from Read mode -> wraps chords, enables reader pills, detects key Am, hands focus to reader
    await user.click(
      screen.getByRole('button', { name: 'Ajustar acordes' }),
    )
    expect(
      screen.queryByRole('region', {
        name: CHORD_SHEET_COPY.unbracketedBannerRegionAriaLabel,
      }),
    ).not.toBeInTheDocument()

    const reader = screen.getByRole('region', {
      name: CHORD_SHEET_COPY.readerAriaLabel,
    })
    expect(reader.querySelectorAll('[data-slot="reader-chord-button"]')).toHaveLength(4)
    expect(await screen.findByText('Tonalidad detectada: Am')).toBeInTheDocument()
    await waitFor(() => expect(reader).toHaveFocus())

    // Apply key Am independently, then click "Deshacer" on toast -> reverts ONLY content, leaving key Am intact
    await user.click(screen.getByRole('button', { name: 'Aplicar Am' }))
    expect(screen.getByLabelText('Tonalidad')).toHaveTextContent('Am')

    const undoButton = await screen.findByRole('button', {
      name: CHORD_SHEET_COPY.undoAction,
    })
    fireEvent.click(undoButton)

    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewWriteLabel,
      }),
    )
    const textarea = screen.getByRole('textbox', {
      name: /Contenido/,
    }) as HTMLTextAreaElement
    expect(textarea.value).toBe(
      'Am       G\nMe quieren agitar\nC       F\nMe incitan a gritar',
    )
    // Metadata key stays untouched per CL-4
    expect(screen.getByLabelText('Tonalidad')).toHaveTextContent('Am')

    // Adjust from Write mode -> focuses Textarea at end of content, and manual edit blocks stale Undo
    textarea.focus()
    textarea.setSelectionRange(1, 1)
    fireEvent.select(textarea)

    await user.click(
      await screen.findByRole('button', { name: 'Ajustar acordes' }),
    )
    expect(textarea.value).toBe(
      '[Am]       [G]\nMe quieren agitar\n[C]       [F]\nMe incitan a gritar',
    )
    await waitFor(() => expect(textarea).toHaveFocus())
    expect(textarea.selectionStart).toBe(textarea.value.length)

    // Subsequent + Insertar from library appends cleanly at end instead of splicing mid-chord
    const leftAside = screen.getByRole('complementary', {
      name: CHORD_SHEET_COPY.chordToolsAriaLabel,
    })
    await user.click(
      within(leftAside).getByRole('tab', {
        name: CHORD_SHEET_COPY.chordLibraryTabLabel,
      }),
    )
    await user.click(
      within(leftAside).getByRole('button', {
        name: CHORD_SHEET_COPY.insertChordAriaLabel('C'),
      }),
    )
    expect(textarea.value).toContain('[Am]       [G]')
    expect(textarea.value.endsWith('[C] ')).toBe(true)

    // Stale Undo refuses to clobber manual/library edits after adjustment
    const staleUndo = await screen.findByRole('button', {
      name: CHORD_SHEET_COPY.undoAction,
    })
    fireEvent.click(staleUndo)
    expect(
      await screen.findByText(CHORD_SHEET_COPY.toastUnbracketedUndoUnavailable),
    ).toBeInTheDocument()
    expect(textarea.value.endsWith('[C] ')).toBe(true)
  })

  it('Spec 011 FR-4 / AC-3: self-resetting smart Ignorar announces sr-only status, stays quiet on lyric edits & Edit saves without wrap, and re-arms after dropping to 0 under StrictMode', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn<OnSubmitHandler>()
    const router = createMemoryRouter(
      [
        {
          path: '/form',
          element: (
            <StrictMode>
              <ChordSheetForm
                mode="edit"
                defaultValues={{
                  name: 'Smart Ignore',
                  instrument: 'guitar',
                  key: 'Am',
                  tempo: '',
                  capo: '0',
                  content: 'Am   G\nPrimera letra',
                }}
                cancelTo="/chord-sheets"
                isSubmitting={false}
                onSubmit={onSubmit}
              />
            </StrictMode>
          ),
        },
        { path: '/chord-sheets', element: <div>Listado</div> },
      ],
      { initialEntries: ['/form'] },
    )
    render(
      <>
        <Toaster />
        <RouterProvider router={router} />
      </>,
    )

    const textarea = screen.getByRole('textbox', {
      name: /Contenido/,
    }) as HTMLTextAreaElement
    const banner = await screen.findByRole('region', {
      name: CHORD_SHEET_COPY.unbracketedBannerRegionAriaLabel,
    })
    await user.click(within(banner).getByRole('button', { name: 'Ignorar' }))

    expect(
      screen.queryByRole('region', {
        name: CHORD_SHEET_COPY.unbracketedBannerRegionAriaLabel,
      }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByText(CHORD_SHEET_COPY.unbracketedIgnoredAnnouncement),
    ).toBeInTheDocument()
    await waitFor(() => expect(textarea).toHaveFocus())

    // Editing unrelated lyrics keeps banner dismissed and allows saving without dialog
    fireEvent.change(textarea, {
      target: { value: 'Am   G\nPrimera letra modificada' },
    })
    expect(
      screen.queryByRole('region', {
        name: CHORD_SHEET_COPY.unbracketedBannerRegionAriaLabel,
      }),
    ).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.editSubmit }),
    )
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    // Preserves Ignorar after Edit save when appliedWrap === false (C2-4 / EC-13)
    expect(
      screen.queryByRole('region', {
        name: CHORD_SHEET_COPY.unbracketedBannerRegionAriaLabel,
      }),
    ).not.toBeInTheDocument()

    // Manually fixing all chords to 0 resets dismissal automatically (<StrictMode>-safe)
    fireEvent.change(textarea, {
      target: { value: '[Am]   [G]\nPrimera letra modificada' },
    })
    await waitFor(() =>
      expect(textarea.value).toBe('[Am]   [G]\nPrimera letra modificada'),
    )

    // Pasting Am G again later re-shows the banner!
    fireEvent.change(textarea, {
      target: { value: '[Am]   [G]\nPrimera letra\nAm   G\nSegunda estrofa' },
    })
    expect(
      await screen.findByRole('region', {
        name: CHORD_SHEET_COPY.unbracketedBannerRegionAriaLabel,
      }),
    ).toBeInTheDocument()
  })

  it('Spec 011 FR-5 / AC-4 / AC-5: atomic 3-stage submit chain cancels cleanly with zero form mutation on Stage 2/3 cancel and commits atomically on accept', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm({
      mode: 'create',
      defaultValues: {
        name: 'Cadena Atómica',
        instrument: 'guitar',
        key: 'none',
        tempo: '',
        capo: '0',
        content: '[Am]   [G]\nVerso 1\nC   F\nVerso 2',
      },
    })

    // Set +2 st visual transposition in Read mode (activeSubmitTransposeSemitones = 2)
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewReadLabel,
      }),
    )
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )

    // Submit -> Stage 1 (Unbracketed) -> Accept -> Stage 2 (Transposition) -> Accept -> Stage 3 (Key Bm) -> CANCEL!
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.createSubmit }),
    )
    const stage1 = await screen.findByRole('alertdialog')
    expect(
      within(stage1).getByText(CHORD_SHEET_COPY.unbracketedDialogTitle),
    ).toBeInTheDocument()
    await user.click(
      within(stage1).getByRole('button', {
        name: CHORD_SHEET_COPY.unbracketedDialogAccept,
      }),
    )

    const stage2 = await screen.findByRole('alertdialog')
    expect(
      within(stage2).getByText(CHORD_SHEET_COPY.transposeSubmitDialogTitle),
    ).toBeInTheDocument()
    await user.click(
      within(stage2).getByRole('button', {
        name: CHORD_SHEET_COPY.transposeSubmitApplyAndSave,
      }),
    )

    const stage3 = await screen.findByRole('alertdialog')
    expect(
      within(stage3).getByText('Tonalidad detectada: Bm'),
    ).toBeInTheDocument()
    await user.click(
      within(stage3).getByRole('button', { name: CHORD_SHEET_COPY.cancel }),
    )
    await waitFor(() =>
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
    )

    // ZERO form mutations occurred because user cancelled at Stage 3!
    expect(onSubmit).not.toHaveBeenCalled()
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewWriteLabel,
      }),
    )
    expect(
      (screen.getByRole('textbox', { name: /Contenido/ }) as HTMLTextAreaElement)
        .value,
    ).toBe('[Am]   [G]\nVerso 1\nC   F\nVerso 2')
    expect(screen.getByLabelText('Tonalidad')).toHaveTextContent('Sin tonalidad')

    // Submit again and accept all 3 stages -> commits wrapped + transposed + detected key Bm!
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.createSubmit }),
    )
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: CHORD_SHEET_COPY.unbracketedDialogAccept,
      }),
    )
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: CHORD_SHEET_COPY.transposeSubmitApplyAndSave,
      }),
    )
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: CHORD_SHEET_COPY.keyDialogAccept('Bm'),
      }),
    )

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      name: 'Cadena Atómica',
      key: 'Bm',
      content: '[Bm]   [A]\nVerso 1\n[D]   [G]\nVerso 2',
    })
  })

  it('Spec 011 EC-11 & C5-1: hides banner when >50k chars, blocks wrap exceeding 50k chars, skips stale inactive transposition on submit, and supports Guardar sin ajustar', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm({
      mode: 'create',
      defaultValues: {
        name: 'Límite y Transposición Inactiva',
        instrument: 'guitar',
        key: 'Am',
        tempo: '',
        capo: '0',
        content: '[C]\nLetra',
      },
    })

    // Set +2 st in Read mode while [C] exists, then delete [C] leaving only unbracketed Am G
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewReadLabel,
      }),
    )
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewWriteLabel,
      }),
    )

    const textarea = screen.getByRole('textbox', {
      name: /Contenido/,
    }) as HTMLTextAreaElement

    // Over 50,000 chars -> banner hides
    fireEvent.change(textarea, {
      target: { value: `${'x'.repeat(50_005)}\nAm   G` },
    })
    expect(
      screen.queryByRole('region', {
        name: CHORD_SHEET_COPY.unbracketedBannerRegionAriaLabel,
      }),
    ).not.toBeInTheDocument()

    // 49,999 chars + unbracketed Am (wrapping would reach 50,001) -> shows limit toast without truncating
    const nearLimit = `${'x'.repeat(49_996)}\nAm`
    fireEvent.change(textarea, { target: { value: nearLimit } })
    await user.click(
      await screen.findByRole('button', { name: 'Ajustar acorde' }),
    )
    expect(
      await screen.findByText(CHORD_SHEET_COPY.toastContentLimitReached),
    ).toBeInTheDocument()
    expect(textarea.value).toBe(nearLimit)

    // Now replace with Am G (no bracketed chords -> stale +2 st is inactive, must NOT deadlock!)
    fireEvent.change(textarea, { target: { value: 'Am   G\nVerso limpio' } })
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.createSubmit }),
    )
    const dialog = await screen.findByRole('alertdialog')
    await user.click(
      within(dialog).getByRole('button', {
        name: CHORD_SHEET_COPY.unbracketedDialogAccept,
      }),
    )

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      content: '[Am]   [G]\nVerso limpio',
    })
  })

  it('Spec 011 FR-5 / EC-16: supports Guardar sin ajustar end-to-end and yields UnbracketedChordsDialog cleanly to UnsavedChangesDialog when navigation is blocked', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn<OnSubmitHandler>()
    const router = createMemoryRouter(
      [
        {
          path: '/form',
          element: (
            <ChordSheetForm
              mode="create"
              defaultValues={{
                name: 'Sin Ajustar',
                instrument: 'guitar',
                key: 'Am',
                tempo: '',
                capo: '0',
                content: 'Am   G\nVerso original',
              }}
              cancelTo="/chord-sheets"
              isSubmitting={false}
              onSubmit={onSubmit}
            />
          ),
        },
        { path: '/chord-sheets', element: <div>Listado</div> },
      ],
      { initialEntries: ['/form'] },
    )
    render(
      <>
        <Toaster />
        <RouterProvider router={router} />
      </>,
    )

    // Make form dirty so useUnsavedChanges blocks navigation
    const textarea = screen.getByRole('textbox', { name: /Contenido/ })
    fireEvent.change(textarea, {
      target: { value: 'Am   G\nVerso original editado' },
    })

    // Open UnbracketedChordsDialog, then trigger navigation -> yields cleanly to UnsavedChangesDialog (never 2 alertdialogs!)
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.createSubmit }),
    )
    expect(
      await screen.findByRole('alertdialog', {
        name: CHORD_SHEET_COPY.unbracketedDialogTitle,
      }),
    ).toBeInTheDocument()

    void router.navigate('/chord-sheets')
    await waitFor(() => {
      const dialogs = screen.getAllByRole('alertdialog')
      expect(dialogs).toHaveLength(1)
      expect(
        within(dialogs[0]).getByText(CHORD_SHEET_COPY.unsavedDialogTitle),
      ).toBeInTheDocument()
    })

    // Stay in editor -> UnbracketedChordsDialog returns; choose "Guardar sin ajustar" -> submits verbatim unbracketed content
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.unsavedStay }),
    )
    const unbracketedDialog = await screen.findByRole('alertdialog', {
      name: CHORD_SHEET_COPY.unbracketedDialogTitle,
    })
    await user.click(
      within(unbracketedDialog).getByRole('button', {
        name: CHORD_SHEET_COPY.unbracketedDialogDecline,
      }),
    )

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      name: 'Sin Ajustar',
      content: 'Am   G\nVerso original editado',
    })
  })

  it('disables "+ Insertar" in "En esta hoja" during active visual transposition in Write mode, stops audio & resets Read instrument override on invalid content, closes mobile Metadata Sheet to focus invalid content, and canonicalizes Bb/A# vs G/B voicings', async () => {
    const user = userEvent.setup()
    const stopSpy = vi.spyOn(chordAudio, 'stopChordAudio')

    // 1. Desktop: active visual transposition disables "+ Insertar" in "En esta hoja" even in Write mode, while Library remains enabled
    const desktop = renderForm({
      mode: 'create',
      defaultValues: {
        name: 'Transpuesta',
        instrument: 'guitar',
        key: 'Am',
        tempo: '',
        capo: '0',
        content: '[Bb]   [A#]   [G]   [G/B]',
      },
    })

    const sidebar = screen.getByRole('complementary', {
      name: CHORD_SHEET_COPY.chordToolsAriaLabel,
    })

    // Switch to "En esta hoja" tab (create mode starts on Biblioteca) and verify Bb/A# vs G/B voicing sync
    await user.click(within(sidebar).getByRole('tab', { name: /En esta hoja/ }))
    const bbCard = within(sidebar)
      .getByRole('heading', { name: /^Bb$/ })
      .closest('[data-slot="chord-diagram-card"]') as HTMLElement
    const gCard = within(sidebar)
      .getByRole('heading', { name: /^G$/ })
      .closest('[data-slot="chord-diagram-card"]') as HTMLElement
    const gbCard = within(sidebar)
      .getByRole('heading', { name: /^G\/B$/ })
      .closest('[data-slot="chord-diagram-card"]') as HTMLElement
    await user.click(
      within(bbCard).getByRole('button', { name: 'Siguiente posición de Bb' }),
    )
    expect(within(bbCard).getByText('2/2')).toBeInTheDocument()
    await user.click(
      within(gCard).getByRole('button', { name: 'Siguiente posición de G' }),
    )
    expect(within(gCard).getByText('2/3')).toBeInTheDocument()
    expect(within(gbCard).getByText('1/3')).toBeInTheDocument()

    // Switch to Read, transpose +2 st & switch read view instrument to Piano
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewReadLabel,
      }),
    )
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.transposeUpLabel }),
    )
    const switcher = screen.getByRole('group', {
      name: CHORD_SHEET_COPY.viewInstrumentGroupLabel,
    })
    await user.click(within(switcher).getByRole('button', { name: /Piano/ }))
    expect(
      within(switcher).getByRole('button', { name: /Piano/ }),
    ).toHaveAttribute('aria-pressed', 'true')

    // Return to Write mode while +2 st is active -> "En esta hoja" "+ Insertar" is disabled with hint, while Library "+ Insertar" stays enabled!
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewWriteLabel,
      }),
    )
    expect(
      within(sidebar).getByText(CHORD_SHEET_COPY.transposeInsertDisabledHint),
    ).toBeInTheDocument()
    expect(
      within(sidebar).getByRole('button', { name: 'Insertar acorde C' }),
    ).toBeDisabled()

    await user.click(
      within(sidebar).getByRole('tab', {
        name: CHORD_SHEET_COPY.chordLibraryTabLabel,
      }),
    )
    expect(
      within(sidebar).getByRole('button', { name: 'Insertar acorde C' }),
    ).toBeEnabled()

    // Clear content, switch to Read with Piano override, then submit -> stops audio, switches to Write, and resets Read override back to Guitar!
    const textarea = screen.getByRole('textbox', { name: /Contenido/ })
    fireEvent.change(textarea, { target: { value: '   ' } })
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewReadLabel,
      }),
    )
    stopSpy.mockClear()
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.createSubmit }),
    )
    expect(stopSpy).toHaveBeenCalled()
    expect(
      await screen.findByText(CHORD_SHEET_COPY.validation.contentRequired),
    ).toBeInTheDocument()
    // Re-enter Read after adding a chord -> instrument override was reset back to Guitarra
    fireEvent.change(screen.getByRole('textbox', { name: /Contenido/ }), {
      target: { value: '[C]' },
    })
    await user.click(
      screen.getByRole('button', {
        name: CHORD_SHEET_COPY.contentViewReadLabel,
      }),
    )
    const resetSwitcher = screen.getByRole('group', {
      name: CHORD_SHEET_COPY.viewInstrumentGroupLabel,
    })
    expect(
      within(resetSwitcher).getByRole('button', { name: /Guitarra/ }),
    ).toHaveAttribute('aria-pressed', 'true')
    desktop.unmount()
    stopSpy.mockRestore()

    // 2. Mobile < lg: invalid content while Metadata Sheet is open closes Metadata Sheet & focuses Textarea!
    mockViewport('mobile')
    renderForm({
      mode: 'create',
      defaultValues: {
        name: 'Hoja Móvil',
        instrument: 'guitar',
        key: 'none',
        tempo: '',
        capo: '0',
        content: '',
      },
    })

    await user.click(
      document.querySelector(
        '[data-slot="toggle-metadata-panel"]',
      ) as HTMLElement,
    )
    expect(await screen.findByRole('dialog')).toHaveAttribute(
      'data-side',
      'right',
    )

    // Submit form directly (e.g., pressing Enter inside Nombre while Metadata Sheet is open and Contenido is blank)
    const mobileName = within(screen.getByRole('dialog')).getByLabelText(
      /Nombre/,
    )
    await user.type(mobileName, '{Enter}')

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: /Contenido/ })).toHaveFocus()
    })
  })
})
