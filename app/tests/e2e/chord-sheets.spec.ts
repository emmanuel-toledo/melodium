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
    await page
      .getByRole('main')
      .getByRole('link', { name: /Hojas de acordes/ })
      .click()
    await expect(page).toHaveURL(/\/chord-sheets$/)
    await expect(
      page.getByRole('heading', { name: 'Aún no tienes hojas de acordes' }),
    ).toBeVisible()

    // Create chord sheet via the prominent Create Banner-Card (Spec 005 FR-2)
    await page
      .getByRole('link', { name: /Nueva hoja de acordes/ })
      .click()
    await expect(page).toHaveURL(/\/chord-sheets\/new$/)

    const alignedContent = '      Em        Bm\nMe quieren agitar\n      Am        Em'
    await page.getByLabel(/Nombre/).fill('Lamento Boliviano')
    await selectRadixOption(page, 'Tonalidad', 'Em')
    await page.getByLabel(/Tempo/).fill('120')
    await selectRadixOption(page, 'Capotraste', 'Traste 2')
    await page.getByRole('textbox', { name: /Contenido/ }).fill(alignedContent)

    await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()

    // Spec 011: UnbracketedChordsDialog opens on Create with unbracketed chord lines; decline to preserve exact unbracketed text
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Guardar sin ajustar' })
      .click()

    // No false unsaved-changes modal; lands on detail with success toast
    await expect(page).toHaveURL(/\/chord-sheets\/[^/]+$/)
    await expect(page.getByText('Hoja de acordes creada.')).toBeVisible()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Lamento Boliviano' }),
    ).toBeVisible()
    await expect(page.getByText('Tonalidad: Em')).toBeVisible()
    await expect(page.getByText('120 BPM')).toBeVisible()
    await expect(page.getByText('Capotraste: Traste 2')).toBeVisible()

    // Exact leading spaces preserved in read-only ChordSheetReader (Spec 006 FR-4)
    const detailReader = page.locator('[data-slot="chord-sheet-reader"]')
    await expect(detailReader).toBeVisible()
    const lyricLines = detailReader.locator('[data-slot="reader-lyric-line"]')
    await expect(lyricLines).toHaveCount(3)
    await expect(lyricLines.nth(0)).toHaveText('      Em        Bm')
    await expect(lyricLines.nth(1)).toHaveText('Me quieren agitar')
    await expect(lyricLines.nth(2)).toHaveText('      Am        Em')

    // On-demand Info popover displays creation timestamp and closes via Escape (Spec 006 FR-2)
    await page.locator('[data-slot="detail-info-trigger"]').click()
    const infoPopover = page.locator('[data-slot="detail-info-popover"]')
    await expect(infoPopover).toBeVisible()
    await expect(infoPopover.getByText(/Creada el /)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(infoPopover).not.toBeVisible()

    // Edit: submit stays disabled until dirty
    await page.getByRole('link', { name: 'Editar' }).click()
    await expect(page).toHaveURL(/\/chord-sheets\/[^/]+\/edit$/)
    const saveChanges = page.getByRole('button', { name: 'Guardar cambios' })
    await expect(saveChanges).toBeDisabled()

    await page.getByLabel(/Nombre/).fill('Lamento Boliviano (Acústica)')
    await expect(saveChanges).toBeEnabled()
    await saveChanges.click()

    await expect(page.getByText('Cambios guardados.')).toBeVisible()
    await expect(page).toHaveURL(/\/chord-sheets\/[^/]+\/edit$/)
    await expect(saveChanges).toBeDisabled()

    // Navigate cleanly back to Detail (no unsaved-changes prompt after reset)
    await page.getByRole('link', { name: 'Cancelar' }).click()
    await expect(page).toHaveURL(/\/chord-sheets\/[^/]+$/)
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

    // 1) Inline suggestion + Aplicar Am (bracketed chords inline & on chord lines)
    await page.getByLabel(/Nombre/).fill('Inline Am')
    await page
      .getByRole('textbox', { name: /Contenido/ })
      .fill('[Am]   [G]   [C]   [F]\nLetra en la menor')
    await expect(page.getByText('Tonalidad detectada: Am')).toBeVisible()
    await page.getByRole('button', { name: 'Aplicar Am' }).click()
    await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()
    await expect(page.getByText('Tonalidad: Am')).toBeVisible()

    // 2) Submit dialog: Cancel via Escape, then Accept ("Usar G y guardar")
    await page.goto('/chord-sheets/new')
    await page.getByLabel(/Nombre/).fill('Dialog G')
    await page
      .getByRole('textbox', { name: /Contenido/ })
      .fill('Hoy [G]canto en [D]sol [Em]mayor [C]')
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
    await page
      .getByRole('textbox', { name: /Contenido/ })
      .fill('[Em]   [C]   [G]   [D]\nSin tono guardado')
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
    await expect(page.getByText('Cambios guardados.')).toBeVisible()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Sin Tono v2' }),
    ).toBeVisible()

    // 4) Unbracketed chords & lyric-only content save directly without prompting
    await page.goto('/chord-sheets/new')
    await page.getByLabel(/Nombre/).fill('Solo Letra')
    await page
      .getByRole('textbox', { name: /Contenido/ })
      .fill('Am G C F sin corchetes\nA veces miro al cielo\nE imagino el mar')
    await expect(page.getByText(/Tonalidad detectada/)).toHaveCount(0)
    await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()
    await expect(page).toHaveURL(/\/chord-sheets\/(?!new$)[^/]+$/)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Solo Letra' }),
    ).toBeVisible()
  })

  test('AC-4/AC-10 (Spec 005): accent-insensitive search, key filter (incl. Sin tonalidad), 6-column table sorting, chord previews, URL reload persistence, filter-preserving back link, mobile stacked rows, and unsaved-changes guard', async ({
    page,
  }) => {
    await page.goto('/login')
    await signInWithEmulator(page, 'musico.filtros@example.com', 'Carlos')

    // Create 3 chord sheets with distinct keys, BPM, capo, and bracketed chords
    const toCreate: Array<{
      name: string
      key?: string
      tempo?: string
      capo?: string
      content: string
    }> = [
      {
        name: 'Canción de Otoño',
        key: 'Am',
        tempo: '120',
        capo: 'Traste 2',
        content: '[Am] [G] [C] [F]\nVerso en la menor',
      },
      {
        name: 'Acústica en Sol',
        key: 'G',
        tempo: '85',
        content: '[G] [D] [Em] [C]\nAcústica suave',
      },
      { name: 'Boceto Libre', content: 'Solo ideas de letra' },
    ]

    for (const item of toCreate) {
      await page.goto('/chord-sheets/new')
      await page.getByLabel(/Nombre/).fill(item.name)
      if (item.key) {
        await selectRadixOption(page, 'Tonalidad', item.key)
      }
      if (item.tempo) {
        await page.getByLabel(/Tempo/).fill(item.tempo)
      }
      if (item.capo) {
        await selectRadixOption(page, 'Capotraste', item.capo)
      }
      await page.getByRole('textbox', { name: /Contenido/ }).fill(item.content)
      await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()
      await expect(page).toHaveURL(/\/chord-sheets\/(?!new$)[^/]+$/)
      await expect(
        page.getByRole('heading', { level: 1, name: item.name }),
      ).toBeVisible()
    }

    await page.goto('/chord-sheets')

    // Default sort is Modificación descending; Create Banner-Card is visible
    await expect(
      page.getByRole('link', { name: /Nueva hoja de acordes/ }),
    ).toBeVisible()
    await expect(
      page.getByRole('columnheader', { name: 'Modificación' }),
    ).toHaveAttribute('aria-sort', 'descending')

    // Chord preview strip rendered beneath song title inside the table
    await expect(
      page.getByRole('table').getByText('Am · G · C · F'),
    ).toBeVisible()

    // Filter by Sin tonalidad
    await selectRadixOption(page, 'Tonalidad', 'Sin tonalidad')
    await expect(page.getByText('Boceto Libre')).toBeVisible()
    await expect(page.getByText('Canción de Otoño')).toHaveCount(0)

    // Sort by clicking Nombre column header, then Clear filters keeps sort=name-asc
    await page.getByRole('button', { name: 'Nombre' }).click()
    await expect(
      page.getByRole('columnheader', { name: 'Nombre' }),
    ).toHaveAttribute('aria-sort', 'ascending')
    await page.getByRole('button', { name: 'Limpiar filtros' }).click()
    await expect(page).toHaveURL(/sort=name-asc/)
    await expect(page).not.toHaveURL(/key=/)

    // Reload persists sort=name-asc
    await page.reload()
    await expect(page).toHaveURL(/sort=name-asc/)
    const rowTitleLinks = page
      .getByRole('region', { name: 'Lista de hojas de acordes' })
      .locator('tbody th[scope="row"] a')
    await expect(rowTitleLinks.first()).toHaveText('Acústica en Sol')

    // Sort by BPM ascending then descending — null BPM ('Boceto Libre') always stays last
    await page.getByRole('button', { name: 'BPM' }).click()
    await expect(page).toHaveURL(/sort=tempo-asc/)
    await expect(rowTitleLinks.nth(0)).toHaveText('Acústica en Sol')
    await expect(rowTitleLinks.nth(1)).toHaveText('Canción de Otoño')
    await expect(rowTitleLinks.nth(2)).toHaveText('Boceto Libre')

    await page.getByRole('button', { name: 'BPM' }).click()
    await expect(page).toHaveURL(/sort=tempo-desc/)
    await expect(rowTitleLinks.nth(0)).toHaveText('Canción de Otoño')
    await expect(rowTitleLinks.nth(1)).toHaveText('Acústica en Sol')
    await expect(rowTitleLinks.nth(2)).toHaveText('Boceto Libre')

    // Mobile 375px stacked rows + zero horizontal overflow
    await page.setViewportSize({ width: 375, height: 812 })
    await expect(
      page.getByRole('list', { name: 'Lista de hojas de acordes' }),
    ).toBeVisible()
    const mobileListOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    )
    expect(mobileListOverflow).toBe(false)
    await page.setViewportSize({ width: 1280, height: 720 })

    // Switch back to Nombre ascending for search + detail round-trip check
    await page.getByRole('button', { name: 'Nombre' }).click()
    await expect(page).toHaveURL(/sort=name-asc/)

    // Accent-insensitive search + navigate to Detail + Back restores query params
    await page.getByLabel('Buscar por nombre').fill('cancion')
    await expect(page).toHaveURL(/q=cancion/)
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
      .getByRole('textbox', { name: /Contenido/ })
      .fill(
        'C       G       Am      F       C       G       Am      F       C       G       Am      F       C       G\nLínea larga para probar scroll horizontal contenido en móvil',
      )
    await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()
    await expect(
      page.getByRole('heading', {
        name: '¿Ajustar acordes sin corchetes antes de guardar?',
      }),
    ).toBeVisible()
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Guardar sin ajustar' })
      .click()
    await expect(page).toHaveURL(/\/chord-sheets\/(?!new$)[^/]+$/)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Privada de Alice' }),
    ).toBeVisible()
    const aliceSheetUrl = page.url()

    // AC-12: Dual theme toggle parity & global ambient radial gradient in both themes
    const lightBackgroundImage = await page.evaluate(
      () => getComputedStyle(document.body).backgroundImage,
    )
    expect(lightBackgroundImage).toContain('radial-gradient')

    const toggle = page.getByRole('button', { name: /cambiar tema/i })
    await toggle.click()
    await toggle.click()
    await expect(page.locator('html')).toHaveClass(/dark/)

    const darkBackgroundImage = await page.evaluate(
      () => getComputedStyle(document.body).backgroundImage,
    )
    expect(darkBackgroundImage).toContain('radial-gradient')
    expect(darkBackgroundImage).not.toBe(lightBackgroundImage)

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
    await page
      .getByRole('complementary', { name: 'Menú lateral' })
      .getByRole('button', { name: 'Cerrar sesión' })
      .click()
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

  test('AC-14..AC-19 (v1.4.2 + Spec 004 shell): portal top bar alignment across routes, 3-panel animated collapsible studio alongside mini-rail, lg/tablet adaptation, Detail FR-23, and 320px mobile dual-Sheet flow', async ({
    page,
  }) => {
    const measureTopHeader = async () => {
      const inner = page.locator('[data-slot="app-header-inner"]')
      const themeToggle = page
        .getByRole('banner')
        .getByRole('button', { name: /cambiar tema/i })
      const [innerBox, toggleBox] = await Promise.all([
        inner.boundingBox(),
        themeToggle.boundingBox(),
      ])
      expect(innerBox).not.toBeNull()
      expect(toggleBox).not.toBeNull()
      return {
        x: Math.round(innerBox!.x),
        width: Math.round(innerBox!.width),
        height: Math.round(innerBox!.height),
        right: Math.round(innerBox!.x + innerBox!.width),
        toggleRight: Math.round(toggleBox!.x + toggleBox!.width),
      }
    }

    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.goto('/login')
    const loginHeader = await measureTopHeader()
    expect(loginHeader.x).toBe(0)
    expect(loginHeader.width).toBe(1920)
    expect(loginHeader.height).toBe(56)

    await signInWithEmulator(page, 'musico.acordes@example.com', 'Diego')
    await expect(page).toHaveURL(/\/$/)
    const portalSidebar = page.getByRole('complementary', {
      name: 'Menú lateral',
    })
    await expect(portalSidebar).toHaveAttribute('data-state', 'expanded')
    const homeHeader = await measureTopHeader()
    expect(homeHeader.height).toBe(56)
    expect(homeHeader.right).toBe(1920)
    expect(homeHeader.toggleRight).toBe(loginHeader.toggleRight)

    await page.goto('/chord-sheets')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Hojas de acordes' }),
    ).toBeVisible()
    const listHeader = await measureTopHeader()
    expect(listHeader).toEqual(homeHeader)

    await page.goto('/chord-sheets/new')
    await expect(portalSidebar).toHaveAttribute('data-state', 'collapsed')
    const studioHeader = await measureTopHeader()
    expect(studioHeader.height).toBe(56)
    expect(studioHeader.right).toBe(1920)
    expect(studioHeader.toggleRight).toBe(loginHeader.toggleRight)

    // Studio mode hides global footer and renders 3 horizontal columns edge-to-edge alongside the collapsed portal mini-rail
    await expect(page.getByRole('contentinfo')).toHaveCount(0)

    const leftPane = page.locator('[data-slot="editor-left-pane"]')
    const rightPane = page.locator('[data-slot="editor-right-pane"]')
    const chordsSidebar = page.getByRole('complementary', {
      name: 'Herramientas de acordes',
    })
    const centerCanvas = page.locator('[data-slot="editor-content-canvas"]')
    const metadataAside = page.getByRole('complementary', {
      name: 'Información de la hoja de acordes',
    })
    await expect(leftPane).toHaveAttribute('data-state', 'open')
    await expect(rightPane).toHaveAttribute('data-state', 'open')
    await expect(chordsSidebar).toBeVisible()
    await expect(centerCanvas).toBeVisible()
    await expect(metadataAside).toBeVisible()

    // Edge-to-edge spatial check: left editor panel flush to collapsed portal sidebar, right panel flush to 1920px
    const [
      portalSidebarBox,
      leftBox,
      centerBox,
      rightBox,
      chordsToggleBox,
      metadataToggleBox,
    ] = await Promise.all([
      portalSidebar.boundingBox(),
      chordsSidebar.boundingBox(),
      centerCanvas.boundingBox(),
      metadataAside.boundingBox(),
      page.locator('[data-slot="toggle-chords-panel"]').boundingBox(),
      page.locator('[data-slot="toggle-metadata-panel"]').boundingBox(),
    ])
    expect(portalSidebarBox).not.toBeNull()
    expect(leftBox).not.toBeNull()
    expect(centerBox).not.toBeNull()
    expect(rightBox).not.toBeNull()
    expect(chordsToggleBox).not.toBeNull()
    expect(metadataToggleBox).not.toBeNull()
    const studioWorkspaceWidth = Math.round(1920 - portalSidebarBox!.width)
    expect(Math.abs(leftBox!.x - portalSidebarBox!.width)).toBeLessThanOrEqual(2)
    expect(leftBox!.x).toBeLessThan(centerBox!.x)
    expect(centerBox!.x).toBeLessThan(rightBox!.x)
    expect(Math.round(rightBox!.x + rightBox!.width)).toBe(1920)
    // Paired toggles: Acordes sits immediately to the left of Información on the same row
    expect(chordsToggleBox!.x).toBeLessThan(metadataToggleBox!.x)
    expect(Math.abs(chordsToggleBox!.y - metadataToggleBox!.y)).toBeLessThan(4)
    expect(
      metadataToggleBox!.x - (chordsToggleBox!.x + chordsToggleBox!.width),
    ).toBeLessThan(24)

    // Create starts on "Biblioteca" tab with 24-card initial batch
    const libraryPanel = chordsSidebar.locator(
      '[data-slot="chord-library-panel"]',
    )
    await expect(
      libraryPanel.locator('[data-slot="chord-diagram-card"]'),
    ).toHaveCount(24)

    // Load more batch → 48 cards
    await libraryPanel.getByRole('button', { name: /Mostrar más/ }).click()
    await expect(
      libraryPanel.locator('[data-slot="chord-diagram-card"]'),
    ).toHaveCount(48)

    // Filter by root "G" and click Insertar on G
    await libraryPanel.getByRole('button', { name: 'G', exact: true }).click()
    await expect(
      libraryPanel.locator('[data-slot="chord-diagram-card"]'),
    ).toHaveCount(11)
    await libraryPanel
      .getByRole('button', { name: 'Insertar acorde G', exact: true })
      .click()

    // Filter by root "D" and click Insertar on D
    await libraryPanel.getByRole('button', { name: 'D', exact: true }).click()
    await libraryPanel
      .getByRole('button', { name: 'Insertar acorde D', exact: true })
      .click()

    await expect(page.getByRole('textbox', { name: /Contenido/ })).toHaveValue(
      '[G] [D] ',
    )

    // Switch left panel tab to "En esta hoja" → shows G and D live
    await chordsSidebar.getByRole('tab', { name: /En esta hoja/ }).click()
    const usedPanel = chordsSidebar.locator('[data-slot="used-chords-panel"]')
    await expect(
      usedPanel.getByRole('heading', { name: 'G', exact: true }),
    ).toBeVisible()
    await expect(
      usedPanel.getByRole('heading', { name: 'D', exact: true }),
    ).toBeVisible()

    // Change Capotraste → Traste 2 in right metadata panel: Capo 2 clamp bar + "Suena como A" on G
    await selectRadixOption(page, 'Capotraste', 'Traste 2')
    await expect(
      usedPanel.getByText('Posiciones relativas al capo'),
    ).toBeVisible()
    const usedGCard = usedPanel
      .getByRole('heading', { name: 'G', exact: true })
      .locator('xpath=ancestor::article[@data-slot="chord-diagram-card"]')
    await expect(usedGCard.getByText('Suena como A')).toBeVisible()
    await expect(
      usedGCard.locator('[data-slot="chord-capo-bar"]'),
    ).toContainText('Capo 2')

    // Shared voicing cycling stays synced across "En esta hoja" and "Biblioteca" tabs
    await usedGCard
      .getByRole('button', { name: 'Siguiente posición de G' })
      .click()
    await expect(usedGCard.getByText('2/3')).toBeVisible()

    await chordsSidebar.getByRole('tab', { name: 'Biblioteca' }).click()
    await libraryPanel.getByRole('button', { name: 'G', exact: true }).click()
    const libraryGCard = libraryPanel
      .getByRole('heading', { name: 'G', exact: true })
      .locator('xpath=ancestor::article[@data-slot="chord-diagram-card"]')
    await expect(libraryGCard.getByText('2/3')).toBeVisible()

    // Collapse both left and right panels → animated close, center canvas expands edge-to-edge to full 1920px width
    await page.getByRole('button', { name: 'Ocultar acordes' }).click()
    await page.getByRole('button', { name: 'Ocultar información' }).click()
    await expect(leftPane).toHaveAttribute('data-state', 'closed')
    await expect(rightPane).toHaveAttribute('data-state', 'closed')
    await expect(chordsSidebar).not.toBeVisible()
    await expect(metadataAside).not.toBeVisible()

    await expect
      .poll(async () => Math.round((await centerCanvas.boundingBox())?.width ?? 0))
      .toBe(studioWorkspaceWidth)

    // AC-19: Attempting to save with blank Nombre while right panel is collapsed auto-expands right panel & focuses Nombre
    await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()
    await expect(rightPane).toHaveAttribute('data-state', 'open')
    await expect(metadataAside).toBeVisible()
    await expect(page.getByLabel(/Nombre/)).toBeFocused()
    await expect(page.getByText('El nombre es obligatorio.')).toBeVisible()

    // Save sheet → Detail Live Reading Studio (Spec 006 FR-1..FR-8, Spec 004 FR-5)
    await page.getByLabel(/Nombre/).fill('Acústica con Capo')
    await selectRadixOption(page, 'Tonalidad', 'G')
    await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()
    await expect(page).toHaveURL(/\/chord-sheets\/(?!new$)[^/]+$/)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Acústica con Capo' }),
    ).toBeVisible()
    // Detail runs in studio mode: auto-collapses PortalSidebar & omits global footer
    await expect(portalSidebar).toHaveAttribute('data-state', 'collapsed')
    await expect
      .poll(async () => (await measureTopHeader()).width)
      .toBe(studioHeader.width)
    await expect(
      page.getByRole('complementary', { name: 'Herramientas de acordes' }),
    ).toHaveCount(0)
    await expect(page.getByRole('contentinfo')).toHaveCount(0)

    const detailLeftPane = page.locator('[data-slot="detail-left-pane"]')
    const detailAside = page.getByRole('complementary', {
      name: 'Acordes en esta hoja',
    })
    await expect(detailLeftPane).toHaveAttribute('data-state', 'open')
    await expect(detailAside).toBeVisible()
    await expect(detailAside.getByText('Suena como A')).toBeVisible()
    await expect(
      detailAside.locator('[data-slot="chord-capo-bar"]').first(),
    ).toContainText('Capo 2')
    await expect(
      detailAside.getByRole('button', { name: /Insertar/ }),
    ).toHaveCount(0)
    await expect(
      page.getByRole('main').getByText('Biblioteca de acordes'),
    ).toHaveCount(0)

    // Temporary in-memory transposition +2 st syncs reader, header key badge, left panel, hovercard & modal
    const detailTransposeUp = page.getByRole('button', {
      name: 'Subir un semitono',
    })
    await detailTransposeUp.click()
    await detailTransposeUp.click()
    await expect(
      page.locator('[data-slot="detail-transpose-offset"]'),
    ).toHaveText('+2 st')
    await expect(page.locator('[data-slot="detail-key-badge"]')).toContainText(
      'G',
    )
    await expect(page.locator('[data-slot="detail-key-badge"]')).toContainText(
      'A',
    )
    await expect(
      detailAside.locator('[data-slot="used-chords-transpose-notice"]'),
    ).toHaveText('Vista transpuesta (+2 st)')

    // Hover transposed chord "A" (original "G") -> hovercard visible, Escape dismisses
    const detailAButton = page
      .locator('[data-slot="reader-chord-button"][data-chord="A"]')
      .first()
    await detailAButton.hover()
    const detailHoverCard = page.locator('[data-slot="chord-preview-hover-card"]')
    await expect(detailHoverCard).toBeVisible()
    await expect(detailHoverCard.getByText('Original: G')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(detailHoverCard).toHaveCount(0)

    // Click transposed chord "A" -> modal opens, cycle voicing 1/3 -> 2/3 syncs with left panel
    await detailAButton.click()
    const detailModal = page.locator('[data-slot="chord-diagram-modal"]')
    await expect(detailModal).toBeVisible()
    await detailModal
      .getByRole('button', { name: 'Siguiente posición de A' })
      .click()
    await expect(detailModal.getByText('2/3')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(detailModal).not.toBeVisible()
    const detailAsideACard = detailAside
      .getByRole('heading', { name: 'A', exact: true })
      .locator('xpath=ancestor::article[@data-slot="chord-diagram-card"]')
    await expect(detailAsideACard.getByText('2/3')).toBeVisible()

    // Persisted reading font scale A+ survives reload while temporary transposition resets to 0 st
    await page.getByRole('button', { name: 'Aumentar tamaño del texto' }).click()
    await expect(
      page.locator('[data-slot="detail-font-scale-value"]'),
    ).toHaveText('119%')
    await expect(
      page.locator('[data-slot="chord-sheet-reader"]'),
    ).toHaveAttribute('data-font-scale', 'lg')

    await page.reload()
    await expect(
      page.locator('[data-slot="detail-font-scale-value"]'),
    ).toHaveText('119%')
    await expect(
      page.locator('[data-slot="chord-sheet-reader"]'),
    ).toHaveAttribute('data-font-scale', 'lg')
    await expect(
      page.locator('[data-slot="detail-transpose-offset"]'),
    ).toHaveText('0 st')

    // On-demand Info popover opens and closes on Escape
    await page.locator('[data-slot="detail-info-trigger"]').click()
    const detailInfoPopover = page.locator('[data-slot="detail-info-popover"]')
    await expect(detailInfoPopover).toBeVisible()
    await expect(detailInfoPopover.getByText(/Creada el /)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(detailInfoPopover).not.toBeVisible()

    // Desktop toggle hides and restores read-only left chords panel cleanly
    await page.getByRole('button', { name: 'Ocultar acordes' }).click()
    await expect(detailLeftPane).toHaveAttribute('data-state', 'closed')
    await expect(detailAside).not.toBeVisible()
    await page.getByRole('button', { name: 'Mostrar acordes (2)' }).click()
    await expect(detailLeftPane).toHaveAttribute('data-state', 'open')
    await expect(detailAside).toBeVisible()

    // Edit inherits persisted localStorage panel state (left collapsed, right open) across navigation & reload
    await page.getByRole('link', { name: 'Editar' }).click()
    await expect(page).toHaveURL(/\/chord-sheets\/[^/]+\/edit$/)
    await expect(leftPane).toHaveAttribute('data-state', 'closed')
    await expect(rightPane).toHaveAttribute('data-state', 'open')
    await expect(chordsSidebar).not.toBeVisible()
    await expect(metadataAside).toBeVisible()
    await page.reload()
    await expect(leftPane).toHaveAttribute('data-state', 'closed')
    await expect(rightPane).toHaveAttribute('data-state', 'open')
    await expect(chordsSidebar).not.toBeVisible()
    await expect(metadataAside).toBeVisible()

    // Verify lg (1024x720) clean adaptation when panel modes are back on 'auto' (Spec 007 FR-8)
    const editUrl = page.url()
    await page.getByRole('link', { name: 'Configuración' }).click()
    await expect(page).toHaveURL(/\/settings$/)
    await page.getByRole('button', { name: 'Restablecer preferencias' }).click()
    await page.getByRole('button', { name: 'Sí, restablecer' }).click()
    await expect(page.getByText('Preferencias restablecidas.')).toBeVisible()
    await page.setViewportSize({ width: 1024, height: 720 })
    await page.goto(editUrl)
    // On lg Edit, left chords panel starts open and right metadata panel starts collapsed
    await expect(leftPane).toHaveAttribute('data-state', 'open')
    await expect(rightPane).toHaveAttribute('data-state', 'closed')
    await expect(chordsSidebar).toBeVisible()
    await expect(metadataAside).not.toBeVisible()

    // Verify tablet (768x1024) zero overflow & paired toggles stay cleanly side-by-side
    await page.setViewportSize({ width: 768, height: 1024 })
    const tabletOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    )
    expect(tabletOverflow).toBe(false)
    const [tabChordsBox, tabInfoBox] = await Promise.all([
      page.locator('[data-slot="toggle-chords-panel"]').boundingBox(),
      page.locator('[data-slot="toggle-metadata-panel"]').boundingBox(),
    ])
    expect(tabChordsBox).not.toBeNull()
    expect(tabInfoBox).not.toBeNull()
    expect(tabChordsBox!.x).toBeLessThan(tabInfoBox!.x)
    expect(Math.abs(tabChordsBox!.y - tabInfoBox!.y)).toBeLessThan(4)

    // Verify Edit back link points to the chord sheets list, then Cancel back to Detail for 320px mobile checks
    await expect(
      page.getByRole('link', { name: /Volver a hojas de acordes/ }),
    ).toHaveAttribute('href', '/chord-sheets')
    await page.getByRole('link', { name: 'Cancelar' }).click()
    await expect(page).toHaveURL(/\/chord-sheets\/[^/]+$/)
    await page.setViewportSize({ width: 320, height: 640 })
    const detailMobileOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    )
    expect(detailMobileOverflow).toBe(false)

    await page.locator('[data-slot="toggle-detail-chords-panel"]').click()
    const detailChordsDrawer = page.locator('[data-slot="detail-chords-drawer"]')
    await expect(detailChordsDrawer).toBeVisible()
    await expect(detailChordsDrawer).toHaveAttribute('data-side', 'left')
    await expect(detailChordsDrawer.getByText('Suena como A')).toBeVisible()
    await expect(
      detailChordsDrawer.getByRole('button', { name: /Insertar/ }),
    ).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(detailChordsDrawer).not.toBeVisible()

    // Open Edit at 320px → zero page overflow + dual Sheet drawers (left Chords + right Metadata)
    await page.getByRole('link', { name: 'Editar' }).click()
    await expect(page).toHaveURL(/\/chord-sheets\/[^/]+\/edit$/)

    const mobileOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    )
    expect(mobileOverflow).toBe(false)

    // Open right Metadata Sheet (side="right") → displays hydrated sheet name
    await page.locator('[data-slot="toggle-metadata-panel"]').click()
    const metadataDrawer = page.getByRole('dialog')
    await expect(metadataDrawer).toBeVisible()
    await expect(metadataDrawer).toHaveAttribute('data-side', 'right')
    await expect(metadataDrawer.getByLabel(/Nombre/)).toHaveValue(
      'Acústica con Capo',
    )
    await page.keyboard.press('Escape')
    await expect(metadataDrawer).not.toBeVisible()

    // Open left Chords Sheet (side="left"), switch to Biblioteca, insert C and Em while Sheet stays open
    await page.locator('[data-slot="toggle-chords-panel"]').click()
    const chordsDrawer = page.getByRole('dialog')
    await expect(chordsDrawer).toBeVisible()
    await expect(chordsDrawer).toHaveAttribute('data-side', 'left')

    await chordsDrawer.getByRole('tab', { name: 'Biblioteca' }).click()
    await chordsDrawer
      .getByRole('button', { name: 'Insertar acorde C', exact: true })
      .click()
    await expect(chordsDrawer).toBeVisible()
    await expect(page.getByText('Acorde C insertado.')).toBeVisible()

    await chordsDrawer.getByRole('button', { name: 'E', exact: true }).click()
    await chordsDrawer
      .getByRole('button', { name: 'Insertar acorde Em', exact: true })
      .click()
    await expect(chordsDrawer).toBeVisible()

    // Switch to "En esta hoja" tab inside drawer → shows all 4 chords
    await chordsDrawer.getByRole('tab', { name: /En esta hoja/ }).click()
    await expect(
      chordsDrawer.getByRole('heading', { name: 'Em', exact: true }),
    ).toBeVisible()

    // Close drawer via Escape → focus returns to Contenido with inserted bracketed chords
    await page.keyboard.press('Escape')
    await expect(chordsDrawer).not.toBeVisible()
    await expect(page.getByRole('textbox', { name: /Contenido/ })).toBeFocused()
    await expect(page.getByRole('textbox', { name: /Contenido/ })).toHaveValue(
      '[G] [D] [C] [Em] ',
    )
  })

  test('AC-20..AC-22 (v1.5.0): quick structure sections, monospace hybrid ChordPro reader, visual transposition syncing sidebar & hiding FR-9 banner, desktop hovercard + synced click modal, submit-with-pending-transposition Aplicar y guardar, and 320px mobile tap modal with zero overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.goto('/login')
    await signInWithEmulator(page, 'musico.lector@example.com', 'Valeria')
    await page.goto('/chord-sheets/new')

    await page.getByLabel(/Nombre/).fill('Lector Interactivo')

    // Insert [Intro] via quick-action section button, then write hybrid inline & space-aligned chords
    await page.getByRole('button', { name: 'Insertar sección Intro' }).click()
    const contentInput = page.getByRole('textbox', { name: /Contenido/ })
    await expect(contentInput).toHaveValue('[Intro]\n')
    await contentInput.fill(
      '[Intro]\n[Em]   [Bm]   [Am]   [Em]\n\n[Verso]\n[Em]Me quieren agi[Bm]tar\n[Am]Soy como una [G]roca',
    )
    await contentInput.evaluate((el: HTMLTextAreaElement) => {
      el.focus()
      el.setSelectionRange(el.value.length, el.value.length)
    })
    await contentInput.press('ArrowRight')
    await page.getByRole('button', { name: 'Insertar sección Coro' }).click()
    await expect(contentInput).toHaveValue(/\[Coro\]\n$/)

    // FR-9 inline banner suggests Em before visual transposition
    await expect(page.getByText('Tonalidad detectada: Em')).toBeVisible()

    // Switch to Read mode: section buttons hidden, monospace reader visible, left sidebar "+ Insertar" disabled
    await page.locator('[data-slot="view-mode-read"]').click()
    await expect(
      page.locator('[data-slot="section-quick-actions"]'),
    ).toHaveCount(0)
    await expect(
      page.locator('[data-slot="chord-sheet-reader"]'),
    ).toBeVisible()
    await expect(
      page.locator('[data-slot="sidebar-read-mode-hint"]'),
    ).toBeVisible()

    // Switch left panel to "En esta hoja" and verify "+ Insertar" is disabled in Read mode
    const chordsSidebar = page.getByRole('complementary', {
      name: 'Herramientas de acordes',
    })
    await chordsSidebar.getByRole('tab', { name: /En esta hoja/ }).click()
    await expect(
      chordsSidebar.getByRole('button', { name: 'Insertar acorde Em' }),
    ).toBeDisabled()

    // Transpose +2 visually: F#m/C#m/Bm/A rendered, sidebar synced ("Vista transpuesta (+2 st)"), FR-9 banner hidden
    const transposeUp = page.getByRole('button', { name: 'Subir un semitono' })
    await transposeUp.click()
    await transposeUp.click()
    await expect(page.locator('[data-slot="transpose-offset-value"]')).toHaveText(
      '+2 st',
    )
    await expect(page.getByText('Tonalidad detectada: Em')).toHaveCount(0)
    await expect(
      chordsSidebar.locator('[data-slot="used-chords-transpose-notice"]'),
    ).toHaveText('Vista transpuesta (+2 st)')

    // Scale reading font in Editor Read mode -> syncs to Detail via shared localStorage preference
    await page.getByRole('button', { name: 'Aumentar tamaño del texto' }).click()
    await expect(
      page.locator('[data-slot="reader-font-scale-value"]'),
    ).toHaveText('119%')
    await expect(
      page.locator('[data-slot="chord-sheet-reader"]'),
    ).toHaveAttribute('data-font-scale', 'lg')

    // Desktop mouse hover on transposed chord "A" (original "G") → floating hovercard visible, Escape dismisses (WCAG 1.4.13)
    const readerAButton = page
      .locator('[data-slot="reader-chord-button"][data-chord="A"]')
      .first()
    await readerAButton.hover()
    const hoverCard = page.locator('[data-slot="chord-preview-hover-card"]')
    await expect(hoverCard).toBeVisible()
    await expect(hoverCard.getByText('Original: G')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(hoverCard).toHaveCount(0)

    // Click transposed chord "A" → centered Dialog opens, cycle voicing 1/3 -> 2/3, close, verify sidebar reflects 2/3!
    await readerAButton.click()
    const chordModal = page.locator('[data-slot="chord-diagram-modal"]')
    await expect(chordModal).toBeVisible()
    await expect(chordModal.getByText('Original: G')).toBeVisible()
    await chordModal
      .getByRole('button', { name: 'Siguiente posición de A' })
      .click()
    await expect(chordModal.getByText('2/3')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(chordModal).not.toBeVisible()

    const sidebarACard = chordsSidebar
      .getByRole('heading', { name: 'A', exact: true })
      .locator('xpath=ancestor::article[@data-slot="chord-diagram-card"]')
    await expect(sidebarACard.getByText('2/3')).toBeVisible()

    // Click Save with unapplied +2 → prompts "Aplicar y guardar" → chains to KeyDetectionDialog (F#m) → saves transposed!
    await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()
    const pendingDialog = page.getByRole('alertdialog')
    await expect(pendingDialog).toBeVisible()
    await expect(
      pendingDialog.getByText('Tienes una transposición visual sin aplicar'),
    ).toBeVisible()
    await pendingDialog
      .getByRole('button', { name: 'Aplicar y guardar' })
      .click()

    const keyDialog = page.getByRole('alertdialog')
    await expect(keyDialog).toBeVisible()
    await keyDialog.getByRole('button', { name: 'Usar F#m y guardar' }).click()

    await expect(page).toHaveURL(/\/chord-sheets\/(?!new$)[^/]+$/)
    await expect(page.getByText('Tonalidad: F#m')).toBeVisible()
    // Shared reading font scale (119% / lg) set in Editor Read mode is automatically active in Detail
    await expect(
      page.locator('[data-slot="detail-font-scale-value"]'),
    ).toHaveText('119%')
    const savedDetailReader = page.locator('[data-slot="chord-sheet-reader"]')
    await expect(savedDetailReader).toBeVisible()
    await expect(savedDetailReader).toHaveAttribute('data-font-scale', 'lg')
    await expect(
      savedDetailReader
        .locator('[data-slot="reader-chord-button"][data-chord="F#m"]')
        .first(),
    ).toBeVisible()
    await expect(
      savedDetailReader
        .locator('[data-slot="reader-chord-button"][data-chord="C#m"]')
        .first(),
    ).toBeVisible()
    await expect(savedDetailReader).toContainText('Me quieren agi')
    await expect(savedDetailReader).toContainText('tar')

    // Mobile 320x640 check in Edit: scrollable section bar + Read tap modal with zero horizontal page overflow
    const dismissToast = page.getByRole('button', {
      name: 'Cerrar notificación',
    })
    if (await dismissToast.isVisible()) {
      await dismissToast.click()
      await expect(dismissToast).toHaveCount(0)
    }
    await page.setViewportSize({ width: 320, height: 640 })
    await page.getByRole('link', { name: 'Editar' }).click()
    await expect(page).toHaveURL(/\/chord-sheets\/[^/]+\/edit$/)
    await expect(
      page.locator('[data-slot="chord-sheet-content-editor"]'),
    ).toBeVisible()

    const writeMobileOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    )
    expect(writeMobileOverflow).toBe(false)

    await page.locator('[data-slot="view-mode-read"]').click()
    await expect(
      page.locator('[data-slot="reader-font-scale-value"]'),
    ).toHaveText('119%')
    // Scale up to xl (138%) on 320px mobile viewport and confirm zero page-level horizontal overflow
    await page.getByRole('button', { name: 'Aumentar tamaño del texto' }).click()
    await expect(
      page.locator('[data-slot="reader-font-scale-value"]'),
    ).toHaveText('138%')
    const readMobileOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    )
    expect(readMobileOverflow).toBe(false)

    await page
      .locator('[data-slot="reader-chord-button"][data-chord="F#m"]')
      .first()
      .click()
    await expect(
      page.locator('[data-slot="chord-diagram-modal"]'),
    ).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(
      page.locator('[data-slot="chord-diagram-modal"]'),
    ).not.toBeVisible()
  })

  test('Spec 008 (AC-1..AC-11): Piano chord sheets, Guitar→Piano capo conversion dialog, ?instrument= filter, Detail multi-instrument reading with capo adaptation & 1–5 piano fingerings, and 375px mobile reflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/login')
    await signInWithEmulator(page, 'musico.piano@example.com', 'Mateo')

    // 1) Create a native Piano chord sheet (Capotraste hidden, 1-column Piano SVG library, real two-hand slash chord G/B)
    await page.goto('/chord-sheets/new')
    await page.getByLabel(/Nombre/).fill('Balada en Piano')
    await selectRadixOption(page, 'Instrumento original', 'Piano')
    await expect(page.getByLabel('Capotraste')).toHaveCount(0)

    const chordsSidebar = page.getByRole('complementary', {
      name: 'Herramientas de acordes',
    })
    await expect(
      chordsSidebar.locator('[data-slot="piano-chord-diagram"]').first(),
    ).toBeVisible()

    await page
      .getByRole('textbox', { name: /Contenido/ })
      .fill('[Verso]\n[C]   [G/B]   [Am]\nMelodía en piano')
    await chordsSidebar.getByRole('tab', { name: /En esta hoja/ }).click()
    const usedPanel = chordsSidebar.locator('[data-slot="used-chords-panel"]')
    await expect(usedPanel.getByText('MI 5 · MD')).toBeVisible()
    await expect(
      usedPanel.locator('[data-slot="piano-bass-marker"]').first(),
    ).toBeVisible()

    await selectRadixOption(page, 'Tonalidad', 'C')
    await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()
    await expect(page).toHaveURL(/\/chord-sheets\/(?!new$)[^/]+$/)
    await expect(page.getByText('Instrumento original: Piano')).toBeVisible()
    await expect(page.getByText(/Capotraste:/)).toHaveCount(0)

    const detailAside = page.getByRole('complementary', {
      name: 'Acordes en esta hoja',
    })
    await expect(
      detailAside.locator('[data-slot="piano-chord-diagram"]').first(),
    ).toBeVisible()

    // Switch viewing instrument on Detail from Piano -> Guitarra
    const switcher = page.getByRole('group', {
      name: 'Instrumento de visualización',
    })
    await switcher.getByRole('button', { name: /Guitarra/ }).click()
    await expect(
      detailAside.locator('[data-slot="guitar-chord-diagram"]').first(),
    ).toBeVisible()
    await expect(detailAside.getByText('Digitación base')).toBeVisible()

    // 2) Create Guitar sheet with Capo 7, test GuitarToPianoCapoDialog (Cancel), save as Guitarra
    await page.goto('/chord-sheets/new')
    await page.getByLabel(/Nombre/).fill('Tema con Capo 7')
    await selectRadixOption(page, 'Tonalidad', 'Am')
    await selectRadixOption(page, 'Capotraste', 'Traste 7')
    await page
      .getByRole('textbox', { name: /Contenido/ })
      .fill('[Intro]\n[Am]   [G]   [G/B]\nLetra con capo 7')

    await selectRadixOption(page, 'Instrumento original', 'Piano')
    const capoDialog = page.getByRole('alertdialog')
    await expect(capoDialog).toBeVisible()
    await expect(capoDialog).toContainText('[Am] → [Em]')
    await expect(
      capoDialog.getByText('La tonalidad también se actualizará de Am a Em.'),
    ).toBeVisible()
    await capoDialog.getByRole('button', { name: 'Cancelar' }).click()
    await expect(capoDialog).not.toBeVisible()
    await expect(page.getByLabel('Instrumento original')).toContainText(
      'Guitarra',
    )

    await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()
    await expect(page).toHaveURL(/\/chord-sheets\/(?!new$)[^/]+$/)
    await expect(page.getByText('Instrumento original: Guitarra')).toBeVisible()
    await expect(page.getByText('Capotraste: Traste 7')).toBeVisible()

    // Toggle Detail to Piano -> automatic +7 capo adaptation ([Am] -> [Em], [G/B] -> [D/F#])
    await switcher.getByRole('button', { name: /Piano/ }).click()
    await expect(
      page.locator('[data-slot="detail-capo-adapted-badge"]'),
    ).toHaveText('Adaptado al tono real (capo 7)')
    await expect(page.locator('[data-slot="detail-key-badge"]')).toContainText(
      'Am',
    )
    await expect(page.locator('[data-slot="detail-key-badge"]')).toContainText(
      'Em',
    )
    await expect(
      page.locator('[data-slot="reader-chord-button"][data-chord="Em"]').first(),
    ).toBeVisible()
    await expect(
      page
        .locator('[data-slot="reader-chord-button"][data-chord="D/F#"]')
        .first(),
    ).toBeVisible()
    await expect(
      detailAside.locator('[data-slot="piano-chord-diagram"]').first(),
    ).toHaveAttribute('data-fingers', '1,3,5')

    // Combine with manual +2 st -> [F#m] and combined notice
    const transposeUp = page.getByRole('button', { name: 'Subir un semitono' })
    await transposeUp.click()
    await transposeUp.click()
    await expect(
      page.locator('[data-slot="detail-capo-adapted-badge"]'),
    ).toHaveText('Adaptado al tono real (capo 7) · +2 st')
    await expect(
      page
        .locator('[data-slot="reader-chord-button"][data-chord="F#m"]')
        .first(),
    ).toBeVisible()

    // 375px mobile reflow on Detail in Piano reading mode -> zero horizontal page overflow
    const dismissToast = page.getByRole('button', {
      name: 'Cerrar notificación',
    })
    if (await dismissToast.isVisible()) {
      await dismissToast.click()
      await expect(dismissToast).toHaveCount(0)
    }
    await page.setViewportSize({ width: 375, height: 812 })
    const detailMobileOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    )
    expect(detailMobileOverflow).toBe(false)
    await page.setViewportSize({ width: 1440, height: 900 })

    // 3) Edit Tema con Capo 7 -> convert to Piano with "Transponer acordes" and verify rewrite, then cancel without saving
    await page.getByRole('link', { name: 'Editar' }).click()
    await expect(page).toHaveURL(/\/chord-sheets\/[^/]+\/edit$/)
    await selectRadixOption(page, 'Instrumento original', 'Piano')
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Transponer acordes' })
      .click()
    await expect(
      page.getByText('Instrumento cambiado a Piano y acordes transpuestos (+7 st).'),
    ).toBeVisible()
    await expect(page.getByLabel('Capotraste')).toHaveCount(0)
    await expect(page.getByLabel('Tonalidad')).toContainText('Em')
    await expect(page.getByRole('textbox', { name: /Contenido/ })).toHaveValue(
      '[Intro]\n[Em]   [D]   [D/F#]\nLetra con capo 7',
    )

    await page.getByRole('link', { name: 'Cancelar' }).click()
    await page.getByRole('button', { name: 'Salir sin guardar' }).click()

    // 4) List view: Instrumento original column, Piano filter (?instrument=piano) with reload persistence & 375px mobile reflow
    await page.goto('/chord-sheets')
    await expect(
      page.getByText(
        'Crea, consulta y organiza tus hojas de acordes para guitarra y piano.',
      ),
    ).toBeVisible()
    await expect(
      page.getByRole('columnheader', { name: 'Instrumento original' }),
    ).toBeVisible()
    await expect(page.getByText('Balada en Piano')).toBeVisible()
    await expect(page.getByText('Tema con Capo 7')).toBeVisible()

    await selectRadixOption(page, 'Instrumento original', 'Piano')
    await expect(page).toHaveURL(/instrument=piano/)
    await expect(page.getByText('Balada en Piano')).toBeVisible()
    await expect(page.getByText('Tema con Capo 7')).toHaveCount(0)

    await page.reload()
    await expect(page).toHaveURL(/instrument=piano/)
    await expect(page.getByText('Balada en Piano')).toBeVisible()
    await expect(page.getByText('Tema con Capo 7')).toHaveCount(0)

    await page.getByRole('button', { name: 'Limpiar filtros' }).click()
    await expect(page.getByText('Tema con Capo 7')).toBeVisible()

    await page.setViewportSize({ width: 375, height: 812 })
    const listMobileOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    )
    expect(listMobileOverflow).toBe(false)
  })

  test('Spec 011: detects unbracketed chords in Write & Read modes, supports 1-click Adjust + Undo, atomic submit chain, and zero false positives on lyrics', async ({
    page,
  }) => {
    await page.goto('/login')
    await signInWithEmulator(page, 'musico.spec011@example.com', 'Spec 011 User')
    await expect(page).toHaveURL(/\/$/)

    await page.goto('/chord-sheets/new')
    await expect(page).toHaveURL(/\/chord-sheets\/new$/)

    const contentInput = page.getByRole('textbox', { name: /Contenido/ })
    await page.getByLabel(/Nombre/).fill('Canción Sin Corchetes')

    // Lyric false-positive traps trigger ZERO banner
    await contentInput.fill(
      'Am G C F sin corchetes\nA veces miro al cielo\nE imagino el mar',
    )
    await expect(
      page.getByRole('region', { name: 'Sugerencia de acordes sin corchetes' }),
    ).toHaveCount(0)

    // Paste real chord lines over lyrics -> banner appears in Write & Read
    const rawSong = 'Am       G\nMe quieren agitar\nC       F\nMe incitan a gritar'
    await contentInput.fill(rawSong)

    const banner = page.getByRole('region', {
      name: 'Sugerencia de acordes sin corchetes',
    })
    await expect(banner).toBeVisible()
    await expect(banner).toContainText(
      'Detectamos 4 acordes sin corchetes (Am, G, C, F)',
    )

    // Switch to Read mode -> banner stays visible & 1-click adjusts chords into interactive pills
    await page.getByRole('button', { name: 'Lectura' }).click()
    await expect(banner).toBeVisible()
    await banner.getByRole('button', { name: 'Ajustar acordes' }).click()

    await expect(banner).toHaveCount(0)
    await expect(
      page.locator('[data-slot="reader-chord-button"]'),
    ).toHaveCount(4)
    await expect(page.getByText('Tonalidad detectada: Am')).toBeVisible()

    // Click Deshacer in toast -> restores raw content cleanly
    await page.getByRole('button', { name: 'Deshacer' }).click()
    await expect(banner).toBeVisible()

    // Submit -> "Ajustar y guardar" -> chains into KeyDetectionDialog -> Cancel leaves content untouched
    await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Ajustar y guardar' })
      .click()
    await expect(
      page.getByRole('alertdialog').getByText('Tonalidad detectada: Am'),
    ).toBeVisible()
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Cancelar' })
      .click()
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
    await expect(banner).toBeVisible()

    // Submit again -> accept both UnbracketedChordsDialog & KeyDetectionDialog -> lands on Detail with chords + key Am
    await page.getByRole('button', { name: 'Guardar hoja de acordes' }).click()
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Ajustar y guardar' })
      .click()
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Usar Am y guardar' })
      .click()

    await expect(page).toHaveURL(/\/chord-sheets\/[^/]+$/)
    await expect(page.getByText('Tonalidad: Am')).toBeVisible()
    await expect(
      page.locator('[data-slot="reader-chord-button"]'),
    ).toHaveCount(4)
  })
})
