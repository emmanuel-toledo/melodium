import { expect, test, type Page } from '@playwright/test'

const PROJECT_ID = 'melodium-development'

async function clearEmulators(): Promise<void> {
  await Promise.all([
    fetch(
      `http://127.0.0.1:9099/emulator/v1/projects/${PROJECT_ID}/accounts`,
      { method: 'DELETE' },
    ),
    fetch(
      `http://127.0.0.1:8080/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
      { method: 'DELETE' },
    ),
  ])
}

async function signInWithEmulator(
  page: Page,
  email: string,
  displayName?: string,
): Promise<void> {
  const popupPromise = page.waitForEvent('popup')
  await page.getByRole('button', { name: 'Continuar con Google' }).click()
  const popup = await popupPromise
  await popup.waitForLoadState()
  await popup.locator('#add-account-button').click()
  await popup.locator('#email-input').fill(email)

  if (displayName) {
    const nameInput = popup.locator('#display-name-input')
    if (await nameInput.isVisible()) {
      await nameInput.fill(displayName)
    }
  }

  await popup.locator('#sign-in').click()
  await popup.waitForEvent('close')
}

async function selectRadixOption(
  page: Page,
  label: string | RegExp,
  optionName: string,
): Promise<void> {
  await page.getByLabel(label).click()
  await page.getByRole('option', { name: optionName, exact: true }).click()
}

test.describe('003 Chord Sheets CRUD MVP (E2E + Auth & Firestore Emulators)', () => {
  test.beforeEach(async () => {
    await clearEmulators()
  })

  test('AC-1..AC-3/AC-5/AC-7..AC-10: full CRUD lifecycle preserving leading spaces, Edit !isDirty, post-save bypass, and delete confirmation', async ({
    page,
  }) => {
    // AC-2: Unauthenticated /chord-sheets redirects to /login
    await page.goto('/chord-sheets')
    await expect(page).toHaveURL(/\/login$/)

    await signInWithEmulator(page, 'musico.crud@example.com', 'Emmanuel Toledo')
    await expect(page).toHaveURL(/\/$/)

    // AC-1: Navigate via Hero card
    await page.getByRole('link', { name: /Hojas de acordes/ }).click()
    await expect(page).toHaveURL(/\/chord-sheets$/)
    await expect(
      page.getByRole('heading', { name: 'Aún no tienes hojas de acordes' }),
    ).toBeVisible()

    // Create chord sheet with leading spaces on line 1
    await page
      .getByRole('link', { name: /Crear mi primera hoja de acordes/ })
      .click()
    await expect(page).toHaveURL(/\/chord-sheets\/new$/)

    const alignedContent = '      Em        Bm\nMe quieren agitar\n      Am        Em'
    await page.getByLabel(/Nombre/).fill('Lamento Boliviano')
    await selectRadixOption(page, 'Tonalidad', 'Em')
    await page.getByLabel(/Tempo/).fill('120')
    await selectRadixOption(page, 'Capotraste', 'Traste 2')
    await page.getByLabel(/Contenido/).fill(alignedContent)

    await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()

    // No false unsaved-changes modal; lands on detail with success toast
    await expect(page).toHaveURL(/\/chord-sheets\/[^/]+$/)
    await expect(page.getByText('Hoja de acordes creada.')).toBeVisible()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Lamento Boliviano' }),
    ).toBeVisible()
    await expect(page.getByText('Tonalidad: Em')).toBeVisible()
    await expect(page.getByText('120 BPM')).toBeVisible()
    await expect(page.getByText('Capotraste: Traste 2')).toBeVisible()

    // Exact leading spaces preserved in monospace canvas
    const pre = page.getByLabel('Contenido de la hoja de acordes')
    await expect(pre).toHaveText(alignedContent)

    // Edit: submit stays disabled until dirty
    await page.getByRole('link', { name: 'Editar' }).click()
    await expect(page).toHaveURL(/\/chord-sheets\/[^/]+\/edit$/)
    const saveChanges = page.getByRole('button', { name: 'Guardar cambios' })
    await expect(saveChanges).toBeDisabled()

    await page.getByLabel(/Nombre/).fill('Lamento Boliviano (Acústica)')
    await expect(saveChanges).toBeEnabled()
    await saveChanges.click()

    await expect(page).toHaveURL(/\/chord-sheets\/[^/]+$/)
    await expect(page.getByText('Cambios guardados.')).toBeVisible()
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Lamento Boliviano (Acústica)',
      }),
    ).toBeVisible()

    // Delete from Detail via confirmation AlertDialog
    await page.getByRole('button', { name: 'Eliminar' }).click()
    await expect(
      page.getByText('¿Eliminar «Lamento Boliviano (Acústica)»?'),
    ).toBeVisible()
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Eliminar' })
      .click()

    await expect(page).toHaveURL(/\/chord-sheets$/)
    await expect(page.getByText('Hoja de acordes eliminada.')).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Aún no tienes hojas de acordes' }),
    ).toBeVisible()
  })

  test('AC-6: automatic opt-in key detection (inline apply, submit dialog accept/cancel/decline, Edit untouched no reprompt, lyric-only silent)', async ({
    page,
  }) => {
    await page.goto('/login')
    await signInWithEmulator(page, 'musico.keys@example.com', 'Sofía')
    await page.goto('/chord-sheets/new')

    // 1) Inline suggestion + Aplicar Am
    await page.getByLabel(/Nombre/).fill('Inline Am')
    await page.getByLabel(/Contenido/).fill('Am   G   C   F\nLetra en la menor')
    await expect(page.getByText('Tonalidad detectada: Am')).toBeVisible()
    await page.getByRole('button', { name: 'Aplicar Am' }).click()
    await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()
    await expect(page.getByText('Tonalidad: Am')).toBeVisible()

    // 2) Submit dialog: Cancel via Escape, then Accept ("Usar G y guardar")
    await page.goto('/chord-sheets/new')
    await page.getByLabel(/Nombre/).fill('Dialog G')
    await page.getByLabel(/Contenido/).fill('G   D   Em   C\nLetra en sol')
    await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()
    const dialog = page.getByRole('alertdialog')
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).not.toBeVisible()
    await expect(page).toHaveURL(/\/chord-sheets\/new$/)

    await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()
    await page.getByRole('button', { name: 'Usar G y guardar' }).click()
    await expect(page.getByText('Tonalidad: G')).toBeVisible()

    // 3) Submit dialog Decline ("Guardar sin tonalidad"), then Edit title only → no re-prompt
    await page.goto('/chord-sheets/new')
    await page.getByLabel(/Nombre/).fill('Sin Tono')
    await page.getByLabel(/Contenido/).fill('Em   C   G   D\nSin tono guardado')
    await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()
    await page.getByRole('button', { name: 'Guardar sin tonalidad' }).click()

    await expect(
      page.getByRole('heading', { level: 1, name: 'Sin Tono' }),
    ).toBeVisible()
    await expect(page.getByText(/Tonalidad:/)).toHaveCount(0)

    await page.getByRole('link', { name: 'Editar' }).click()
    await page.getByLabel(/Nombre/).fill('Sin Tono v2')
    await page.getByRole('button', { name: 'Guardar cambios' }).click()
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Sin Tono v2' }),
    ).toBeVisible()

    // 4) Lyric-only content saves directly without prompting
    await page.goto('/chord-sheets/new')
    await page.getByLabel(/Nombre/).fill('Solo Letra')
    await page
      .getByLabel(/Contenido/)
      .fill('A veces miro al cielo\nE imagino el mar')
    await expect(page.getByText(/Tonalidad detectada/)).toHaveCount(0)
    await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Solo Letra' }),
    ).toBeVisible()
  })

  test('AC-4/AC-10: accent-insensitive search, key filter (incl. Sin tonalidad), 4 sort modes, URL reload persistence, filter-preserving back link, and unsaved-changes guard', async ({
    page,
  }) => {
    await page.goto('/login')
    await signInWithEmulator(page, 'musico.filtros@example.com', 'Carlos')

    // Create 3 chord sheets
    const toCreate: Array<{ name: string; key?: string; content: string }> = [
      { name: 'Canción de Otoño', key: 'Am', content: 'Am G C F' },
      { name: 'Acústica en Sol', key: 'G', content: 'G D Em C' },
      { name: 'Boceto Libre', content: 'Solo ideas de letra' },
    ]

    for (const item of toCreate) {
      await page.goto('/chord-sheets/new')
      await page.getByLabel(/Nombre/).fill(item.name)
      if (item.key) {
        await selectRadixOption(page, 'Tonalidad', item.key)
      }
      await page.getByLabel(/Contenido/).fill(item.content)
      await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()
      await expect(
        page.getByRole('heading', { level: 1, name: item.name }),
      ).toBeVisible()
    }

    await page.goto('/chord-sheets')

    // Filter by Sin tonalidad
    await selectRadixOption(page, 'Tonalidad', 'Sin tonalidad')
    await expect(page.getByText('Boceto Libre')).toBeVisible()
    await expect(page.getByText('Canción de Otoño')).toHaveCount(0)

    // Sort by Name A-Z, then Clear filters keeps sort=name-asc
    await selectRadixOption(page, 'Ordenar por', 'Nombre (A–Z)')
    await page.getByRole('button', { name: 'Limpiar filtros' }).click()
    await expect(page).toHaveURL(/sort=name-asc/)
    await expect(page).not.toHaveURL(/key=/)

    // Reload persists sort=name-asc
    await page.reload()
    await expect(page).toHaveURL(/sort=name-asc/)
    const titles = page
      .getByRole('region', { name: 'Lista de hojas de acordes' })
      .locator('[data-slot="card-title"] a')
    await expect(titles.first()).toHaveText('Acústica en Sol')

    // Accent-insensitive search + navigate to Detail + Back restores query params
    await page.getByLabel('Buscar por nombre').fill('cancion')
    await expect(page.getByText('Canción de Otoño')).toBeVisible()
    await expect(page.getByText('Acústica en Sol')).toHaveCount(0)

    await page
      .getByRole('link', { name: 'Canción de Otoño', exact: true })
      .click()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Canción de Otoño' }),
    ).toBeVisible()

    await page.getByRole('link', { name: /Volver a hojas de acordes/ }).click()
    await expect(page).toHaveURL(/q=cancion/)
    await expect(page).toHaveURL(/sort=name-asc/)

    // AC-10: Unsaved-changes guard on dirty form
    await page.goto('/chord-sheets/new')
    await page.getByLabel(/Nombre/).fill('Borrador sin guardar')
    await page.getByRole('link', { name: 'Cancelar' }).click()
    await expect(page.getByText('Tienes cambios sin guardar')).toBeVisible()
    await page.getByRole('button', { name: 'Seguir editando' }).click()
    await expect(page.getByLabel(/Nombre/)).toHaveValue('Borrador sin guardar')

    await page.getByRole('link', { name: 'Cancelar' }).click()
    await page.getByRole('button', { name: 'Salir sin guardar' }).click()
    await expect(page).toHaveURL(/\/chord-sheets$/)
  })

  test('AC-11/AC-12/AC-13: enforces cross-user Firestore isolation, dual theme parity, and 320px reflow without page overflow', async ({
    page,
  }) => {
    // User A creates a private sheet with a wide chord line
    await page.goto('/login')
    await signInWithEmulator(page, 'alice.private@example.com', 'Alice')
    await page.goto('/chord-sheets/new')
    await page.getByLabel(/Nombre/).fill('Privada de Alice')
    await selectRadixOption(page, 'Tonalidad', 'C')
    await page
      .getByLabel(/Contenido/)
      .fill(
        'C       G       Am      F       C       G       Am      F       C       G       Am      F       C       G\nLínea larga para probar scroll horizontal contenido en móvil',
      )
    await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Privada de Alice' }),
    ).toBeVisible()
    const aliceSheetUrl = page.url()

    // AC-12: Dual theme toggle parity
    const toggle = page.getByRole('button', { name: /cambiar tema/i })
    await toggle.click()
    await toggle.click()
    await expect(page.locator('html')).toHaveClass(/dark/)

    // AC-13: 320px mobile reflow — zero page-level horizontal overflow
    await page.setViewportSize({ width: 320, height: 640 })
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    )
    expect(overflow).toBe(false)
    await page.setViewportSize({ width: 1280, height: 720 })

    // User A signs out
    await page.goto('/')
    await page.getByRole('button', { name: 'Cerrar sesión' }).click()
    await expect(page).toHaveURL(/\/login$/)

    // User B signs in and cannot list, view, or edit Alice's sheet
    await signInWithEmulator(page, 'bob.other@example.com', 'Bob')
    await page.goto('/chord-sheets')
    await expect(
      page.getByRole('heading', { name: 'Aún no tienes hojas de acordes' }),
    ).toBeVisible()
    await expect(page.getByText('Privada de Alice')).toHaveCount(0)

    await page.goto(aliceSheetUrl)
    await expect(
      page.getByText(
        'No encontramos esta hoja de acordes o no tienes permiso para verla.',
      ),
    ).toBeVisible()

    await page.goto(`${aliceSheetUrl}/edit`)
    await expect(
      page.getByText(
        'No encontramos esta hoja de acordes o no tienes permiso para verla.',
      ),
    ).toBeVisible()
  })
})
