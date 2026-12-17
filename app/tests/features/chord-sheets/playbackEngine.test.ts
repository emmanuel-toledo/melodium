import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_PREFERENCES } from '@/shared/constants/preferences'
import { usePreferencesStore } from '@/shared/stores/preferences.store'
import { createPlaybackEngine } from '@/features/chord-sheets/utils/playbackEngine'

interface MockStageElements {
  root: HTMLDivElement
  scrollEl: HTMLDivElement
  linesEl: HTMLDivElement
  setMetrics: (opts: {
    clientHeight: number
    scrollHeight: number
    linesHeight: number
  }) => void
}

function createMockStage(blockCount = 4): MockStageElements {
  const root = document.createElement('div')
  const scrollEl = document.createElement('div')
  const contentEl = document.createElement('div')
  const linesEl = document.createElement('div')

  let clientHeight = 500
  let scrollHeight = 1500
  let linesHeight = 1200

  Object.defineProperty(scrollEl, 'clientHeight', {
    configurable: true,
    get: () => clientHeight,
  })
  Object.defineProperty(scrollEl, 'scrollHeight', {
    configurable: true,
    get: () => scrollHeight,
  })
  Object.defineProperty(linesEl, 'scrollHeight', {
    configurable: true,
    get: () => linesHeight,
  })
  scrollEl.getBoundingClientRect = () =>
    ({
      top: 0,
      bottom: clientHeight,
      left: 0,
      right: 800,
      width: 800,
      height: clientHeight,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect
  linesEl.getBoundingClientRect = () =>
    ({
      top: 0,
      bottom: linesHeight,
      left: 0,
      right: 800,
      width: 800,
      height: linesHeight,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect

  for (let i = 0; i < blockCount; i += 1) {
    const block = document.createElement('div')
    block.dataset.playbackHighlightIndex = String(i)
    const top = i * 250 + 20
    const bottom = top + 60
    block.getBoundingClientRect = () =>
      ({
        top: top - scrollEl.scrollTop,
        bottom: bottom - scrollEl.scrollTop,
        left: 0,
        right: 800,
        width: 800,
        height: 60,
        x: 0,
        y: top - scrollEl.scrollTop,
        toJSON: () => ({}),
      }) as DOMRect
    linesEl.appendChild(block)
  }

  contentEl.appendChild(linesEl)
  scrollEl.appendChild(contentEl)
  root.appendChild(scrollEl)
  document.body.appendChild(root)

  return {
    root,
    scrollEl,
    linesEl,
    setMetrics: (opts) => {
      clientHeight = opts.clientHeight
      scrollHeight = opts.scrollHeight
      linesHeight = opts.linesHeight
    },
  }
}

describe('playbackEngine', () => {
  let rafQueue: Array<{ id: number; cb: FrameRequestCallback }> = []
  let nextRafId = 1
  let resizeCallbacks: Array<() => void> = []

  const flushRafFrame = (timestamp: number) => {
    const pending = [...rafQueue]
    rafQueue = []
    for (const item of pending) {
      item.cb(timestamp)
    }
  }

  beforeEach(() => {
    vi.useFakeTimers()
    rafQueue = []
    nextRafId = 1
    resizeCallbacks = []

    usePreferencesStore.setState({ ...DEFAULT_PREFERENCES })

    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((cb: FrameRequestCallback) => {
        const id = nextRafId++
        rafQueue.push({ id, cb })
        return id
      }),
    )
    vi.stubGlobal(
      'cancelAnimationFrame',
      vi.fn((id: number) => {
        rafQueue = rafQueue.filter((item) => item.id !== id)
      }),
    )
    vi.stubGlobal(
      'ResizeObserver',
      class {
        private cb: () => void
        constructor(cb: ResizeObserverCallback) {
          this.cb = () => cb([], this as unknown as ResizeObserver)
          resizeCallbacks.push(this.cb)
        }
        observe() {}
        unobserve() {}
        disconnect() {
          resizeCallbacks = resizeCallbacks.filter((item) => item !== this.cb)
        }
      },
    )
  })

  afterEach(() => {
    document.body.innerHTML = ''
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('accumulates sub-pixel scrollTop smoothly on 120Hz frames without touching scrollLeft, reaches end, resets isAtEnd on scroll up, and restarts cleanly', () => {
    const onReachEnd = vi.fn()
    const stage = createMockStage(4)
    const engine = createPlaybackEngine({ onReachEnd })

    const detachRoot = engine.attachRoot(stage.root)
    const detachScroll = engine.attachScrollContainer(stage.scrollEl)
    const detachLines = engine.attachLinesContainer(stage.linesEl)

    // Scrollable song computes exact 32% lead-out (`500 * 0.68 = 340`)
    expect(engine.getSnapshot().isVerticallyScrollable).toBe(true)
    expect(engine.getSnapshot().leadOutHeightPx).toBe(340)

    // Set slowest speed 1 (12 px/s) and horizontal offset
    engine.setSessionSpeed(1)
    stage.scrollEl.scrollLeft = 140

    expect(engine.play()).toBe(true)
    expect(engine.getSnapshot().isPlaying).toBe(true)

    // 120Hz frames (~8.33ms = 0.1px/frame): after 20 frames (166.7ms) -> ~2px progress
    flushRafFrame(0)
    for (let i = 1; i <= 20; i += 1) {
      flushRafFrame(i * 8.333)
    }
    expect(stage.scrollEl.scrollTop).toBeGreaterThan(1.5)
    expect(stage.scrollEl.scrollLeft).toBe(140)

    // Jump speed to 10 (180 px/s) and advance until bottom (maxScrollTop = 1000)
    engine.setSessionSpeed(10)
    let t = 200
    for (let i = 0; i < 120 && engine.getSnapshot().isPlaying; i += 1) {
      t += 80
      flushRafFrame(t)
    }

    expect(engine.getSnapshot().isPlaying).toBe(false)
    expect(engine.getSnapshot().isAtEnd).toBe(true)
    expect(engine.getSnapshot().activeHighlightIndex).toBe(3)
    expect(onReachEnd).toHaveBeenCalledTimes(1)

    // Manual scroll back UP clears isAtEnd immediately (EC-5)
    stage.scrollEl.scrollTop = 400
    stage.scrollEl.dispatchEvent(new Event('scroll'))
    expect(engine.getSnapshot().isAtEnd).toBe(false)

    // Scroll to bottom again -> pressing play restarts from top (scrollTop=0)
    stage.scrollEl.scrollTop = 1000
    stage.scrollEl.dispatchEvent(new Event('scroll'))
    engine.play()
    expect(stage.scrollEl.scrollTop).toBe(0)
    expect(engine.getSnapshot().isPlaying).toBe(true)

    // Dual-axis scrollToTop resets BOTH scrollTop and scrollLeft (EC-4)
    stage.scrollEl.scrollTop = 250
    stage.scrollEl.scrollLeft = 90
    expect(engine.getScrollMetrics()).toEqual({
      scrollTop: 250,
      maxScrollTop: 1000,
    })
    engine.scrollToTop()
    expect(stage.scrollEl.scrollTop).toBe(0)
    expect(stage.scrollEl.scrollLeft).toBe(0)
    expect(engine.getScrollMetrics()).toEqual({
      scrollTop: 0,
      maxScrollTop: 1000,
    })

    detachLines()
    detachScroll()
    detachRoot()
    expect(engine.getScrollMetrics()).toEqual({
      scrollTop: 0,
      maxScrollTop: 0,
    })
    engine.destroy()
  })

  it('yields during manual vertical scroll / touch inertia / scrollbar drag, resumes forward from new position via scrollend or 180ms fallback, and ignores horizontal-only wheel', () => {
    const stage = createMockStage(4)
    const engine = createPlaybackEngine()
    const detachRoot = engine.attachRoot(stage.root)
    const detachScroll = engine.attachScrollContainer(stage.scrollEl)
    const detachLines = engine.attachLinesContainer(stage.linesEl)

    engine.setSessionSpeed(5) // 62 px/s
    engine.play()
    flushRafFrame(0)
    flushRafFrame(100) // ~6.2px
    expect(stage.scrollEl.scrollTop).toBeGreaterThan(5)

    // Horizontal-only wheel does NOT interrupt vertical auto-scroll (EC-4)
    stage.scrollEl.dispatchEvent(
      new WheelEvent('wheel', { deltaX: 40, deltaY: 0 }),
    )
    const beforeHorizontal = stage.scrollEl.scrollTop
    flushRafFrame(200)
    expect(stage.scrollEl.scrollTop).toBeGreaterThan(beforeHorizontal)

    // User manually scrolls down to 390 (focalY = 390 + 160 = 550, center of block 2 [520, 580])
    stage.scrollEl.dispatchEvent(
      new WheelEvent('wheel', { deltaX: 0, deltaY: 120 }),
    )
    stage.scrollEl.scrollTop = 390
    stage.scrollEl.dispatchEvent(new Event('scroll'))
    expect(engine.getSnapshot().activeHighlightIndex).toBe(2)

    // Frame during coasting MUST NOT snap back or overwrite scrollTop
    flushRafFrame(260)
    expect(stage.scrollEl.scrollTop).toBe(390)

    // Native scrollend settles -> next frames advance forward from 390 (never snapping back!)
    stage.scrollEl.dispatchEvent(new Event('scrollend'))
    flushRafFrame(300)
    flushRafFrame(400)
    expect(stage.scrollEl.scrollTop).toBeGreaterThan(394)

    // Touch drag pauses while finger is down, then settles via 180ms fallback if scrollend doesn't fire
    stage.scrollEl.dispatchEvent(new Event('touchstart'))
    stage.scrollEl.scrollTop = 300
    stage.scrollEl.dispatchEvent(new Event('scroll'))
    flushRafFrame(500)
    expect(stage.scrollEl.scrollTop).toBe(300)

    stage.scrollEl.dispatchEvent(new Event('touchend'))
    flushRafFrame(550)
    expect(stage.scrollEl.scrollTop).toBe(300)

    vi.advanceTimersByTime(185)
    flushRafFrame(700)
    flushRafFrame(800)
    expect(stage.scrollEl.scrollTop).toBeGreaterThan(304)

    // Pointer scrollbar drag released on window resumes cleanly
    stage.scrollEl.dispatchEvent(
      new Event('pointerdown'),
    )
    stage.scrollEl.scrollTop = 450
    stage.scrollEl.dispatchEvent(new Event('scroll'))
    window.dispatchEvent(new Event('pointerup'))
    vi.advanceTimersByTime(185)
    flushRafFrame(1000)
    flushRafFrame(1100)
    expect(stage.scrollEl.scrollTop).toBeGreaterThan(454)

    detachLines()
    detachScroll()
    detachRoot()
    engine.destroy()
  })

  it('syncs cold-load store updates until session overrides lock, supports atomic adjustScrollTopBy, and auto-pauses when content shrinks below viewport (EC-1, EC-9)', () => {
    const stage = createMockStage(4)
    const engine = createPlaybackEngine()
    const detachRoot = engine.attachRoot(stage.root)
    const detachScroll = engine.attachScrollContainer(stage.scrollEl)
    const detachLines = engine.attachLinesContainer(stage.linesEl)

    // Cold-load store hydration updates speed and highlight reactively before session override
    usePreferencesStore.setState({
      playbackScrollSpeed: 10,
      playbackHighlightEnabled: false,
    })
    expect(engine.getSnapshot().activeHighlightIndex).toBe(-1)
    expect(engine.getSnapshot().leadOutHeightPx).toBe(0)

    usePreferencesStore.setState({ playbackHighlightEnabled: true })
    expect(engine.getSnapshot().activeHighlightIndex).toBe(0)
    expect(engine.getSnapshot().leadOutHeightPx).toBe(340)

    engine.play()
    // Atomic adjustScrollTopBy shifts scrollTop without triggering manual-scroll drift pause
    stage.scrollEl.scrollTop = 200
    engine.adjustScrollTopBy(-52)
    expect(stage.scrollEl.scrollTop).toBe(148)
    flushRafFrame(0)
    flushRafFrame(100)
    expect(stage.scrollEl.scrollTop).toBeGreaterThan(158) // 180 px/s * 0.1s = +18px

    // Locking session speed isolates engine from later store updates
    engine.setSessionSpeed(1)
    usePreferencesStore.setState({ playbackScrollSpeed: 10 })
    const beforeSlow = stage.scrollEl.scrollTop
    flushRafFrame(200)
    expect(stage.scrollEl.scrollTop - beforeSlow).toBeLessThan(3) // 12 px/s * 0.1s = 1.2px

    // Content shrinks below viewport (scrollable true -> false) -> auto-pauses & leadOut becomes 0
    stage.setMetrics({ clientHeight: 500, scrollHeight: 400, linesHeight: 350 })
    resizeCallbacks.forEach((cb) => cb())
    expect(engine.getSnapshot().isVerticallyScrollable).toBe(false)
    expect(engine.getSnapshot().leadOutHeightPx).toBe(0)
    expect(engine.getSnapshot().isPlaying).toBe(false)

    // Pressing play on short non-scrollable song returns false cleanly (EC-1)
    expect(engine.play()).toBe(false)
    expect(engine.getSnapshot().isPlaying).toBe(false)

    detachLines()
    detachScroll()
    detachRoot()
    engine.destroy()
  })

  it('manages Fullscreen API toggle, fullscreenchange notifications, automatic unmount exitFullscreen, and Screen Wake Lock lifecycle (EC-11)', async () => {
    const onFullscreenChange = vi.fn()
    const stage = createMockStage(4)

    let fsElement: Element | null = null
    const requestFullscreenMock = vi.fn(async () => {
      fsElement = stage.root
      document.dispatchEvent(new Event('fullscreenchange'))
    })
    const exitFullscreenMock = vi.fn(async () => {
      fsElement = null
      document.dispatchEvent(new Event('fullscreenchange'))
    })

    Object.defineProperty(document, 'fullscreenEnabled', {
      configurable: true,
      get: () => true,
    })
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => fsElement,
    })
    Object.defineProperty(document, 'exitFullscreen', {
      configurable: true,
      value: exitFullscreenMock,
    })
    Object.defineProperty(document.documentElement, 'requestFullscreen', {
      configurable: true,
      value: requestFullscreenMock,
    })
    stage.root.requestFullscreen = requestFullscreenMock

    const releaseWakeLockMock = vi.fn(async () => {})
    const wakeLockRequestMock = vi.fn(async () => ({
      released: false,
      release: releaseWakeLockMock,
      addEventListener: vi.fn(),
    }))
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request: wakeLockRequestMock },
    })

    const engine = createPlaybackEngine({ onFullscreenChange })
    const detachRoot = engine.attachRoot(stage.root)
    const detachScroll = engine.attachScrollContainer(stage.scrollEl)
    const detachLines = engine.attachLinesContainer(stage.linesEl)

    expect(engine.getSnapshot().canFullscreen).toBe(true)
    engine.toggleFullscreen()
    await Promise.resolve()
    expect(requestFullscreenMock).toHaveBeenCalledTimes(1)
    expect(engine.getSnapshot().isFullscreen).toBe(true)
    expect(onFullscreenChange).toHaveBeenCalledWith(true)

    // Starting playback acquires Wake Lock; pausing releases it
    engine.play()
    await Promise.resolve()
    expect(wakeLockRequestMock).toHaveBeenCalledWith('screen')

    engine.pause()
    await Promise.resolve()
    expect(releaseWakeLockMock).toHaveBeenCalledTimes(1)

    // Route leave / unmount automatically calls document.exitFullscreen() if still active
    detachLines()
    detachScroll()
    detachRoot()
    expect(exitFullscreenMock).toHaveBeenCalledTimes(1)

    engine.destroy()
  })

  it('covers togglePlay, setSessionFontScale, vertical keydown handoff, smooth scrollToTop, Wake Lock visibilitychange re-acquire & rejection, fullscreen exit toggle, and null/no-lines attachments', async () => {
    const stage = createMockStage(4)
    const scrollToMock = vi.fn((opts?: ScrollToOptions) => {
      if (opts?.top !== undefined) stage.scrollEl.scrollTop = opts.top
      if (opts?.left !== undefined) stage.scrollEl.scrollLeft = opts.left
    })
    stage.scrollEl.scrollTo = scrollToMock as typeof stage.scrollEl.scrollTo

    const releaseHolder: { cb: (() => void) | null } = { cb: null }
    const wakeLockRequestMock = vi
      .fn()
      .mockResolvedValueOnce({
        released: false,
        release: vi.fn(async () => {}),
        addEventListener: (_evt: string, cb: () => void) => {
          releaseHolder.cb = cb
        },
      })
      .mockRejectedValueOnce(new Error('NotAllowedError'))
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request: wakeLockRequestMock },
    })

    let fsElement: Element | null = null
    const exitFullscreenMock = vi.fn(async () => {
      fsElement = null
      document.dispatchEvent(new Event('fullscreenchange'))
    })
    const requestFullscreenMock = vi.fn(async () => {
      fsElement = stage.root
      document.dispatchEvent(new Event('fullscreenchange'))
    })
    Object.defineProperty(document, 'fullscreenEnabled', {
      configurable: true,
      get: () => true,
    })
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => fsElement,
    })
    Object.defineProperty(document, 'exitFullscreen', {
      configurable: true,
      value: exitFullscreenMock,
    })
    Object.defineProperty(document.documentElement, 'requestFullscreen', {
      configurable: true,
      value: requestFullscreenMock,
    })
    stage.root.requestFullscreen = requestFullscreenMock

    const engine = createPlaybackEngine()
    // Null attachments degrade cleanly
    engine.attachRoot(null)()
    engine.attachScrollContainer(null)()
    engine.attachLinesContainer(null)()
    engine.adjustScrollTopBy(0)

    const detachRoot = engine.attachRoot(stage.root)
    const detachScroll = engine.attachScrollContainer(stage.scrollEl)

    // Without linesEl attached, engine falls back cleanly to scrollEl.scrollHeight
    expect(engine.getSnapshot().isVerticallyScrollable).toBe(true)
    expect(engine.getSnapshot().leadOutHeightPx).toBe(340)

    // togglePlay starts & stops cleanly; Wake Lock release + visibilitychange re-acquire & rejection handled
    expect(engine.togglePlay()).toBe(true)
    await Promise.resolve()
    expect(wakeLockRequestMock).toHaveBeenCalledTimes(1)

    // OS releases Wake Lock -> visibilitychange visible re-acquires (and swallows rejection silently)
    releaseHolder.cb?.()
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    })
    document.dispatchEvent(new Event('visibilitychange'))
    await Promise.resolve()
    expect(wakeLockRequestMock).toHaveBeenCalledTimes(2)

    // Vertical scroll key yields cleanly while playing
    stage.scrollEl.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown' }),
    )
    flushRafFrame(0)
    flushRafFrame(50)
    vi.advanceTimersByTime(185)

    // setSessionFontScale locks font scale and recalculates layout
    engine.setSessionFontScale('xl')
    usePreferencesStore.setState({ readerFontScale: 'sm' })

    // Toggle fullscreen ON then OFF via toggleFullscreen()
    engine.toggleFullscreen()
    await Promise.resolve()
    expect(engine.getSnapshot().isFullscreen).toBe(true)
    engine.toggleFullscreen()
    await Promise.resolve()
    expect(exitFullscreenMock).toHaveBeenCalledTimes(1)
    expect(engine.getSnapshot().isFullscreen).toBe(false)

    // togglePlay pauses; smooth scrollToTop runs while paused
    expect(engine.togglePlay()).toBe(false)
    stage.scrollEl.scrollTop = 240
    engine.scrollToTop()
    expect(scrollToMock).toHaveBeenCalledWith({
      top: 0,
      left: 0,
      behavior: 'smooth',
    })

    // Reaching end via manual scroll while playing auto-pauses and sets isAtEnd
    engine.play()
    stage.scrollEl.scrollTop = 1000
    stage.scrollEl.dispatchEvent(new Event('scroll'))
    expect(engine.getSnapshot().isPlaying).toBe(false)
    expect(engine.getSnapshot().isAtEnd).toBe(true)

    detachScroll()
    detachRoot()
    engine.destroy()
  })

  it('enforces maxScrollTop <= 1 threshold, guards smooth scrollToTop against isAtEnd flicker, and isolates StrictMode/unmount disposal cleanly', () => {
    const stage = createMockStage(4)
    let pendingScrollTo: ScrollToOptions | null = null
    stage.scrollEl.scrollTo = vi.fn((opts?: ScrollToOptions) => {
      pendingScrollTo = opts ?? null
    }) as typeof stage.scrollEl.scrollTo

    const engine = createPlaybackEngine()
    const detachRoot = engine.attachRoot(stage.root)
    const detachScroll = engine.attachScrollContainer(stage.scrollEl)
    const detachLines = engine.attachLinesContainer(stage.linesEl)

    // 1. Sub-pixel 1px overflow (maxScrollTop === 1) must be treated as non-scrollable & play() returns false
    stage.setMetrics({ clientHeight: 500, scrollHeight: 501, linesHeight: 501 })
    resizeCallbacks.forEach((cb) => cb())
    expect(engine.getSnapshot().isVerticallyScrollable).toBe(false)
    expect(engine.play()).toBe(false)

    // Restore scrollable height
    stage.setMetrics({ clientHeight: 500, scrollHeight: 1500, linesHeight: 1200 })
    resizeCallbacks.forEach((cb) => cb())
    expect(engine.getSnapshot().isVerticallyScrollable).toBe(true)

    // 2. Reach bottom while paused -> scrollToTop() starts smooth scroll without flickering isAtEnd back to true mid-flight
    stage.scrollEl.scrollTop = 1000
    stage.scrollEl.dispatchEvent(new Event('scroll'))
    expect(engine.getSnapshot().isAtEnd).toBe(true)

    engine.scrollToTop()
    expect(pendingScrollTo).toEqual({ top: 0, left: 0, behavior: 'smooth' })
    expect(engine.getSnapshot().isAtEnd).toBe(false)

    // Intermediate scroll events near bottom during smooth scroll MUST NOT re-assert isAtEnd
    stage.scrollEl.scrollTop = 999.8
    stage.scrollEl.dispatchEvent(new Event('scroll'))
    expect(engine.getSnapshot().isAtEnd).toBe(false)

    // Arriving at top (or scrollend) finishes smooth scroll cleanly
    stage.scrollEl.scrollTop = 0
    stage.scrollEl.dispatchEvent(new Event('scroll'))
    expect(engine.getSnapshot().isAtEnd).toBe(false)

    // 3. Re-attaching root after unmount (StrictMode simulation) resets isDisposed and allows playback again
    detachLines()
    detachScroll()
    detachRoot()
    expect(engine.play()).toBe(false)

    const detachRoot2 = engine.attachRoot(stage.root)
    const detachScroll2 = engine.attachScrollContainer(stage.scrollEl)
    const detachLines2 = engine.attachLinesContainer(stage.linesEl)
    expect(engine.play()).toBe(true)
    expect(engine.getSnapshot().isPlaying).toBe(true)

    detachLines2()
    detachScroll2()
    detachRoot2()
    engine.destroy()
  })
})
