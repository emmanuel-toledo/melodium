import type { ReaderFontScale } from '@/shared/constants/preferences'
import { usePreferencesStore } from '@/shared/stores/preferences.store'
import {
  getFontScalePercentage,
  PLAYBACK_FOCAL_RATIO,
  playbackSpeedToPixelsPerSecond,
  resolveActiveBlockIndex,
  type PlaybackBlockRect,
} from './playbackContent'

export interface PlaybackEngineSnapshot {
  readonly isPlaying: boolean
  readonly isAtEnd: boolean
  readonly activeHighlightIndex: number
  readonly isVerticallyScrollable: boolean
  readonly leadOutHeightPx: number
  readonly isFullscreen: boolean
  readonly canFullscreen: boolean
}

export interface CreatePlaybackEngineOptions {
  readonly onReachEnd?: () => void
  readonly onFullscreenChange?: (isFullscreen: boolean) => void
}

export interface PlaybackScrollMetrics {
  readonly scrollTop: number
  readonly maxScrollTop: number
}

export interface PlaybackEngine {
  subscribe: (listener: () => void) => () => void
  getSnapshot: () => PlaybackEngineSnapshot
  getScrollMetrics: () => PlaybackScrollMetrics
  attachRoot: (element: HTMLElement | null) => () => void
  attachScrollContainer: (element: HTMLElement | null) => () => void
  attachLinesContainer: (element: HTMLElement | null) => () => void
  play: () => boolean
  pause: () => boolean
  togglePlay: () => boolean
  scrollToTop: () => void
  adjustScrollTopBy: (deltaPx: number) => void
  setSessionSpeed: (speed: number) => void
  setSessionFontScale: (
    fontScale: ReaderFontScale,
    options?: { recalculate?: boolean },
  ) => void
  recalculateLayout: () => void
  toggleFullscreen: () => void
  destroy: () => void
}

const MANUAL_SCROLL_SETTLE_MS = 180
const DRIFT_THRESHOLD_PX = 1.5
const VERTICAL_SCROLL_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'PageUp',
  'PageDown',
  'Home',
  'End',
])

function detectCanFullscreen(): boolean {
  if (typeof document === 'undefined') return false
  return (
    document.fullscreenEnabled === true &&
    typeof document.documentElement?.requestFullscreen === 'function'
  )
}

function detectIsFullscreen(): boolean {
  if (typeof document === 'undefined') return false
  return Boolean(document.fullscreenElement)
}

function snapshotEquals(
  a: PlaybackEngineSnapshot,
  b: PlaybackEngineSnapshot,
): boolean {
  return (
    a.isPlaying === b.isPlaying &&
    a.isAtEnd === b.isAtEnd &&
    a.activeHighlightIndex === b.activeHighlightIndex &&
    a.isVerticallyScrollable === b.isVerticallyScrollable &&
    a.leadOutHeightPx === b.leadOutHeightPx &&
    a.isFullscreen === b.isFullscreen &&
    a.canFullscreen === b.canFullscreen
  )
}

/**
 * Pure zero-React imperative playback controller (`Spec 010 FR-5..FR-7`):
 * - Sub-pixel float `virtualScrollTop` rAF auto-scroll accumulator.
 * - Subscribes to `usePreferencesStore` inside `attachRoot` for cold-load
 *   speed/font-scale/highlight hydration without overriding user session edits.
 * - Inertia-safe manual scroll handoff via `scrollend` + `180ms` inactivity
 *   fallback + `window` `pointerup` while leaving horizontal `scrollLeft` untouched.
 * - Independent `[data-slot="playback-lines"]` `ResizeObserver` computing
 *   `isVerticallyScrollable`, exact `32%` conditional `leadOutHeightPx`, and
 *   active highlight index with snapshot diffing (zero per-pixel React re-renders).
 * - Automatic Screen Wake Lock acquisition/release & Fullscreen API lifecycle.
 */
