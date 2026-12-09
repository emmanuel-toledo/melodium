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

test.describe('004 Portal Sidebar & Shell (E2E + Firebase Auth Emulator)', () => {
  test('AC-1..AC-6/AC-8/AC-9: omits sidebar on /login, navigates across portal, persists desktop collapse, auto-collapses in studio, and signs out from sidebar', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/login')

    // AC-1: No sidebar on /login
    await expect(
      page.getByRole('complementary', { name: 'Menú lateral' }),
    ).toHaveCount(0)

    await signInWithEmulator(
      page,
      'sidebar.desktop@example.com',
      'Emmanuel Toledo',
    )
    await expect(page).toHaveURL(/\/$/)

    // AC-2: Full-height left sidebar with Melodium brand + 4 items + account footer
    const sidebar = page.getByRole('complementary', { name: 'Menú lateral' })
    await expect(sidebar).toBeVisible()
    await expect(sidebar).toHaveAttribute('data-state', 'expanded')
    await expect(
      sidebar.getByRole('link', { name: 'Melodium' }),
    ).toBeVisible()
    await expect(sidebar.getByRole('link', { name: 'Inicio' })).toHaveAttribute(
      'aria-current',
      'page',
    )

    // AC-4: Setlists shows Spanish toast without navigation; Configuración navigates to /settings (Spec 007 FR-2)
    await sidebar.getByRole('button', { name: 'Setlists' }).click()
    await expect(
      page.getByText('Setlists estará disponible próximamente.'),
    ).toBeVisible()
    await expect(page).toHaveURL(/\/$/)

    await sidebar.getByRole('link', { name: 'Configuración' }).click()
    await expect(page).toHaveURL(/\/settings$/)
    await expect(
      sidebar.getByRole('link', { name: 'Configuración' }),
    ).toHaveAttribute('aria-current', 'page')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Configuración' }),
    ).toBeVisible()

    // AC-3 & AC-9: Navigate to Mis hojas de acordes & Biblioteca de acordes (Spec 009 FR-1)
    await sidebar.getByRole('link', { name: 'Biblioteca de acordes' }).click()
    await expect(page).toHaveURL(/\/chord-library$/)
    await expect(
      sidebar.getByRole('link', { name: 'Biblioteca de acordes' }),
    ).toHaveAttribute('aria-current', 'page')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Biblioteca de acordes' }),
    ).toBeVisible()

    await sidebar.getByRole('link', { name: 'Mis hojas de acordes' }).click()
    await expect(page).toHaveURL(/\/chord-sheets$/)
    await expect(
      sidebar.getByRole('link', { name: 'Mis hojas de acordes' }),
    ).toHaveAttribute('aria-current', 'page')
    await expect(
      page.getByRole('main').getByRole('link', { name: 'Volver al inicio' }),
    ).toHaveCount(0)

    // AC-5: Collapse to mini-rail and verify persistence after reload
    await page.getByRole('button', { name: 'Ocultar menú lateral' }).click()
    await expect(sidebar).toHaveAttribute('data-state', 'collapsed')
    await page.reload()
    await expect(sidebar).toHaveAttribute('data-state', 'collapsed')

    // Re-expand before entering studio mode
    await page.getByRole('button', { name: 'Mostrar menú lateral' }).click()
    await expect(sidebar).toHaveAttribute('data-state', 'expanded')

    // AC-6: Entering /chord-sheets/new auto-collapses to mini-rail; returning restores expanded
    await page.getByRole('link', { name: /Nueva hoja de acordes/ }).click()
    await expect(page).toHaveURL(/\/chord-sheets\/new$/)
    await expect(sidebar).toHaveAttribute('data-state', 'collapsed')

    await sidebar.getByRole('link', { name: 'Inicio' }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(sidebar).toHaveAttribute('data-state', 'expanded')

    // AC-8: Sign out from sidebar footer redirects to /login with no sidebar
    await sidebar.getByRole('button', { name: 'Cerrar sesión' }).click()
    await expect(page).toHaveURL(/\/login$/)
    await expect(
      page.getByRole('complementary', { name: 'Menú lateral' }),
    ).toHaveCount(0)
  })

  test('AC-7: mobile (< lg) opens slide-over navigation drawer and auto-closes on navigation', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('/login')
    await signInWithEmulator(page, 'sidebar.mobile@example.com', 'Sofía Morales')
    await expect(page).toHaveURL(/\/$/)

    await expect(
      page.getByRole('complementary', { name: 'Menú lateral' }),
    ).toHaveCount(0)

    await page.getByRole('button', { name: 'Abrir menú de navegación' }).click()
    const drawer = page.getByRole('dialog', { name: 'Menú de navegación' })
    await expect(drawer).toBeVisible()

    await drawer.getByRole('link', { name: 'Mis hojas de acordes' }).click()
    await expect(page).toHaveURL(/\/chord-sheets$/)
    await expect(drawer).not.toBeVisible()
  })
})
