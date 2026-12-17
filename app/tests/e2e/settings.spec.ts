import { expect, test, type Page } from '@playwright/test'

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

  if (displayName !== undefined) {
    const nameInput = popup.locator('#display-name-input')
    if (await nameInput.isVisible()) {
      await nameInput.fill(displayName)
    }
  }

  await popup.locator('#sign-in').click()
  await popup.waitForEvent('close')
}

test.describe('Settings — Preferences & Sync (E2E + Firebase Emulators)', () => {
  test('theme cards <-> ThemeToggle sync, cross-page accent sync, left-handed diagrams, tri-state panels, Firestore reload hydration, reset, /login violet, and User A -> User B isolation', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })

    // AC-1: Unauthenticated visit redirects to /login
    await page.goto('/settings')
    await expect(page).toHaveURL(/\/login$/)

    const uniqueEmail = `settings.${Date.now()}@example.com`
    await signInWithEmulator(page, uniqueEmail, 'Lucía Méndez')
    await expect(page).toHaveURL(/\/$/)

    // Create a chord sheet with chords to verify left-handed fretboard & font scale end-to-end
    await page
      .getByRole('link', { name: 'Hojas de acordes', exact: true })
      .click()
    await page.getByRole('link', { name: /Nueva hoja de acordes/ }).click()
    await page.getByLabel(/Nombre/).fill('Canción de Prueba Zurda')
    await page
      .getByRole('textbox', { name: /Contenido/ })
      .fill('[Coro]\n[C]   [G]\nToca cada canción')
    await page.getByRole('button', { name: 'Aplicar C' }).click()
    await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()
    await expect(page).toHaveURL(/\/chord-sheets\/(?!new$)[^/]+$/)
    const detailUrl = page.url()

    // Navigate to /settings from PortalSidebar
    const sidebar = page.getByRole('complementary', { name: 'Menú lateral' })
    await sidebar.getByRole('link', { name: 'Configuración' }).click()
    await expect(page).toHaveURL(/\/settings$/)
    await expect(
      sidebar.getByRole('link', { name: 'Configuración' }),
    ).toHaveAttribute('aria-current', 'page')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Configuración' }),
    ).toBeVisible()

    // Theme cards sync bidirectionally with ThemeToggle + meta theme-color
    await page.getByRole('radio', { name: /modo noche/i }).click()
    await expect(page.locator('html')).toHaveClass(/dark/)
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      '#171717',
    )
    const themeToggle = page.getByRole('button', {
      name: /actual: modo noche/i,
    })
    await expect(themeToggle).toBeVisible()

    // Clicking ThemeToggle updates the active ThemePreferenceCards radio selection (dark -> system -> light -> dark)
    await themeToggle.click()
    await expect(page.getByRole('radio', { name: /sistema/i })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    await page.getByRole('radio', { name: /modo noche/i }).click()
    await expect(page.locator('html')).toHaveClass(/dark/)

    // AC-4: Select Ámbar Vintage accent -> data-accent updates immediately
    await page.getByRole('radio', { name: 'Ámbar Vintage' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-accent', 'amber')

    // AC-5 & AC-6: Change reading scale & enable left-handed diagrams -> live preview updates
    await page.getByRole('radio', { name: '119%' }).click()
    await expect(
      page.locator('[data-slot="settings-preview-snippet"]'),
    ).toHaveAttribute('data-font-scale', 'lg')

    await page.getByRole('switch', { name: 'Modo zurdo en diagramas' }).click()
    await expect(
      page.locator('[data-slot="settings-preview-chord"]'),
    ).toHaveAttribute('data-left-handed', 'true')

    // AC-7: Set detail chords panel to Abierto and wait for Firestore sync
    const detailRow = page.locator(
      '[data-slot="studio-panel-row-detailChordsPanelMode"]',
    )
    await detailRow.getByRole('radio', { name: 'Abierto' }).click()
    await expect(page.getByText('Sincronizado')).toBeVisible()

    // Verify preferences propagate cross-page to Detail (accent, mirrored guitar SVG & 119% scale)
    await page.goto(detailUrl)
    await expect(page.locator('html')).toHaveAttribute('data-accent', 'amber')
    await expect(
      page.locator('[data-slot="guitar-chord-diagram"]').first(),
    ).toHaveAttribute('data-left-handed', 'true')
    await expect(
      page.locator('[data-slot="detail-font-scale-value"]'),
    ).toHaveText('119%')
    await expect(
      page.locator('[data-slot="chord-sheet-reader"]'),
    ).toHaveAttribute('data-font-scale', 'lg')

    // AC-10: Clear localStorage and reload authenticated -> preferences hydrate back from Firestore!
    await page.evaluate(() => localStorage.removeItem('melodium:preferences'))
    await page.goto('/settings')
    await expect(page.locator('html')).toHaveClass(/dark/)
    await expect(page.locator('html')).toHaveAttribute('data-accent', 'amber')
    await expect(
      page.locator('[data-slot="settings-preview-chord"]'),
    ).toHaveAttribute('data-left-handed', 'true')
    await expect(
      page.locator('[data-slot="settings-preview-snippet"]'),
    ).toHaveAttribute('data-font-scale', 'lg')

    // AC-9: Reset preferences with confirmation dialog -> restores defaults & moves focus
    const resetBtn = page.getByRole('button', {
      name: 'Restablecer preferencias',
    })
    await expect(resetBtn).toBeEnabled()
    await resetBtn.click()
    await page.getByRole('button', { name: 'Sí, restablecer' }).click()
    await expect(page.getByText('Preferencias restablecidas.')).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-accent', 'violet')
    await expect(resetBtn).toBeDisabled()
    await expect(
      page.getByRole('heading', { level: 2, name: 'Cuenta y restablecimiento' }),
    ).toBeFocused()

    // Select Coral + Dark, sign out -> /login reverts cleanly to official Melodium violet
    await page.getByRole('radio', { name: /modo noche/i }).click()
    await page.getByRole('radio', { name: 'Coral Escenario' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-accent', 'coral')
    await expect(page.getByText('Sincronizado')).toBeVisible()

    await page
      .getByRole('main')
      .getByRole('button', { name: 'Cerrar sesión' })
      .click()
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.locator('html')).toHaveAttribute('data-accent', 'violet')

    // User A -> User B isolation: brand-new User B signs in without inheriting User A's Coral accent or Dark theme
    const userBEmail = `settings.userb.${Date.now()}@example.com`
    await signInWithEmulator(page, userBEmail, 'Diego Salas')
    await expect(page).toHaveURL(/\/$/)
    await expect(page.locator('html')).toHaveAttribute('data-accent', 'violet')

    await page
      .getByRole('complementary', { name: 'Menú lateral' })
      .getByRole('link', { name: 'Configuración' })
      .click()
    await expect(page).toHaveURL(/\/settings$/)
    await expect(page.getByRole('radio', { name: /sistema/i })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    await expect(
      page.getByRole('radio', { name: 'Violeta Estudio' }),
    ).toHaveAttribute('aria-checked', 'true')
  })

  test('EC-21: mobile 320×640 reflow with 138% scale has zero horizontal page overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('/login')
    await signInWithEmulator(
      page,
      `settings.mobile.${Date.now()}@example.com`,
      'Sofía Morales',
    )
    await expect(page).toHaveURL(/\/$/)

    await page.goto('/settings')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Configuración' }),
    ).toBeVisible()

    await page.getByRole('radio', { name: '138%' }).click()
    await page.getByRole('switch', { name: 'Modo zurdo en diagramas' }).click()

    const hasOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    )
    expect(hasOverflow).toBe(false)
  })
})