export function createPlaybackEngine(
  options: CreatePlaybackEngineOptions = {},
): PlaybackEngine {
  const initialStore = usePreferencesStore.getState()

  let isPlaying = false
  let isAtEnd = false
  let activeHighlightIndex = initialStore.playbackHighlightEnabled ? 0 : -1
  let isVerticallyScrollable = false
  let leadOutHeightPx = 0
  let canFullscreen = detectCanFullscreen()
  let isFullscreen = detectIsFullscreen()

  let highlightEnabled = initialStore.playbackHighlightEnabled
  let sessionSpeedOverride: number | null = null
  let sessionFontScaleOverride: ReaderFontScale | null = null
  let effectiveSpeed = initialStore.playbackScrollSpeed
  let effectiveFontScale: ReaderFontScale = initialStore.readerFontScale

  let rootEl: HTMLElement | null = null
  let scrollEl: HTMLElement | null = null
  let linesEl: HTMLElement | null = null

  let rafId: number | null = null
  let lastFrameTime: number | null = null
  let virtualScrollTop = 0
  let lastAppliedScrollTop = 0

  let isPointerDown = false
  let isTouchActive = false
  let isUserScrollCoasting = false
  let isScrollingToTop = false
  let settleTimerId: ReturnType<typeof setTimeout> | null = null

  let wakeLockSentinel: WakeLockSentinel | null = null
  let wakeLockToken = 0
  let isDisposed = false

  const listeners = new Set<() => void>()

  let snapshot: PlaybackEngineSnapshot = {
    isPlaying,
    isAtEnd,
    activeHighlightIndex,
    isVerticallyScrollable,
    leadOutHeightPx,
    isFullscreen,
    canFullscreen,
  }

  const emitSnapshot = () => {
    if (isDisposed) return
    const next: PlaybackEngineSnapshot = {
      isPlaying,
      isAtEnd,
      activeHighlightIndex,
      isVerticallyScrollable,
      leadOutHeightPx,
      isFullscreen,
      canFullscreen,
    }
    if (snapshotEquals(snapshot, next)) return
    snapshot = next
    for (const listener of listeners) {
      listener()
    }
  }

  const clearSettleTimer = () => {
    if (settleTimerId !== null) {
      clearTimeout(settleTimerId)
      settleTimerId = null
    }
  }

  const stopLoop = () => {
    if (rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId)
    }
    rafId = null
    lastFrameTime = null
  }

  const releaseWakeLock = () => {
    wakeLockToken += 1
    if (!wakeLockSentinel) return
    const sentinel = wakeLockSentinel
    wakeLockSentinel = null
    void sentinel.release().catch(() => {})
  }

  const acquireWakeLock = async () => {
    if (
      !isPlaying ||
      isDisposed ||
      typeof navigator === 'undefined' ||
      !('wakeLock' in navigator) ||
      typeof navigator.wakeLock?.request !== 'function'
    ) {
      return
    }
    if (wakeLockSentinel && !wakeLockSentinel.released) return

    const token = ++wakeLockToken
    try {
      const sentinel = await navigator.wakeLock.request('screen')
      if (token !== wakeLockToken || !isPlaying || isDisposed) {
        void sentinel.release().catch(() => {})
        return
      }
      wakeLockSentinel = sentinel
      sentinel.addEventListener(
        'release',
        () => {
          if (wakeLockSentinel === sentinel) {
            wakeLockSentinel = null
          }
        },
        { once: true },
      )
    } catch {
      /* Degrade silently when Wake Lock is unsupported or denied (`EC-11`). */
    }
  }

  const getMaxScrollTop = (): number => {
    if (!scrollEl) return 0
    return Math.max(0, scrollEl.scrollHeight - scrollEl.clientHeight)
  }

  const getScrollMetrics = (): PlaybackScrollMetrics => ({
    scrollTop: scrollEl ? scrollEl.scrollTop : 0,
    maxScrollTop: getMaxScrollTop(),
  })

  const measureBlockRects = (): {
    rects: PlaybackBlockRect[]
    contentTopOffset: number
  } => {
    if (!scrollEl) return { rects: [], contentTopOffset: 0 }

    const blockElements = scrollEl.querySelectorAll<HTMLElement>(
      '[data-playback-highlight-index]',
    )
    if (blockElements.length === 0) {
      return { rects: [], contentTopOffset: 0 }
    }

    const containerRect = scrollEl.getBoundingClientRect()
    const scrollTop = scrollEl.scrollTop
    const useViewportRects = containerRect.height > 0
    const rects: PlaybackBlockRect[] = []

    for (const el of blockElements) {
      const rawIndex = el.dataset.playbackHighlightIndex
      const index = rawIndex !== undefined ? Number.parseInt(rawIndex, 10) : -1
      if (!Number.isFinite(index) || index < 0) continue

      const elRect = el.getBoundingClientRect()
      const hasMeasuredRect = useViewportRects && elRect.height > 0
      const top = hasMeasuredRect
        ? elRect.top - containerRect.top + scrollTop
        : el.offsetTop
      const bottom = hasMeasuredRect
        ? elRect.bottom - containerRect.top + scrollTop
        : el.offsetTop + el.offsetHeight

      rects.push({ index, top, bottom })
    }

    const contentTopOffset =
      rects.length > 0
        ? Math.max(
            0,
            Math.min(rects[0].top, scrollEl.clientHeight * PLAYBACK_FOCAL_RATIO),
          )
        : 0

    return { rects, contentTopOffset }
  }

  const syncHighlight = () => {
    if (!highlightEnabled) {
      activeHighlightIndex = -1
      return
    }
    if (!scrollEl) {
      return
    }
    const { rects, contentTopOffset } = measureBlockRects()
    activeHighlightIndex = resolveActiveBlockIndex(
      rects,
      scrollEl.scrollTop,
      getMaxScrollTop(),
      scrollEl.clientHeight,
      contentTopOffset,
    )
  }

  const settleManualScroll = () => {
    clearSettleTimer()
    if (isPointerDown || isTouchActive) return
    isUserScrollCoasting = false
    if (scrollEl) {
      virtualScrollTop = scrollEl.scrollTop
      lastAppliedScrollTop = scrollEl.scrollTop
    }
    lastFrameTime = null
  }

  const markManualScrollActivity = () => {
    isUserScrollCoasting = true
    clearSettleTimer()
    settleTimerId = setTimeout(settleManualScroll, MANUAL_SCROLL_SETTLE_MS)
  }

  const reachEnd = () => {
    stopLoop()
    isPlaying = false
    isAtEnd = true
    isUserScrollCoasting = false
    clearSettleTimer()
    releaseWakeLock()
    syncHighlight()
    emitSnapshot()
    options.onReachEnd?.()
  }

  const pauseInternal = (): boolean => {
    const wasPlaying = isPlaying
    stopLoop()
    isPlaying = false
    isUserScrollCoasting = false
    isScrollingToTop = false
    clearSettleTimer()
    releaseWakeLock()
    emitSnapshot()
    return wasPlaying
  }

  const recalculateLayout = () => {
    if (isDisposed) return
    if (!scrollEl) {
      if (!highlightEnabled) {
        activeHighlightIndex = -1
        leadOutHeightPx = 0
        emitSnapshot()
      }
      return
    }

    const clientHeight = scrollEl.clientHeight
    let nextScrollable = false
    let nextLeadOut = 0

    if (linesEl) {
      const linesRectHeight = linesEl.getBoundingClientRect().height
      const linesHeight =
        linesRectHeight > 0 ? linesRectHeight : linesEl.scrollHeight
      const paddingHost = linesEl.parentElement ?? scrollEl
      const computed =
        typeof window !== 'undefined'
          ? window.getComputedStyle(paddingHost)
          : null
      const topPadding = Number.parseFloat(computed?.paddingTop ?? '') || 0
      const bottomPadding =
        Number.parseFloat(computed?.paddingBottom ?? '') || 0

      if (clientHeight > 0 && linesHeight > 0) {
        const naturalContentHeight = linesHeight + topPadding + bottomPadding
        nextScrollable = naturalContentHeight > clientHeight + 1
      } else {
        nextScrollable = scrollEl.scrollHeight > clientHeight + 1
      }

      if (highlightEnabled && nextScrollable && clientHeight > 0) {
        nextLeadOut = Math.max(
          0,
          Math.round(
            clientHeight * (1 - PLAYBACK_FOCAL_RATIO) - bottomPadding,
          ),
        )
      }
    } else {
      nextScrollable = scrollEl.scrollHeight > clientHeight + 1
      if (highlightEnabled && nextScrollable && clientHeight > 0) {
        nextLeadOut = Math.max(
          0,
          Math.round(clientHeight * (1 - PLAYBACK_FOCAL_RATIO)),
        )
      }
    }

    const wasScrollable = isVerticallyScrollable
    isVerticallyScrollable = nextScrollable
    leadOutHeightPx = nextLeadOut

    if (wasScrollable && !nextScrollable && isPlaying) {
      // Content shrank to fit viewport while playing: pause cleanly (`EC-9`).
      stopLoop()
      isPlaying = false
      isAtEnd = false
      isUserScrollCoasting = false
      clearSettleTimer()
      releaseWakeLock()
    } else if (!nextScrollable) {
      isAtEnd = false
    } else {
      const maxScrollTop = getMaxScrollTop()
      if (isAtEnd && scrollEl.scrollTop < maxScrollTop - 2) {
        isAtEnd = false
      }
    }

    syncHighlight()
    emitSnapshot()
  }

  const tick = (now: number) => {
    if (!isPlaying || !scrollEl || isDisposed) {
      rafId = null
      return
    }

    if (isPointerDown || isTouchActive || isUserScrollCoasting) {
      lastFrameTime = null
      rafId = requestAnimationFrame(tick)
      return
    }

    if (lastFrameTime === null) {
      lastFrameTime = now
      rafId = requestAnimationFrame(tick)
      return
    }

    const dt = Math.min(Math.max(0, (now - lastFrameTime) / 1000), 0.1)
    lastFrameTime = now

    const maxScrollTop = getMaxScrollTop()
    if (maxScrollTop <= 1) {
      pauseInternal()
      return
    }

    const pxPerSec = playbackSpeedToPixelsPerSecond(
      effectiveSpeed,
      getFontScalePercentage(effectiveFontScale),
    )

    virtualScrollTop = Math.min(maxScrollTop, virtualScrollTop + pxPerSec * dt)
    // Exclusively update vertical `scrollTop`; never touch horizontal `scrollLeft` (`EC-4`).
    scrollEl.scrollTop = virtualScrollTop
    lastAppliedScrollTop = scrollEl.scrollTop

    syncHighlight()

    if (
      virtualScrollTop >= maxScrollTop - 0.5 ||
      scrollEl.scrollTop >= maxScrollTop - 0.5
    ) {
      reachEnd()
      return
    }

    emitSnapshot()
    rafId = requestAnimationFrame(tick)
  }

  const play = (): boolean => {
    if (!scrollEl || isDisposed) return false

    recalculateLayout()
    const maxScrollTop = getMaxScrollTop()
    if (maxScrollTop <= 1) {
      isPlaying = false
      isAtEnd = false
      emitSnapshot()
      return false
    }

    isScrollingToTop = false

    // Cancel any active browser smooth scroll before starting rAF auto-scroll.
    if (typeof scrollEl.scrollTo === 'function') {
      scrollEl.scrollTo({
        top: scrollEl.scrollTop,
        left: scrollEl.scrollLeft,
        behavior: 'instant',
      })
    }

    if (isAtEnd || scrollEl.scrollTop >= maxScrollTop - 0.5) {
      virtualScrollTop = 0
      scrollEl.scrollTop = 0
      lastAppliedScrollTop = scrollEl.scrollTop
      isAtEnd = false
    } else {
      virtualScrollTop = scrollEl.scrollTop
      lastAppliedScrollTop = scrollEl.scrollTop
    }

    isPlaying = true
    isUserScrollCoasting = false
    clearSettleTimer()
    lastFrameTime = null
    syncHighlight()
    emitSnapshot()
    void acquireWakeLock()
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(tick)
    }
    return true
  }

  const togglePlay = (): boolean => {
    if (isPlaying) {
      pauseInternal()
      return false
    }
    return play()
  }

  const scrollToTop = () => {
    if (!scrollEl) return

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const behavior: ScrollBehavior =
      isPlaying || reducedMotion ? 'instant' : 'smooth'

    isScrollingToTop = behavior === 'smooth' && scrollEl.scrollTop > 2
    virtualScrollTop = 0
    if (typeof scrollEl.scrollTo === 'function') {
      scrollEl.scrollTo({ top: 0, left: 0, behavior })
      if (behavior === 'instant') {
        scrollEl.scrollTop = 0
        scrollEl.scrollLeft = 0
      }
    } else {
      scrollEl.scrollTop = 0
      scrollEl.scrollLeft = 0
    }

    lastAppliedScrollTop = scrollEl.scrollTop
    isAtEnd = false
    isUserScrollCoasting = false
    clearSettleTimer()
    lastFrameTime = null
    syncHighlight()
    emitSnapshot()
  }

  const adjustScrollTopBy = (deltaPx: number) => {
    if (!scrollEl || !Number.isFinite(deltaPx) || deltaPx === 0) return

    const maxScrollTop = getMaxScrollTop()
    const nextTop = Math.min(
      maxScrollTop,
      Math.max(0, scrollEl.scrollTop + deltaPx),
    )
    scrollEl.scrollTop = nextTop
    const applied = scrollEl.scrollTop
    virtualScrollTop = applied
    lastAppliedScrollTop = applied

    if (isAtEnd && maxScrollTop > 1 && applied < maxScrollTop - 2) {
      isAtEnd = false
    }

    syncHighlight()
    emitSnapshot()
  }

  const setSessionSpeed = (speed: number) => {
    sessionSpeedOverride = speed
    effectiveSpeed = speed
  }

  const setSessionFontScale = (
    fontScale: ReaderFontScale,
    scaleOptions?: { recalculate?: boolean },
  ) => {
    sessionFontScaleOverride = fontScale
    effectiveFontScale = fontScale
    if (scaleOptions?.recalculate !== false) {
      recalculateLayout()
    }
  }

  const toggleFullscreen = () => {
    canFullscreen = detectCanFullscreen()
    if (!canFullscreen || typeof document === 'undefined') return

    if (document.fullscreenElement) {
      if (typeof document.exitFullscreen === 'function') {
        void document.exitFullscreen().catch(() => {})
      }
      return
    }

    const target = rootEl ?? document.documentElement
    if (typeof target.requestFullscreen === 'function') {
      void target.requestFullscreen().catch(() => {})
    }
  }

  const attachRoot = (element: HTMLElement | null): (() => void) => {
    rootEl = element
    if (!element) {
      return () => {}
    }

    isDisposed = false
    canFullscreen = detectCanFullscreen()
    isFullscreen = detectIsFullscreen()
    emitSnapshot()

    const handleFullscreenChange = () => {
      const nextFullscreen = detectIsFullscreen()
      const changed = nextFullscreen !== isFullscreen
      isFullscreen = nextFullscreen
      canFullscreen = detectCanFullscreen()
      emitSnapshot()
      if (changed) {
        options.onFullscreenChange?.(nextFullscreen)
      }
    }

    const handleVisibilityChange = () => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible' &&
        isPlaying
      ) {
        void acquireWakeLock()
      }
    }

    const unsubscribePrefs = usePreferencesStore.subscribe((state) => {
      if (sessionSpeedOverride === null) {
        effectiveSpeed = state.playbackScrollSpeed
      }
      if (sessionFontScaleOverride === null) {
        const scaleChanged = effectiveFontScale !== state.readerFontScale
        effectiveFontScale = state.readerFontScale
        if (scaleChanged) {
          recalculateLayout()
        }
      }
      if (highlightEnabled !== state.playbackHighlightEnabled) {
        highlightEnabled = state.playbackHighlightEnabled
        recalculateLayout()
      }
    })

    if (typeof document !== 'undefined') {
      document.addEventListener('fullscreenchange', handleFullscreenChange)
      document.addEventListener('visibilitychange', handleVisibilityChange)
    }

    return () => {
      unsubscribePrefs()
      if (typeof document !== 'undefined') {
        document.removeEventListener('fullscreenchange', handleFullscreenChange)
        document.removeEventListener('visibilitychange', handleVisibilityChange)
        // Automatically exit browser fullscreen on route leave/unmount (`FR-1`, `EC-11`).
        if (
          document.fullscreenElement &&
          typeof document.exitFullscreen === 'function'
        ) {
          void document.exitFullscreen().catch(() => {})
        }
      }
      rootEl = null
      isDisposed = true
      pauseInternal()
    }
  }

  const attachScrollContainer = (element: HTMLElement | null): (() => void) => {
    scrollEl = element
    if (!element) {
      return () => {}
    }

    virtualScrollTop = element.scrollTop
    lastAppliedScrollTop = element.scrollTop

    const handleScroll = () => {
      if (!scrollEl) return
      const currentTop = scrollEl.scrollTop
      const maxScrollTop = getMaxScrollTop()

      if (isPlaying) {
        if (Math.abs(currentTop - lastAppliedScrollTop) > DRIFT_THRESHOLD_PX) {
          virtualScrollTop = currentTop
          lastAppliedScrollTop = currentTop
          markManualScrollActivity()
        }
        if (maxScrollTop > 1 && currentTop >= maxScrollTop - 0.5) {
          reachEnd()
          return
        }
      } else {
        virtualScrollTop = currentTop
        lastAppliedScrollTop = currentTop
        if (isScrollingToTop) {
          if (currentTop <= 2) {
            isScrollingToTop = false
          }
          isAtEnd = false
        } else if (maxScrollTop > 1 && currentTop >= maxScrollTop - 0.5) {
          isAtEnd = true
        } else if (isAtEnd && maxScrollTop > 1 && currentTop < maxScrollTop - 2) {
          isAtEnd = false
        }
      }

      syncHighlight()
      emitSnapshot()
    }

    const handleScrollEnd = () => {
      isScrollingToTop = false
      if (!isPlaying) return
      settleManualScroll()
    }

    const handleWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) > 0) {
        isScrollingToTop = false
      }
      if (!isPlaying) return
      // Allow horizontal-only wheel scrolling concurrently without pausing vertical auto-scroll (`EC-4`).
      if (Math.abs(event.deltaY) > 0) {
        markManualScrollActivity()
      }
    }

    const handleTouchStart = () => {
      isScrollingToTop = false
      isTouchActive = true
      clearSettleTimer()
    }

    const handleTouchEnd = () => {
      if (!isTouchActive) return
      isTouchActive = false
      if (isPlaying) {
        markManualScrollActivity()
      }
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      isScrollingToTop = false
      isPointerDown = true
    }

    const handleWindowPointerUp = () => {
      if (!isPointerDown) return
      isPointerDown = false
      if (isPlaying) {
        if (isUserScrollCoasting) {
          markManualScrollActivity()
        } else {
          settleManualScroll()
        }
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (VERTICAL_SCROLL_KEYS.has(event.key)) {
        isScrollingToTop = false
      }
      if (!isPlaying) return
      if (VERTICAL_SCROLL_KEYS.has(event.key)) {
        markManualScrollActivity()
      }
    }

    element.addEventListener('scroll', handleScroll, { passive: true })
    element.addEventListener('scrollend', handleScrollEnd, { passive: true })
    element.addEventListener('wheel', handleWheel, { passive: true })
    element.addEventListener('touchstart', handleTouchStart, { passive: true })
    element.addEventListener('touchend', handleTouchEnd, { passive: true })
    element.addEventListener('touchcancel', handleTouchEnd, { passive: true })
    element.addEventListener('pointerdown', handlePointerDown, { passive: true })
    element.addEventListener('keydown', handleKeyDown)
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerup', handleWindowPointerUp, {
        passive: true,
      })
      window.addEventListener('pointercancel', handleWindowPointerUp, {
        passive: true,
      })
    }

    let resizeObserver: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        recalculateLayout()
      })
      resizeObserver.observe(element)
    }

    recalculateLayout()

    return () => {
      element.removeEventListener('scroll', handleScroll)
      element.removeEventListener('scrollend', handleScrollEnd)
      element.removeEventListener('wheel', handleWheel)
      element.removeEventListener('touchstart', handleTouchStart)
      element.removeEventListener('touchend', handleTouchEnd)
      element.removeEventListener('touchcancel', handleTouchEnd)
      element.removeEventListener('pointerdown', handlePointerDown)
      element.removeEventListener('keydown', handleKeyDown)
      if (typeof window !== 'undefined') {
        window.removeEventListener('pointerup', handleWindowPointerUp)
        window.removeEventListener('pointercancel', handleWindowPointerUp)
      }
      resizeObserver?.disconnect()
      if (scrollEl === element) {
        scrollEl = null
      }
      isPointerDown = false
      isTouchActive = false
      isUserScrollCoasting = false
      isScrollingToTop = false
      clearSettleTimer()
      stopLoop()
    }
  }

  const attachLinesContainer = (element: HTMLElement | null): (() => void) => {
    linesEl = element
    if (!element) {
      return () => {}
    }

    let resizeObserver: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        recalculateLayout()
      })
      resizeObserver.observe(element)
    }

    recalculateLayout()

    return () => {
      resizeObserver?.disconnect()
      if (linesEl === element) {
        linesEl = null
      }
    }
  }

  const destroy = () => {
    isDisposed = true
    pauseInternal()
    listeners.clear()
  }

  return {
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getSnapshot: () => snapshot,
    getScrollMetrics,
    attachRoot,
    attachScrollContainer,
    attachLinesContainer,
    play,
    pause: pauseInternal,
    togglePlay,
    scrollToTop,
    adjustScrollTopBy,
    setSessionSpeed,
    setSessionFontScale,
    recalculateLayout,
    toggleFullscreen,
    destroy,
  }
}
