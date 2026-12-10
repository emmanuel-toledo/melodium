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

test.describe('009 Multi-Instrument Chord Library & Shared Chord Audio (E2E)', () => {
  test.beforeEach(async () => {
    await clearEmulators()
  })

  test('AC-1..AC-8: auth guard, navigation, instrument switching, URL filters, flat/slash search, Modo zurdo, modal voicings/compare/audio & scroll preservation', async ({
    page,
  }) => {
    const consoleErrors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') {
        consoleErrors.push(message.text())
      }
    })

    await page.setViewportSize({ width: 1440, height: 900 })

    // AC-1: Unauthenticated /chord-library redirects to /login
    await page.goto('/chord-library')
    await expect(page).toHaveURL(/\/login$/)

    await signInWithEmulator(
      page,
      'chord.library@example.com',
      'Emmanuel Toledo',
    )
    await expect(page).toHaveURL(/\/$/)

    // AC-1: Navigate via active Home card ("Disponible")
    const homeCard = page
      .getByRole('main')
      .getByRole('link', { name: /Biblioteca de acordes/ })
    await expect(homeCard).toContainText('Disponible')
    await homeCard.click()

    await expect(page).toHaveURL(/\/chord-library$/)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Biblioteca de acordes' }),
    ).toBeVisible()

    // Sidebar marks Biblioteca de acordes active
    const sidebar = page.getByRole('complementary', { name: 'Menú lateral' })
    await expect(
      sidebar.getByRole('link', { name: 'Biblioteca de acordes' }),
    ).toHaveAttribute('aria-current', 'page')

    // AC-2: Defaults to Guitarra (24 of 132), Mostrar más expands to 48
    await expect(
      page.getByText('Mostrando 24 de 132 acordes · Guitarra'),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Mostrar más (108)' }).click()
    await expect(
      page.getByText('Mostrando 48 de 132 acordes · Guitarra'),
    ).toBeVisible()

    // AC-5: Contextual Modo zurdo mirrors guitar diagrams & hides on Piano
    const leftHandedSwitch = page.getByRole('switch', { name: 'Modo zurdo' })
    await expect(leftHandedSwitch).toBeVisible()
    await leftHandedSwitch.click()
    await expect(leftHandedSwitch).toHaveAttribute('aria-checked', 'true')
    await expect(
      page.locator('[data-left-handed="true"]').first(),
    ).toBeVisible()

    // Switch to Piano → hides Modo zurdo, resets batch to 24, updates URL ?instrument=piano
    await page.getByRole('button', { name: 'Piano' }).click()
    await expect(page).toHaveURL(/\?instrument=piano/)
    await expect(leftHandedSwitch).toHaveCount(0)
    await expect(
      page.getByText('Mostrando 24 de 132 acordes · Piano'),
    ).toBeVisible()

    // AC-4 & EC-3: Lowercase slash query excluded by active root shows 1-click recovery CTA
    await page.getByRole('button', { name: 'C', exact: true }).click()
    await page.getByRole('searchbox', { name: 'Buscar acorde' }).fill('g/b')
    await expect(
      page.getByText(
        'El acorde G/B existe, pero está oculto por tus filtros de nota raíz o cualidad.',
      ),
    ).toBeVisible()
    await page
      .getByRole('button', { name: 'Ver G/B (limpiar raíz y cualidad)' })
      .click()
    await expect(
      page.getByText('1 acorde con bajo invertido · Piano'),
    ).toBeVisible()
    await expect(
      page.getByText('Bajo invertido', { exact: true }),
    ).toBeVisible()

    // Clear filters & switch back to Guitarra (Modo zurdo preference still true!)
    await page.getByRole('button', { name: 'Limpiar filtros' }).click()
    await page.getByRole('button', { name: 'Guitarra' }).click()
    await expect(
      page.getByRole('switch', { name: 'Modo zurdo' }),
    ).toHaveAttribute('aria-checked', 'true')
    // Turn off Modo zurdo for clean reload check
    await page.getByRole('switch', { name: 'Modo zurdo' }).click()

    // AC-3: Flat search preserves Bb + = A# and persists across page reload
    await page.getByRole('searchbox', { name: 'Buscar acorde' }).fill('Bb')
    await expect(page).toHaveURL(/q=Bb/)
    await expect(
      page.getByRole('heading', { level: 3, name: 'Bb', exact: true }),
    ).toBeVisible()
    await expect(page.getByText('= A#', { exact: true })).toBeVisible()
    await page.reload()
    await expect(
      page.getByRole('heading', { level: 3, name: 'Bb', exact: true }),
    ).toBeVisible()

    // Clear search, expand list, scroll to D card, open modal + audio + compare + Escape scroll preservation
    await page.getByRole('button', { name: 'Limpiar filtros' }).click()
    await page.getByRole('button', { name: 'Mostrar más (108)' }).click()

    const dInspect = page.getByRole('button', {
      name: 'Ver detalles y todas las posiciones de D',
      exact: true,
    })
    await dInspect.scrollIntoViewIfNeeded()
    const scrollBeforeOpen = await page.evaluate(() => window.scrollY)
    expect(scrollBeforeOpen).toBeGreaterThan(200)

    await dInspect.click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(page).toHaveURL(/chord=D/)
    await expect(dialog.getByText('Re mayor')).toBeVisible()

    // AC-8: Play & stop Strum audio inside active voicing tile
    const firstTile = dialog
      .locator('[data-slot="chord-detail-voicing-tile"]')
      .first()
    const tilePlayButton = firstTile.getByRole('button', {
      name: /Escuchar D /i,
    })
    await tilePlayButton.click()
    const tileStopButton = firstTile.getByRole('button', {
      name: /Detener audio de D /i,
    })
    await expect(tileStopButton).toBeVisible()
    await tileStopButton.click()

    // AC-7: Local Comparar tab switches to side-by-side cards without changing ?instrument=
    await dialog.getByRole('button', { name: 'Comparar' }).click()
    await expect(
      dialog.locator('[data-slot="chord-detail-voicings-grid"]'),
    ).toHaveCount(0)
    await expect(
      dialog.locator('[data-slot="comparison-card-guitar"]'),
    ).toBeVisible()
    await expect(
      dialog.locator('[data-slot="comparison-card-piano"]'),
    ).toBeVisible()
    expect(page.url()).not.toContain('instrument=piano')

    // Closing via browser Back pops history cleanly and preserves exact grid scroll offset (FR-4 / EC-4)
    await page.goBack()
    await expect(dialog).not.toBeVisible()
    await expect(page).not.toHaveURL(/chord=/)
    const scrollAfterBack = await page.evaluate(() => window.scrollY)
    expect(Math.abs(scrollAfterBack - scrollBeforeOpen)).toBeLessThan(80)

    // Re-open, close via Escape, and press browser Back again -> zero ghost modal reopen (navigates back to Home)
    await dInspect.click()
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).not.toBeVisible()
    await expect(page).not.toHaveURL(/chord=/)
    const scrollAfterEscape = await page.evaluate(() => window.scrollY)
    expect(Math.abs(scrollAfterEscape - scrollBeforeOpen)).toBeLessThan(80)

    await page.goBack()
    await expect(page).toHaveURL(/\/$/)
    await expect(dialog).toHaveCount(0)

    // AC-8: Shared Web Audio works inside /chord-sheets editor library panel
    await sidebar.getByRole('link', { name: 'Hojas de acordes' }).click()
    await page.getByRole('link', { name: /Nueva hoja de acordes/ }).click()
    await expect(page).toHaveURL(/\/chord-sheets\/new$/)
    const editorPlayButton = page
      .locator('[data-slot="chord-audio-button"]')
      .first()
    await expect(editorPlayButton).toBeVisible()
    await editorPlayButton.click()

    expect(consoleErrors).toEqual([])
  })

  test('EC-4 & EC-11: deep-linked Piano slash chord closes cleanly via replace and 375px / 320px mobile has zero horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('/login')
    await signInWithEmulator(page, 'mobile.library@example.com', 'Sofía Morales')
    await expect(page).toHaveURL(/\/$/)

    // Direct deep-link to Piano G/B
    await page.goto('/chord-library?instrument=piano&chord=G%2FB')
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText('G/B')).toBeVisible()
    await expect(dialog.getByText('Bajo en B (3ª del acorde)')).toBeVisible()

    // Close deep-link via X stays on /chord-library?instrument=piano (never exits Melodium)
    await dialog.getByRole('button', { name: 'Cerrar' }).click()
    await expect(dialog).not.toBeVisible()
    await expect(page).toHaveURL(/\/chord-library\?instrument=piano$/)

    // Zero horizontal overflow on 375px mobile
    const hasOverflow375 = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    )
    expect(hasOverflow375).toBe(false)

    // Zero horizontal overflow on narrowest 320px × 568px mobile viewport (FR-9 / EC-11)
    await page.setViewportSize({ width: 320, height: 568 })
    const hasOverflow320 = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    )
    expect(hasOverflow320).toBe(false)

    // Open 4-inversion chord (Cmaj7) on 320px mobile — close button stays reachable in sticky header
    await page.getByRole('searchbox', { name: 'Buscar acorde' }).fill('Cmaj7')
    await page
      .getByRole('button', {
        name: /Ver detalles y todas las inversiones de Cmaj7/,
      })
      .click()
    await expect(dialog).toBeVisible()
    await expect(
      dialog.locator('[data-slot="chord-detail-voicing-tile"]'),
    ).toHaveCount(4)
    await expect(dialog.getByRole('button', { name: 'Cerrar' })).toBeInViewport()
  })
})
