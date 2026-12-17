import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

interface Rgb {
  r: number
  g: number
  b: number
}

function oklchToSrgb(L: number, C: number, hDeg: number): Rgb {
  const hRad = (hDeg * Math.PI) / 180
  const a = C * Math.cos(hRad)
  const b = C * Math.sin(hRad)

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b
  const s_ = L - 0.0894841775 * a - 1.291485548 * b

  const l = l_ * l_ * l_
  const m = m_ * m_ * m_
  const s = s_ * s_ * s_

  const rLin = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
  const gLin = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
  const bLin = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s

  const toGamma = (v: number): number => {
    const clamped = Math.min(1, Math.max(0, v))
    return clamped <= 0.0031308
      ? 12.92 * clamped
      : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055
  }

  return { r: toGamma(rLin), g: toGamma(gLin), b: toGamma(bLin) }
}

function toLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}

function relativeLuminance(rgb: Rgb): number {
  return (
    0.2126 * toLinear(rgb.r) +
    0.7152 * toLinear(rgb.g) +
    0.0722 * toLinear(rgb.b)
  )
}

function contrastRatio(fg: Rgb, bg: Rgb): number {
  const l1 = relativeLuminance(fg)
  const l2 = relativeLuminance(bg)
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

function blendAlpha(fg: Rgb, alpha: number, bg: Rgb): Rgb {
  return {
    r: fg.r * alpha + bg.r * (1 - alpha),
    g: fg.g * alpha + bg.g * (1 - alpha),
    b: fg.b * alpha + bg.b * (1 - alpha),
  }
}

function parseOklch(value: string): Rgb {
  const match = /oklch\(\s*([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)\s*\)/.exec(value)
  if (!match) {
    throw new Error(`Could not parse OKLCH token: ${value}`)
  }
  return oklchToSrgb(Number(match[1]), Number(match[2]), Number(match[3]))
}

function parseAllOklch(value: string): Rgb[] {
  const regex = /oklch\(\s*([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)\s*\)/g
  const results: Rgb[] = []
  let match: RegExpExecArray | null
  while ((match = regex.exec(value)) !== null) {
    results.push(oklchToSrgb(Number(match[1]), Number(match[2]), Number(match[3])))
  }
  if (results.length === 0) {
    throw new Error(`Could not parse OKLCH tokens from: ${value}`)
  }
  return results
}

function extractCssBlock(css: string, selector: string): Record<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(`(?:^|\\n)${escaped}\\s*\\{([\\s\\S]*?)\\n\\}`, 'm')
  const match = regex.exec(css)
  if (!match) {
    throw new Error(`Missing CSS block for selector: ${selector}`)
  }
  const tokens: Record<string, string> = {}
  const propRegex = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi
  let propMatch: RegExpExecArray | null
  while ((propMatch = propRegex.exec(match[1])) !== null) {
    tokens[propMatch[1]] = propMatch[2].trim()
  }
  return tokens
}

describe('Design System WCAG 2.2 AA sRGB contrast matrix (app/src/index.css & slider.tsx)', () => {
  const css = readFileSync(
    path.resolve(process.cwd(), 'src/index.css'),
    'utf8',
  )
  const sliderSource = readFileSync(
    path.resolve(process.cwd(), 'src/shared/components/shadcn/ui/slider.tsx'),
    'utf8',
  )

  const rootTokens = extractCssBlock(css, ':root')
  const darkTokens = extractCssBlock(css, '.dark')

  const accents = ['violet', 'indigo', 'emerald', 'amber', 'coral'] as const

  it('meets WCAG 2.2 AA (>= 4.5:1 text / >= 3.0:1 UI) across all 5 OKLCH palettes in both light and dark modes', () => {
    const lightBg = parseOklch(rootTokens['--background'])
    const lightCard = parseOklch(rootTokens['--card'])
    const darkBg = parseOklch(darkTokens['--background'])
    const darkCard = parseOklch(darkTokens['--card'])
    const pureWhite: Rgb = { r: 1, g: 1, b: 1 }

    for (const accent of accents) {
      const lightPalette =
        accent === 'violet'
          ? rootTokens
          : { ...rootTokens, ...extractCssBlock(css, `:root[data-accent='${accent}']`) }
      const darkPalette =
        accent === 'violet'
          ? darkTokens
          : { ...darkTokens, ...extractCssBlock(css, `.dark[data-accent='${accent}']`) }

      // Light mode checks
      const lPrimary = parseOklch(lightPalette['--primary'])
      const lPrimaryFg = parseOklch(lightPalette['--primary-foreground'])
      const lAccent = parseOklch(lightPalette['--accent'])
      const lAccentFg = parseOklch(lightPalette['--accent-foreground'])
      const lSidebarPrimary = parseOklch(lightPalette['--sidebar-primary'])
      const lSidebarPrimaryFg = parseOklch(
        lightPalette['--sidebar-primary-foreground'],
      )
      const lRing = parseOklch(lightPalette['--ring'])
      const lBrandGradientStops = parseAllOklch(lightPalette['--brand-gradient'])
      const lBrandGradientInk = parseOklch(lightPalette['--brand-gradient-ink'])
      const lPillBg = blendAlpha(lPrimary, 0.14, lightCard)
      const lActiveRowBg = blendAlpha(lPrimary, 0.08, lightBg)
      const lActiveRowPillBg = blendAlpha(
        lPrimary,
        0.14,
        blendAlpha(lightBg, 0.9, lActiveRowBg),
      )

      expect(contrastRatio(lPrimaryFg, lPrimary), `${accent} light button`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(lPrimary, lightBg), `${accent} light primary on bg`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(lPrimary, lPillBg), `${accent} light primary pill`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(lPrimary, lActiveRowPillBg), `${accent} light playback active pill`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(lAccentFg, lAccent), `${accent} light accent`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(lSidebarPrimaryFg, lSidebarPrimary), `${accent} light sidebar primary`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(lRing, lightBg), `${accent} light focus ring on bg`).toBeGreaterThanOrEqual(3.0)
      expect(contrastRatio(lRing, lightCard), `${accent} light focus ring on card`).toBeGreaterThanOrEqual(3.0)
      expect(lBrandGradientStops.length, `${accent} brand gradient stops`).toBe(2)
      for (const [idx, stop] of lBrandGradientStops.entries()) {
        expect(contrastRatio(pureWhite, stop), `${accent} brand gradient stop ${idx} with #fff`).toBeGreaterThanOrEqual(7.0)
      }
      expect(contrastRatio(lBrandGradientInk, pureWhite), `${accent} brand-gradient-ink on #fff`).toBeGreaterThanOrEqual(7.0)

      // Dark mode checks
      const dPrimary = parseOklch(darkPalette['--primary'])
      const dPrimaryFg = parseOklch(darkPalette['--primary-foreground'])
      const dAccent = parseOklch(darkPalette['--accent'])
      const dAccentFg = parseOklch(darkPalette['--accent-foreground'])
      const dSidebarPrimary = parseOklch(darkPalette['--sidebar-primary'])
      const dSidebarPrimaryFg = parseOklch(
        darkPalette['--sidebar-primary-foreground'],
      )
      const dRing = parseOklch(darkPalette['--ring'])
      const dPillOnCard = blendAlpha(dPrimary, 0.22, darkCard)
      const dActiveRowPillBg = blendAlpha(dPrimary, 0.22, darkBg)

      expect(contrastRatio(dPrimaryFg, dPrimary), `${accent} dark button`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(dPrimary, darkBg), `${accent} dark primary on bg`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(dPrimary, darkCard), `${accent} dark primary on card`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(dPrimary, dPillOnCard), `${accent} dark primary pill on card`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(dPrimary, dActiveRowPillBg), `${accent} dark playback active pill`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(dAccentFg, dAccent), `${accent} dark accent`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(dSidebarPrimaryFg, dSidebarPrimary), `${accent} dark sidebar primary`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(dRing, darkBg), `${accent} dark focus ring on bg`).toBeGreaterThanOrEqual(3.0)
      expect(contrastRatio(dRing, darkCard), `${accent} dark focus ring on card`).toBeGreaterThanOrEqual(3.0)
    }
  })

  it('meets WCAG 2.2 AA (>= 4.5:1) for light (bg-destructive/10) and dark (bg-destructive/15 and bg-destructive/20) destructive badges', () => {
    const lightBg = parseOklch(rootTokens['--background'])
    const lightDestructive = parseOklch(rootTokens['--destructive'])
    const lightBadgeBg = blendAlpha(lightDestructive, 0.1, lightBg)
    expect(contrastRatio(lightDestructive, lightBadgeBg)).toBeGreaterThanOrEqual(4.5)

    const darkBg = parseOklch(darkTokens['--background'])
    const darkCard = parseOklch(darkTokens['--card'])
    const darkDestructive = parseOklch(darkTokens['--destructive'])
    const darkBadge15Bg = blendAlpha(darkDestructive, 0.15, darkBg)
    const darkBadge20Bg = blendAlpha(darkDestructive, 0.2, darkBg)
    const darkBadge20OnCard = blendAlpha(darkDestructive, 0.2, darkCard)
    expect(contrastRatio(darkDestructive, darkBadge15Bg)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(darkDestructive, darkBadge20Bg)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(darkDestructive, darkBadge20OnCard)).toBeGreaterThanOrEqual(4.5)
  })

  it('meets WCAG 1.4.11 (>= 3.0:1) for Slider track border contrast in light and dark modes', () => {
    expect(sliderSource).toContain('border-muted-foreground/80')
    expect(sliderSource).toContain('dark:border-muted-foreground/70')

    const lightBg = parseOklch(rootTokens['--background'])
    const lightMutedFg = parseOklch(rootTokens['--muted-foreground'])
    const lightTrackBorder = blendAlpha(lightMutedFg, 0.8, lightBg)
    expect(contrastRatio(lightTrackBorder, lightBg)).toBeGreaterThanOrEqual(3.0)

    const darkBg = parseOklch(darkTokens['--background'])
    const darkCard = parseOklch(darkTokens['--card'])
    const darkMutedFg = parseOklch(darkTokens['--muted-foreground'])
    const darkTrackOnBg = blendAlpha(darkMutedFg, 0.7, darkBg)
    const darkTrackOnCard = blendAlpha(darkMutedFg, 0.7, darkCard)
    expect(contrastRatio(darkTrackOnBg, darkBg)).toBeGreaterThanOrEqual(3.0)
    expect(contrastRatio(darkTrackOnCard, darkCard)).toBeGreaterThanOrEqual(3.0)
  })
})
