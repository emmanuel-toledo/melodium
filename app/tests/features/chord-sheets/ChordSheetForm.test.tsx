import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ChordSheetForm,
  type ChordSheetFormSubmitHelpers,
} from '@/features/chord-sheets/components/ChordSheetForm'
import type { CreateChordSheetInput } from '@/features/chord-sheets/interfaces/chordSheet.interface'
import type { ChordSheetFormValues } from '@/features/chord-sheets/types/chordSheet.form.type'
import { CHORD_SHEET_COPY } from '@/features/chord-sheets/utils/chordSheetConstants'
import { useSessionStore } from '@/shared/stores/session.store'

type OnSubmitHandler = (
  input: CreateChordSheetInput,
  values: ChordSheetFormValues,
  helpers: ChordSheetFormSubmitHelpers,
) => void | Promise<void>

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
  return { ...render(<RouterProvider router={router} />), onSubmit }
}

describe('ChordSheetForm', () => {
  beforeEach(() => {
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
    await user.type(screen.getByLabelText(/Contenido/), 'Solo letra normal')
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.createSubmit }),
    )

    expect(
      await screen.findByText(CHORD_SHEET_COPY.validation.tempoInvalid),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/Tempo/)).toHaveFocus()
  })

  it('FR-9 inline key detection: applies detected key, supports ignoring without dirtying, and auto-resets when detected key changes', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm()

    const contentInput = screen.getByLabelText(/Contenido/)
    fireEvent.change(contentInput, {
      target: { value: 'Am   G   C   F\nLetra en la menor' },
    })

    expect(await screen.findByText('Tonalidad detectada: Am')).toBeInTheDocument()

    // Ignore Am → banner hides, then shift chords to G → new banner surfaces automatically
    await user.click(screen.getByRole('button', { name: 'Ignorar' }))
    expect(screen.queryByText('Tonalidad detectada: Am')).not.toBeInTheDocument()

    fireEvent.change(contentInput, {
      target: { value: 'G   D   Em   C\nLetra en sol mayor' },
    })
    expect(await screen.findByText('Tonalidad detectada: G')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Aplicar G' }))
    expect(screen.queryByText('Tonalidad detectada: G')).not.toBeInTheDocument()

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
    fireEvent.change(screen.getByLabelText(/Contenido/), {
      target: { value: '   Am   Dm   E7   Am\nCon espacios al inicio' },
    })

    // First submit opens KeyDetectionDialog
    await user.click(
      screen.getByRole('button', { name: CHORD_SHEET_COPY.createSubmit }),
    )
    expect(
      await screen.findByRole('alertdialog'),
    ).toBeInTheDocument()

    // Cancel returns without submitting
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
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
      content: '   Am   Dm   E7   Am\nCon espacios al inicio',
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
        content: 'G   D   Em   C\nCapo 2 en formas de G',
      },
    })

    // Capo-independent inline suggestion shows G (not A)
    expect(await screen.findByText('Tonalidad detectada: G')).toBeInTheDocument()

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

    const contentInput = screen.getByLabelText(/Contenido/)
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
  })
})
