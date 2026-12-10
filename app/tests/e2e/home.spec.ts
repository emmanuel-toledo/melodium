import { expect, test, type Page } from '@playwright/test'

interface EmulatorAccount {
  email: string
  displayName?: string
  photoUrl?: string
}

async function signInWithEmulator(
  page: Page,
  account: EmulatorAccount,
): Promise<void> {
  const popupPromise = page.waitForEvent('popup')
  await page.getByRole('button', { name: 'Continuar con Google' }).click()
  const popup = await popupPromise
  await popup.waitForLoadState()
  await popup.locator('#add-account-button').click()
  await popup.locator('#email-input').fill(account.email)

  if (account.displayName !== undefined) {
    const nameInput = popup.locator('#display-name-input')
    if (await nameInput.isVisible()) {
      await nameInput.fill(account.displayName)
    }
  }
  if (account.photoUrl !== undefined) {
    const photoInput = popup.locator('#photo-url-input')
    if (await photoInput.isVisible()) {
      await photoInput.fill(account.photoUrl)
    }
  }

  await popup.locator('#sign-in').click()
  await popup.waitForEvent('close')
}

test.describe('002 Home MVP (E2E + Firebase Auth Emulator)', () => {
  test('AC-1..AC-6 & Spec 003 AC-1: renders Home Bento Grid, navigates from Hojas de acordes, and keeps upcoming toasts', async ({
    page,
  }) => {
    await page.goto('/login')
    await signInWithEmulator(page, {
      email: 'emmanuel.home@example.com',
      displayName: 'Emmanuel Toledo',
    })

    await expect(page).toHaveURL(/\/$/)

    // AC-1 / AC-2 / AC-3: date, personalized greeting, description
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: /^(Buenos días|Buenas tardes|Buenas noches), Emmanuel$/,
      }),
    ).toBeVisible()
    await expect(
      page.getByText(
        'Tu espacio para centralizar, escribir y organizar tus composiciones musicales en un solo lugar.',
      ),
    ).toBeVisible()

    // AC-4 & Spec 003 / Spec 009 AC-1: Active Hojas de acordes + Biblioteca de acordes links ("Disponible") + 4 upcoming buttons + Mi cuenta
    const chordSheetsLink = page
      .getByRole('main')
      .getByRole('link', { name: /Hojas de acordes/ })
    const chordLibraryLink = page
      .getByRole('main')
      .getByRole('link', { name: /Biblioteca de acordes/ })
    const tabs = page.getByRole('button', { name: /Tablaturas/ })
    await expect(chordSheetsLink).toBeVisible()
    await expect(chordSheetsLink).toContainText('Disponible')
    await expect(chordLibraryLink).toBeVisible()
    await expect(chordLibraryLink).toContainText('Disponible')
    await expect(
      page.getByRole('button', { name: /Mis composiciones/ }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: /Repertorios/ })).toBeVisible()
    await expect(tabs).toBeVisible()
    await expect(page.getByRole('button', { name: /Partituras/ })).toBeVisible()
    await expect(
      page.getByRole('heading', { level: 3, name: 'Mi cuenta' }),
    ).toBeVisible()

    const main = page.getByRole('main')

    // AC-6: Account info inside HomeAccountCard
    await expect(main.getByText('Emmanuel Toledo')).toBeVisible()
    await expect(main.getByText('emmanuel.home@example.com')).toBeVisible()
    await expect(main.getByText('Cuenta de Google')).toBeVisible()

    // AC-5: Upcoming cards show Spanish toasts without navigation or duplicate stacking
    await tabs.click()
    await tabs.click()
    await expect(page).toHaveURL(/\/$/)
    await expect(
      page.getByText('Tablaturas estarán disponibles próximamente.'),
    ).toHaveCount(1)

    // Manual closeButton dismissal (AC-8)
    await page
      .getByRole('button', { name: 'Cerrar notificación' })
      .first()
      .click()

    // Spec 003 AC-1: Hero card navigates to /chord-sheets
    await chordSheetsLink.click()
    await expect(page).toHaveURL(/\/chord-sheets$/)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Hojas de acordes' }),
    ).toBeVisible()
  })

  test('EC-1/EC-2: renders clean fallbacks when account has no displayName or photoURL', async ({
    page,
  }) => {
    await page.goto('/login')
    await signInWithEmulator(page, {
      email: 'minimal.musician@example.com',
    })

    await expect(page).toHaveURL(/\/$/)
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: /^(Buenos días|Buenas tardes|Buenas noches)$/,
      }),
    ).toBeVisible()
    const main = page.getByRole('main')
    await expect(
      main.getByText('minimal.musician', { exact: true }),
    ).toBeVisible()
    await expect(main.getByText('minimal.musician@example.com')).toBeVisible()
    await expect(page.locator('img')).toHaveCount(0)
  })

  test('AC-7/AC-8/EC-11: syncs theme to Home & toasts, and sign-out dismisses active toasts', async ({
    page,
  }) => {
    await page.goto('/login')
    await signInWithEmulator(page, {
      email: 'theme.logout@example.com',
      displayName: 'Sofía Morales',
    })

    await expect(page).toHaveURL(/\/$/)

    // Toggle theme: system → light → dark
    const toggle = page.getByRole('button', { name: /cambiar tema/i })
    await toggle.click()
    await toggle.click()
    await expect(page.locator('html')).toHaveClass(/dark/)

    // Trigger toast and verify dark theme sync on toaster
    await page.getByRole('button', { name: /Partituras/ }).click()
    const toastMsg = page.getByText(
      'Partituras estarán disponibles próximamente.',
    )
    await expect(toastMsg).toBeVisible()
    await expect(page.locator('[data-sonner-toaster]')).toHaveAttribute(
      'data-sonner-theme',
      'dark',
    )

    // Sign out immediately from HomeAccountCard: redirects to /login and dismisses active Home toast
    await page
      .getByRole('main')
      .getByRole('button', { name: 'Cerrar sesión' })
      .click()
    await expect(page).toHaveURL(/\/login$/)
    await expect(toastMsg).not.toBeVisible()
  })
})
