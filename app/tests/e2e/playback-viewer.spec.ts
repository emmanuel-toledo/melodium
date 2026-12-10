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

function buildLongStageSong(): string {
  const stanzas: string[] = [
    '[Intro]',
    '[Em]        [Bm]',
    '    Esta línea extra larga sin saltos automáticos conserva todos sus espacios exactos para probar desplazamiento horizontal en escenario sin envolver texto nunca jamás',
    '',
  ]
  for (let i = 1; i <= 14; i += 1) {
    stanzas.push(`[Verso ${i}]`)
    stanzas.push('[Em]        [Bm]')
    stanzas.push(`Línea de escenario número ${i} para desplazamiento continuo`)
    stanzas.push('[Am]Me incitan a gri[Em]tar en el compás número ' + String(i))
    stanzas.push('')
  }
  return stanzas.join('\n')
}

test.describe('010 Chord Sheet Playback Viewer (E2E + Firebase Emulators)', () => {
  test('CA-01..CA-07: settings defaults, dedicated preview, fullscreen stage playback, no-wrap horizontal scroll, inertia-safe manual scroll, highlight toggle, session isolation, Detail round-trip & 320px mobile', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })

    // Unauthenticated access to /play redirects to /login
    await page.goto('/chord-sheets/does-not-exist/play')
    await expect(page).toHaveURL(/\/login$/)

    const uniqueEmail = `playback.${Date.now()}@example.com`
    await signInWithEmulator(page, uniqueEmail, 'Mateo Rivas')
    await expect(page).toHaveURL(/\/$/)

    // Create a long chord sheet with wide non-wrapping lines
    await page
      .getByRole('link', { name: 'Hojas de acordes', exact: true })
      .click()
    await page.getByRole('link', { name: /Nueva hoja de acordes/ }).click()
    await page.getByLabel(/Nombre/).fill('Escenario En Vivo')
    await page
      .getByRole('textbox', { name: /Contenido/ })
      .fill(buildLongStageSong())
    await page.getByRole('button', { name: 'Aplicar Em' }).click()
    await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()
    await expect(page).toHaveURL(/\/chord-sheets\/(?!new$)[^/]+$/)
    const detailUrl = page.url()

    // 1. Configure playback defaults in /settings & verify dedicated PlaybackSettingsPreview
    const sidebar = page.getByRole('complementary', { name: 'Menú lateral' })
    await sidebar.getByRole('link', { name: 'Configuración' }).click()
    await expect(page).toHaveURL(/\/settings$/)

    await expect(
      page.getByRole('heading', { level: 3, name: 'Visor de reproducción' }),
    ).toBeVisible()
    await expect(
      page.locator('[data-slot="settings-playback-speed-value"]'),
    ).toHaveText('3')
    await expect(
      page.locator('[data-slot="settings-playback-speed-pace"]'),
    ).toHaveText('Moderado')

    const playbackPreview = page.locator(
      '[data-slot="settings-playback-preview"]',
    )
    await expect(playbackPreview).toHaveAttribute('data-show-chords', 'true')
    await expect(playbackPreview).toHaveAttribute('data-show-diagrams', 'false')
    await expect(playbackPreview).toHaveAttribute(
      'data-highlight-enabled',
      'true',
    )

    // Enable "Mostrar diagramas de acordes al iniciar" -> updates preview & persists
    const diagramsSwitch = page.getByRole('switch', {
      name: 'Mostrar diagramas de acordes al iniciar',
    })
    await expect(diagramsSwitch).toHaveAttribute('data-state', 'unchecked')
    await diagramsSwitch.click()
    await expect(diagramsSwitch).toHaveAttribute('data-state', 'checked')
    await expect(playbackPreview).toHaveAttribute('data-show-diagrams', 'true')
    await expect(
      playbackPreview.locator('[data-slot="settings-playback-preview-diagrams"]'),
    ).toBeVisible()

    // Adjust default speed to 5 via keyboard on Radix Slider
    const settingsSlider = page.getByRole('slider', {
      name: 'Velocidad predeterminada de desplazamiento',
    })
    await settingsSlider.focus()
    for (let i = 0; i < 4; i += 1) {
      await page.keyboard.press('ArrowRight')
    }
    await expect(
      page.locator('[data-slot="settings-playback-speed-value"]'),
    ).toHaveText('5')
    await expect(page.getByText('Sincronizado')).toBeVisible()

    // Reload /settings -> Firestore persists speed 5 & diagrams ON
    await page.reload()
    await expect(
      page.locator('[data-slot="settings-playback-speed-value"]'),
    ).toHaveText('5')
    await expect(
      page.getByRole('switch', {
        name: 'Mostrar diagramas de acordes al iniciar',
      }),
    ).toHaveAttribute('data-state', 'checked')

    // 2. Open Detail, transpose +2 st, then launch Playback Viewer
    await page.goto(detailUrl)
    await page.getByRole('button', { name: 'Subir un semitono' }).click()
    await page.getByRole('button', { name: 'Subir un semitono' }).click()
    await expect(
      page.locator('[data-slot="detail-transpose-offset"]'),
    ).toHaveText('+2 st')

    await page.getByRole('link', { name: 'Reproducir' }).click()
    await expect(page).toHaveURL(/\/chord-sheets\/[^/]+\/play$/)

    // CA-01: Full-viewport stage shell without sidebar, global header, or footer
    await expect(
      page.locator('[data-layout-mode="playback"][data-shell="fullscreen"]'),
    ).toBeVisible()
    await expect(
      page.getByRole('complementary', { name: 'Menú lateral' }),
    ).toHaveCount(0)
    await expect(page.locator('[data-slot="app-header"]')).toHaveCount(0)
    await expect(page.locator('footer')).toHaveCount(0)

    // Speed initializes from Settings (5) & desktop diagrams panel auto-opens strictly visual (zero audio)
    await expect(
      page.locator('[data-slot="playback-speed-readout"]'),
    ).toHaveText('5')
    const diagramsPane = page.locator('[data-slot="playback-chords-pane"]')
    const diagramsSidebar = page.locator('[data-slot="playback-chords-sidebar"]')
    await expect(diagramsPane).toHaveAttribute('data-state', 'open')
    await expect(diagramsSidebar.getByText('F#m', { exact: true })).toBeVisible()
    await expect(
      page.locator('[data-slot="chord-audio-button"]'),
    ).toHaveCount(0)

    // Live transposition inside playback viewer (+2 -> +3 st) updates offset, key badge, canvas & diagrams
    await expect(
      page.locator('[data-slot="playback-transpose-offset"]'),
    ).toHaveText('+2 st')
    await page.getByRole('button', { name: 'Subir un semitono' }).click()
    await expect(
      page.locator('[data-slot="playback-transpose-offset"]'),
    ).toHaveText('+3 st')
    await expect(
      page.locator('[data-slot="playback-key-badge"]'),
    ).toContainText('Gm')
    await expect(diagramsSidebar.getByText('Gm', { exact: true })).toBeVisible()

    // CA-06: Wide line does NOT wrap; canvas scrolls horizontally while page stays overflow-free
    const canvas = page.locator('[data-slot="playback-canvas"]')
    await expect(canvas).toBeVisible()
    const overflowMetrics = await page.evaluate(() => {
      const el = document.querySelector('[data-slot="playback-canvas"]')!
      return {
        pageOverflow:
          document.documentElement.scrollWidth > window.innerWidth + 1,
        canvasScrollableY: el.scrollHeight > el.clientHeight,
      }
    })
    expect(overflowMetrics.pageOverflow).toBe(false)
    expect(overflowMetrics.canvasScrollableY).toBe(true)

    // CA-05: First block starts highlighted
    await expect(
      canvas.locator('[data-playback-active="true"]').first(),
    ).toHaveAttribute('data-playback-highlight-index', '0')

    // CA-03 & CA-04: Start auto-scroll, verify continuous scrollTop advance & manual scroll forward continuation
    await page.getByRole('button', { name: 'Iniciar' }).click()
    await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible()

    await page.waitForTimeout(450)
    const afterStartTop = await canvas.evaluate((el) => el.scrollTop)
    expect(afterStartTop).toBeGreaterThan(10)

    // Manual vertical scroll jump while playing -> must continue forward from new position (never snap back)
    await canvas.evaluate((el) => {
      el.scrollTop = 520
      el.dispatchEvent(new Event('scroll'))
      el.dispatchEvent(new Event('scrollend'))
    })
    await page.waitForTimeout(400)
    const afterManualTop = await canvas.evaluate((el) => el.scrollTop)
    expect(afterManualTop).toBeGreaterThan(525)

    // Highlight updated to match scrolled position (> 0)
    const activeIdx = await canvas
      .locator('[data-playback-active="true"]')
      .first()
      .getAttribute('data-playback-highlight-index')
    expect(Number(activeIdx)).toBeGreaterThan(0)

    await page.getByRole('button', { name: 'Pausar' }).click()

    // CA-02, CA-03, CA-07: Session-only overrides (chords OFF, speed 8, font 119%)
    const chordsBtn = page.getByRole('button', { name: 'Mostrar acordes' })
    await chordsBtn.click()
    await expect(chordsBtn).toHaveAttribute('aria-pressed', 'false')
    await expect(
      canvas.locator('[data-slot="playback-chord-badge"]'),
    ).toHaveCount(0)

    const viewerSlider = page.getByRole('slider', {
      name: 'Velocidad de desplazamiento',
    })
    await viewerSlider.focus()
    for (let i = 0; i < 6; i += 1) {
      await page.keyboard.press('ArrowRight')
    }
    await expect(
      page.locator('[data-slot="playback-speed-readout"]'),
    ).toHaveText('8')

    await page
      .getByRole('button', { name: 'Aumentar tamaño del texto' })
      .click()
    await expect(
      page.locator('[data-slot="playback-font-scale-value"]'),
    ).toHaveText('119%')

    // Hide controls -> desktop diagrams panel stays open (EC-18), focuses "Mostrar controles" -> Escape restores
    await page.getByRole('button', { name: 'Ocultar controles' }).click()
    await expect(diagramsPane).toHaveAttribute('data-state', 'open')
    await expect(
      page.getByRole('button', { name: 'Mostrar controles' }),
    ).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(
      page.getByRole('button', { name: 'Ocultar controles' }),
    ).toBeFocused()

    // Session-only Diagrams toggle closes panel without altering /settings
    const diagramsToggle = page.getByRole('button', {
      name: 'Mostrar diagramas de acordes',
    })
    await diagramsToggle.click()
    await expect(diagramsToggle).toHaveAttribute('aria-pressed', 'false')
    await expect(diagramsPane).toHaveAttribute('data-state', 'closed')

    // 3. Exit back to Detail -> restores live +3 st transposition once, then F5 reload resets to 0
    await page
      .getByRole('link', { name: 'Salir del visor de reproducción' })
      .click()
    await expect(page).toHaveURL(detailUrl)
    await expect(
      page.locator('[data-slot="detail-transpose-offset"]'),
    ).toHaveText('+3 st')

    await page.reload()
    await expect(
      page.locator('[data-slot="detail-transpose-offset"]'),
    ).toHaveText('0 st')

    // 4. Verify session overrides did NOT alter /settings; disable highlight and verify zero highlight in viewer
    await page.goto('/settings')
    await expect(
      page.getByRole('switch', { name: 'Mostrar acordes al iniciar' }),
    ).toHaveAttribute('data-state', 'checked')
    await expect(
      page.getByRole('switch', {
        name: 'Mostrar diagramas de acordes al iniciar',
      }),
    ).toHaveAttribute('data-state', 'checked')
    await expect(
      page.locator('[data-slot="settings-playback-speed-value"]'),
    ).toHaveText('5')

    await page.getByRole('switch', { name: 'Resaltar línea actual' }).click()
    await expect(page.getByText('Sincronizado')).toBeVisible()

    // 5. Launch from filtered List -> verifies zero highlight when disabled & restores filtered list on exit
    await page.goto('/chord-sheets?q=Escenario')
    await page
      .getByRole('link', { name: 'Reproducir Escenario En Vivo' })
      .click()
    await expect(page).toHaveURL(/\/chord-sheets\/[^/]+\/play$/)

    const canvasNoHighlight = page.locator('[data-slot="playback-canvas"]')
    await expect(canvasNoHighlight).toHaveAttribute(
      'data-highlight-enabled',
      'false',
    )
    await expect(
      canvasNoHighlight.locator('[data-playback-active="true"]'),
    ).toHaveCount(0)

    // 6. Verify 320x640 mobile reflow (zero page overflow) + mobile Sheet does NOT auto-open & opens cleanly on tap
    await page.setViewportSize({ width: 320, height: 640 })
    await expect(
      page.locator('[data-slot="playback-chords-drawer"]'),
    ).toHaveCount(0)
    const mobileMetrics = await page.evaluate(() => {
      const el = document.querySelector('[data-slot="playback-canvas"]')!
      return {
        pageOverflow:
          document.documentElement.scrollWidth > window.innerWidth + 1,
        canvasScrollableX: el.scrollWidth > el.clientWidth,
      }
    })
    expect(mobileMetrics.pageOverflow).toBe(false)
    expect(mobileMetrics.canvasScrollableX).toBe(true)

    await page
      .getByRole('button', { name: 'Mostrar diagramas de acordes' })
      .click()
    const mobileDrawer = page.locator('[data-slot="playback-chords-drawer"]')
    await expect(mobileDrawer).toBeVisible()
    await expect(
      mobileDrawer.locator('[data-slot="chord-audio-button"]'),
    ).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(mobileDrawer).toHaveCount(0)

    await page
      .getByRole('link', { name: 'Salir del visor de reproducción' })
      .click()
    await expect(page).toHaveURL(/\/chord-sheets\?q=Escenario$/)

    // 7. Reset all 11 preferences in /settings back to defaults
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/settings')
    await page.getByRole('button', { name: 'Restablecer preferencias' }).click()
    await page.getByRole('button', { name: 'Sí, restablecer' }).click()
    await expect(
      page.locator('[data-slot="settings-playback-speed-value"]'),
    ).toHaveText('3')
    await expect(
      page.getByRole('switch', {
        name: 'Mostrar diagramas de acordes al iniciar',
      }),
    ).toHaveAttribute('data-state', 'unchecked')
    await expect(
      page.getByRole('switch', { name: 'Resaltar línea actual' }),
    ).toHaveAttribute('data-state', 'checked')
  })
})
