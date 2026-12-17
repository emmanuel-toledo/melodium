import { expect, test, type Page } from '@playwright/test'

const TEST_EMAIL = 'melodium.test@example.com'

/**
 * Completes Google sign-in inside the Firebase Auth Emulator widget:
 * "add account" -> email -> "Sign in".
 */
async function signInWithGoogle(page: Page): Promise<void> {
  const popupPromise = page.waitForEvent('popup')
  await page.getByRole('button', { name: 'Continuar con Google' }).click()
  const popup = await popupPromise
  await popup.waitForLoadState()
  await popup.locator('#add-account-button').click()
  await popup.locator('#email-input').fill(TEST_EMAIL)
  await popup.locator('#sign-in').click()
  await popup.waitForEvent('close')
}

test.describe('Auth — Google Login (E2E + Firebase Auth Emulator)', () => {
  test('AC-1: unauthenticated / redirects to /login with official violet identity and no sidebar', async ({
    page,
  }) => {
    await page.goto('/')

    await expect(page).toHaveURL(/\/login$/)
    await expect(page.locator('html')).toHaveAttribute('data-accent', 'violet')
    await expect(
      page.getByRole('complementary', { name: 'Menú lateral' }),
    ).toHaveCount(0)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Melodium' }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Continuar con Google' }),
    ).toBeVisible()
  })

  test('AC-2/AC-5: Google sign-in lands on / and persists across reload', async ({
    page,
  }) => {
    await page.goto('/login')
    await signInWithGoogle(page)

    // AC-2: lands on /
    await expect(page).toHaveURL(/\/$/)
    await expect(
      page.getByRole('heading', { level: 3, name: 'Mi cuenta' }),
    ).toBeVisible()

    // FR-3: authenticated /login redirects to /
    await page.goto('/login')
    await expect(page).toHaveURL(/\/$/)

    // AC-5: session survives page reload
    await page.reload()
    await expect(
      page.getByRole('heading', { level: 3, name: 'Mi cuenta' }),
    ).toBeVisible()
  })

  test('AC-6: signing out returns to /login', async ({ page }) => {
    await page.goto('/login')
    await signInWithGoogle(page)
    await expect(
      page.getByRole('heading', { level: 3, name: 'Mi cuenta' }),
    ).toBeVisible()

    await page
      .getByRole('main')
      .getByRole('button', { name: 'Cerrar sesión' })
      .click()

    await expect(page).toHaveURL(/\/login$/)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Melodium' }),
    ).toBeVisible()
  })

  test('AC-4: theme applies and persists across reload', async ({ page }) => {
    await page.goto('/login')
    const toggle = page.getByRole('button', { name: /cambiar tema/i })

    // system -> light -> dark
    await toggle.click()
    await toggle.click()
    await expect(page.locator('html')).toHaveClass(/dark/)

    await page.reload()
    await expect(page.locator('html')).toHaveClass(/dark/)

    // back to system
    await toggle.click()
    await expect(page.locator('html')).not.toHaveClass(/dark/)
  })

  test('404 page renders Spanish message for unknown routes', async ({
    page,
  }) => {
    await page.goto('/non-existent-route')

    await expect(
      page.getByRole('heading', { name: 'Página no encontrada' }),
    ).toBeVisible()
  })
})
