import { useCallback, useId, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  PanelBottomOpen,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
} from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@/shared/components/shadcn/ui/alert'
import { Button } from '@/shared/components/shadcn/ui/button'
import { Skeleton } from '@/shared/components/shadcn/ui/skeleton'
import {
  DEFAULT_READER_FONT_SCALE,
  READER_FONT_SCALES,
  type ReaderFontScale,
} from '@/shared/constants/preferences'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { usePreferencesStore } from '@/shared/stores/preferences.store'
import { useSessionStore } from '@/shared/stores/session.store'
import { useChordSheet } from '../apis/queries/chordSheet.queries'
import { ChordSheetNotFound } from '../components/common/ChordSheetNotFound'
import { PlaybackCanvas } from '../components/playback/PlaybackCanvas'
import { PlaybackChordsPanel } from '../components/playback/PlaybackChordsPanel'
import { PlaybackControlBar } from '../components/playback/PlaybackControlBar'
import { PlaybackTopBar } from '../components/playback/PlaybackTopBar'
import { usePlaybackController } from '../hooks/usePlaybackController'
import type {
  ChordSheet,
  ChordSheetNavState,
} from '../interfaces/chordSheet.interface'
import {
  CHORD_SHEET_COPY,
  CHORD_SHEET_LIMITS,
  CHORD_SHEETS_ROUTES,
} from '../utils/chordSheetConstants'
import {
  computeReadingInstrumentState,
  formatSemitoneOffset,
  parseChordSheetDocument,
  transposeChordSheetContent,
  transposeMusicalKey,
} from '../utils/chordSheetContent'
import {
  extractUsedChords,
  extractUsedChordSymbols,
} from '../utils/extractUsedChords'
import {
  buildPlaybackBlocks,
  sanitizePlaybackNavState,
  sanitizePlaybackReturnTo,
} from '../utils/playbackContent'
import {
  clearPlaybackDetailReturnState,
  setPlaybackDetailReturnState,
} from '../utils/playbackDetailHandoff'

const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)'
const INTERACTIVE_KEYBOARD_SELECTOR =
  'button, a, input, textarea, select, [role="slider"], [role="switch"], [role="radio"], [role="dialog"], [contenteditable="true"]'

function PlaybackStageSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={CHORD_SHEET_COPY.playbackLoadingAriaLabel}
      data-slot="playback-loading"
      className="flex min-h-0 flex-1 flex-col bg-background"
    >
      <div className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-border/80 px-4 sm:px-5">
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-20 rounded-full" />
          <Skeleton className="h-5 w-48 max-w-[45vw]" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="size-9 rounded-full sm:w-28" />
          <Skeleton className="size-9 rounded-full sm:w-28" />
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 px-5 py-6 sm:px-8 lg:px-12">
        <Skeleton className="h-6 w-24 rounded-md" />
        <Skeleton className="h-5 w-64 max-w-full" />
        <Skeleton className="h-5 w-80 max-w-full" />
        <Skeleton className="mt-4 h-5 w-72 max-w-full" />
        <Skeleton className="h-5 w-60 max-w-full" />
      </div>

      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border/80 px-4 py-3 sm:px-5">
        <Skeleton className="h-11 w-28 rounded-full" />
        <Skeleton className="h-6 flex-1 rounded-full sm:max-w-sm" />
        <Skeleton className="h-10 w-36 rounded-full" />
      </div>
    </div>
  )
}

interface ChordSheetPlaybackSessionProps {
  sheet: ChordSheet
  rawNavState: unknown
}

/**
 * Keyed per `sheet.id` so all session-local overrides (`showChords`, `speed`,
 * `fontScale`, `controlsHidden`, `announcement`) and `playbackEngine` reset
 * cleanly on song change without `useEffect` (`Spec 010 FR-1..FR-10`).
 */
function ChordSheetPlaybackSession({
  sheet,
  rawNavState,
}: ChordSheetPlaybackSessionProps) {
  const chordsPanelId = useId()
  const isDesktop = useMediaQuery(DESKTOP_MEDIA_QUERY)
  const navState = sanitizePlaybackNavState(
    rawNavState,
    sheet.id,
    sheet.instrument,
  )

  const defaultShowChords = usePreferencesStore(
    (state) => state.playbackShowChords,
  )
  const defaultShowChordDiagrams = usePreferencesStore(
    (state) => state.playbackShowChordDiagrams,
  )
  const defaultSpeed = usePreferencesStore((state) => state.playbackScrollSpeed)
  const defaultFontScale = usePreferencesStore((state) => state.readerFontScale)
  const highlightEnabled = usePreferencesStore(
    (state) => state.playbackHighlightEnabled,
  )

  // Override-or-store derivation (`FR-2`, `FR-3`, `FR-5`, `FR-8`): cold-load
  // Firestore hydration flows through cleanly until the user adjusts a control
  // in session. Transposition & voicing selections are strictly session-local.
  const [sessionShowChords, setSessionShowChords] = useState<boolean | null>(
    null,
  )
  const [sessionDesktopDiagrams, setSessionDesktopDiagrams] = useState<
    boolean | null
  >(null)
  const [mobileDiagramsOpen, setMobileDiagramsOpen] = useState(false)
  const [transposeSemitones, setTransposeSemitones] = useState<number>(
    navState.transposeSemitones,
  )
  const [voicingBySymbol, setVoicingBySymbol] = useState<
    Record<string, number>
  >({})
  const [sessionSpeed, setSessionSpeed] = useState<number | null>(null)
  const [sessionFontScale, setSessionFontScale] =
    useState<ReaderFontScale | null>(null)
  const [controlsHidden, setControlsHidden] = useState(false)
  const [announcement, setAnnouncement] = useState('')

  const showChords = sessionShowChords ?? defaultShowChords
  const desktopDiagramsOpen = sessionDesktopDiagrams ?? defaultShowChordDiagrams
  const speed = sessionSpeed ?? defaultSpeed
  const fontScale = sessionFontScale ?? defaultFontScale

  const topBarElRef = useRef<HTMLElement | null>(null)
  const lastTopBarHeightRef = useRef<number>(0)
  const pendingFocusTargetRef = useRef<'show' | 'hide' | null>(null)

  const { engine, snapshot, rootRef, scrollContainerRef, linesRef } =
    usePlaybackController({
      onReachEnd: () => {
        setAnnouncement(CHORD_SHEET_COPY.playbackStatus.reachedEnd)
      },
      onFullscreenChange: (isFullscreen) => {
        setAnnouncement(
          isFullscreen
            ? CHORD_SHEET_COPY.playbackStatus.fullscreenEntered
            : CHORD_SHEET_COPY.playbackStatus.fullscreenExited,
        )
      },
    })

  const baseChordSymbols = extractUsedChordSymbols(sheet.content)
  const hasChords = baseChordSymbols.length > 0
  const readingState = computeReadingInstrumentState({
    originalInstrument: sheet.instrument,
    originalCapo: sheet.capo,
    viewInstrument: navState.viewInstrument,
    transposeSemitones,
    hasChords,
  })
  const displayContent =
    readingState.totalDisplaySemitones === 0
      ? sheet.content
      : transposeChordSheetContent(
          sheet.content,
          readingState.totalDisplaySemitones,
        ).nextContent
  const usedChords = extractUsedChords(displayContent, navState.viewInstrument)
  const isDiagramsOpen = hasChords
    ? isDesktop
      ? desktopDiagramsOpen
      : mobileDiagramsOpen
    : false
  const parsedLines = parseChordSheetDocument(
    sheet.content,
    readingState.totalDisplaySemitones,
  )
  const blocksResult = buildPlaybackBlocks(parsedLines, showChords, hasChords)
  const transposedKey =
    sheet.key !== null && readingState.effectivePitchShiftMod12 !== 0
      ? transposeMusicalKey(sheet.key, readingState.totalDisplaySemitones)
      : null

  const exitState: ChordSheetNavState | undefined = navState.fromSearch
    ? { fromSearch: navState.fromSearch }
    : undefined

  // Ephemeral Detail round-trip handoff registered on mount (before Detail renders on exit)
  // and cleared immediately when Detail mounts or if auth session ends (`FR-1`, `EC-10`, `EC-17`).
  const handoffRef = useCallback(
    (node: HTMLElement | null) => {
      if (!node) return undefined
      const shouldRestoreDetail =
        useSessionStore.getState().isAuthenticated &&
        navState.returnOrigin === 'detail' &&
        (readingState.effectiveTransposeSemitones !== 0 ||
          navState.viewInstrument !== sheet.instrument)

      if (shouldRestoreDetail) {
        setPlaybackDetailReturnState({
          sheetId: sheet.id,
          transposeSemitones: readingState.effectiveTransposeSemitones,
          viewInstrument: navState.viewInstrument,
        })
      } else {
        clearPlaybackDetailReturnState()
      }

      return () => {
        if (!useSessionStore.getState().isAuthenticated) {
          clearPlaybackDetailReturnState()
        }
      }
    },
    [
      sheet.id,
      sheet.instrument,
      navState.returnOrigin,
      navState.viewInstrument,
      readingState.effectiveTransposeSemitones,
    ],
  )

  const handleTogglePlay = () => {
    if (blocksResult.hiddenChordsOnlySheet) return
    const nowPlaying = engine.togglePlay()
    if (nowPlaying) {
      setAnnouncement(CHORD_SHEET_COPY.playbackStatus.started)
    } else if (snapshot.isPlaying) {
      setAnnouncement(CHORD_SHEET_COPY.playbackStatus.paused)
    }
  }

  const handleScrollToTop = () => {
    if (blocksResult.hiddenChordsOnlySheet) return
    engine.scrollToTop()
    setAnnouncement(CHORD_SHEET_COPY.playbackStatus.returnedToTop)
  }

  const handleSpeedChange = (nextSpeed: number) => {
    setSessionSpeed(nextSpeed)
    engine.setSessionSpeed(nextSpeed)
  }

  const handleTransposeChange = (nextSemitones: number) => {
    if (!hasChords) return
    const clamped = Math.max(
      CHORD_SHEET_LIMITS.transposeMin,
      Math.min(CHORD_SHEET_LIMITS.transposeMax, Math.trunc(nextSemitones)),
    )
    setTransposeSemitones(clamped)
    setAnnouncement(
      CHORD_SHEET_COPY.detailTransposeStatus(formatSemitoneOffset(clamped)),
    )
    if (
      useSessionStore.getState().isAuthenticated &&
      navState.returnOrigin === 'detail'
    ) {
      if (clamped !== 0 || navState.viewInstrument !== sheet.instrument) {
        setPlaybackDetailReturnState({
          sheetId: sheet.id,
          transposeSemitones: clamped,
          viewInstrument: navState.viewInstrument,
        })
      } else {
        clearPlaybackDetailReturnState()
      }
    }
  }

  const handleToggleDiagrams = () => {
    if (!hasChords) return
    if (isDesktop) {
      const nextOpen = !desktopDiagramsOpen
      setSessionDesktopDiagrams(nextOpen)
      setAnnouncement(
        nextOpen
          ? CHORD_SHEET_COPY.playbackStatus.diagramsShown
          : CHORD_SHEET_COPY.playbackStatus.diagramsHidden,
      )
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => engine.recalculateLayout())
      }
      return
    }
    const nextOpen = !mobileDiagramsOpen
    setMobileDiagramsOpen(nextOpen)
    setAnnouncement(
      nextOpen
        ? CHORD_SHEET_COPY.playbackStatus.diagramsShown
        : CHORD_SHEET_COPY.playbackStatus.diagramsHidden,
    )
  }

  const handleVoicingChange = (voicingKey: string, nextIndex: number) => {
    setVoicingBySymbol((prev) => ({
      ...prev,
      [voicingKey]: nextIndex,
    }))
  }

  const handleToggleChords = () => {
    if (!hasChords) return
    const nextShowChords = !showChords
    if (
      !nextShowChords &&
      buildPlaybackBlocks(parsedLines, false, hasChords).hiddenChordsOnlySheet
    ) {
      // Mid-playback instrumental chords-only hide immediately pauses (`EC-6`).
      engine.pause()
    }
    setSessionShowChords(nextShowChords)
    setAnnouncement(
      nextShowChords
        ? CHORD_SHEET_COPY.playbackStatus.chordsShown
        : CHORD_SHEET_COPY.playbackStatus.chordsHidden,
    )
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => engine.recalculateLayout())
    }
  }

  const handleShowChordsCta = () => {
    setSessionShowChords(true)
    setAnnouncement(CHORD_SHEET_COPY.playbackStatus.chordsShown)
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => engine.recalculateLayout())
    }
  }

  const handleDecreaseFontScale = () => {
    const idx = READER_FONT_SCALES.findIndex((item) => item.id === fontScale)
    const nextIdx = Math.max(0, (idx === -1 ? 1 : idx) - 1)
    const nextScale = READER_FONT_SCALES[nextIdx].id
    setSessionFontScale(nextScale)
    engine.setSessionFontScale(nextScale)
  }

  const handleIncreaseFontScale = () => {
    const idx = READER_FONT_SCALES.findIndex((item) => item.id === fontScale)
    const nextIdx = Math.min(
      READER_FONT_SCALES.length - 1,
      Math.max(0, idx) + 1,
    )
    const nextScale = READER_FONT_SCALES[nextIdx].id
    setSessionFontScale(nextScale)
    engine.setSessionFontScale(nextScale)
  }

  const handleResetFontScale = () => {
    setSessionFontScale(DEFAULT_READER_FONT_SCALE)
    engine.setSessionFontScale(DEFAULT_READER_FONT_SCALE)
  }

  const handleTopBarRef = useCallback((node: HTMLElement | null) => {
    topBarElRef.current = node
  }, [])

  const handleHideControls = () => {
    const measuredHeight = Math.round(
      topBarElRef.current?.getBoundingClientRect().height ||
        topBarElRef.current?.offsetHeight ||
        0,
    )
    lastTopBarHeightRef.current = measuredHeight
    pendingFocusTargetRef.current = 'show'
    setControlsHidden(true)
    setAnnouncement(CHORD_SHEET_COPY.playbackStatus.controlsHidden)
  }

  const handleShowControls = () => {
    pendingFocusTargetRef.current = 'hide'
    setControlsHidden(false)
    setAnnouncement(CHORD_SHEET_COPY.playbackStatus.controlsVisible)
  }

  const handleShowControlsButtonRef = useCallback(
    (node: HTMLButtonElement | null) => {
      if (!node || pendingFocusTargetRef.current !== 'show') return
      pendingFocusTargetRef.current = null
      if (lastTopBarHeightRef.current > 0) {
        engine.adjustScrollTopBy(-lastTopBarHeightRef.current)
      }
      node.focus({ preventScroll: true })
    },
    [engine],
  )

  const handleHideControlsButtonRef = useCallback(
    (node: HTMLButtonElement | null) => {
      if (!node || pendingFocusTargetRef.current !== 'hide') return
      pendingFocusTargetRef.current = null
      const barHeight =
        lastTopBarHeightRef.current ||
        Math.round(
          topBarElRef.current?.getBoundingClientRect().height ||
            topBarElRef.current?.offsetHeight ||
            0,
        )
      if (barHeight > 0) {
        engine.adjustScrollTopBy(barHeight)
      }
      node.focus({ preventScroll: true })
    },
    [engine],
  )

  const isHiddenChordsOnly = blocksResult.hiddenChordsOnlySheet
  const isCurrentlyPlaying = snapshot.isPlaying
  const isMobileDiagramsOpen = !isDesktop && hasChords && mobileDiagramsOpen

  // WCAG 2.2 Level A SC 2.1.4-compliant keyboard listener (`Space` + `Escape` only, zero single-letter shortcuts).
  // Yields completely while the mobile chords `Sheet` drawer is open (`EC-19`).
  const keyboardRef = useCallback(
    (node: HTMLElement | null) => {
      if (!node || typeof window === 'undefined') return undefined

      const handleWindowKeyDown = (event: KeyboardEvent) => {
        if (isMobileDiagramsOpen) return

        if (event.key === 'Escape') {
          if (
            controlsHidden &&
            (typeof document === 'undefined' || !document.fullscreenElement)
          ) {
            pendingFocusTargetRef.current = 'hide'
            setControlsHidden(false)
            setAnnouncement(CHORD_SHEET_COPY.playbackStatus.controlsVisible)
          }
          return
        }

        if (event.key === ' ' || event.code === 'Space') {
          if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
            return
          }
          const target = event.target as HTMLElement | null
          if (target?.closest(INTERACTIVE_KEYBOARD_SELECTOR)) {
            return
          }
          event.preventDefault()
          if (isHiddenChordsOnly) return
          const nowPlaying = engine.togglePlay()
          if (nowPlaying) {
            setAnnouncement(CHORD_SHEET_COPY.playbackStatus.started)
          } else if (isCurrentlyPlaying) {
            setAnnouncement(CHORD_SHEET_COPY.playbackStatus.paused)
          }
        }
      }

      window.addEventListener('keydown', handleWindowKeyDown)
      return () => {
        window.removeEventListener('keydown', handleWindowKeyDown)
      }
    },
    [
      controlsHidden,
      engine,
      isCurrentlyPlaying,
      isHiddenChordsOnly,
      isMobileDiagramsOpen,
      setAnnouncement,
      setControlsHidden,
    ],
  )

  const pillPlayLabel = snapshot.isPlaying
    ? CHORD_SHEET_COPY.playbackPauseLabel
    : snapshot.isAtEnd
      ? CHORD_SHEET_COPY.playbackRestartLabel
      : CHORD_SHEET_COPY.playbackPlayLabel

  return (
    <div
      ref={rootRef}
      data-slot="playback-viewer"
      data-controls-hidden={controlsHidden ? 'true' : 'false'}
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-background"
    >
      <div ref={handoffRef} className="contents">
        <div ref={keyboardRef} className="contents">
          {!controlsHidden ? (
            <PlaybackTopBar
              title={sheet.name}
              exitTo={navState.returnTo}
              exitState={exitState}
              originalKey={sheet.key}
              transposedKey={transposedKey}
              effectiveCapo={readingState.effectiveDiagramCapo}
              adaptedFromCapo={readingState.adaptedFromCapo}
              canFullscreen={snapshot.canFullscreen}
              isFullscreen={snapshot.isFullscreen}
              onToggleFullscreen={engine.toggleFullscreen}
              onHideControls={handleHideControls}
              barRef={handleTopBarRef}
              hideButtonRef={handleHideControlsButtonRef}
            />
          ) : (
            <h1 className="sr-only">{sheet.name}</h1>
          )}

          <div
            data-slot="playback-stage-body"
            className="flex min-h-0 flex-1 overflow-hidden"
          >
            {hasChords && (
              <PlaybackChordsPanel
                id={chordsPanelId}
                isDesktop={isDesktop}
                isOpen={isDiagramsOpen}
                onOpenChange={setMobileDiagramsOpen}
                instrument={navState.viewInstrument}
                capo={readingState.effectiveDiagramCapo}
                capoAdaptedFrom={readingState.adaptedFromCapo}
                transposeSemitones={readingState.effectiveTransposeSemitones}
                usedChords={usedChords}
                voicingBySymbol={voicingBySymbol}
                onVoicingChange={handleVoicingChange}
              />
            )}

            <PlaybackCanvas
              blocks={blocksResult.blocks}
              fontScale={fontScale}
              highlightEnabled={highlightEnabled}
              activeHighlightIndex={snapshot.activeHighlightIndex}
              leadOutHeightPx={snapshot.leadOutHeightPx}
              hiddenChordsOnlySheet={blocksResult.hiddenChordsOnlySheet}
              onShowChordsCta={handleShowChordsCta}
              scrollContainerRef={scrollContainerRef}
              linesRef={linesRef}
            />
          </div>

          {!controlsHidden ? (
            <PlaybackControlBar
              isPlaying={snapshot.isPlaying}
              isAtEnd={snapshot.isAtEnd}
              transportDisabled={blocksResult.hiddenChordsOnlySheet}
              speed={speed}
              hasChords={hasChords}
              usedChordsCount={usedChords.length}
              showChords={showChords}
              isDiagramsOpen={isDiagramsOpen}
              isDesktop={isDesktop}
              chordsPanelId={chordsPanelId}
              transposeSemitones={readingState.effectiveTransposeSemitones}
              fontScale={fontScale}
              onTogglePlay={handleTogglePlay}
              onScrollToTop={handleScrollToTop}
              onSpeedChange={handleSpeedChange}
              onTransposeChange={handleTransposeChange}
              onToggleChords={handleToggleChords}
              onToggleDiagrams={handleToggleDiagrams}
              onDecreaseFontScale={handleDecreaseFontScale}
              onIncreaseFontScale={handleIncreaseFontScale}
              onResetFontScale={handleResetFontScale}
              onAnnounce={setAnnouncement}
            />
          ) : (
            <div
              data-slot="playback-floating-pill"
              className="absolute right-4 bottom-[calc(1.25rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-1.5 rounded-full border border-border/80 bg-card/90 p-1.5 shadow-md backdrop-blur-md"
            >
              <button
                type="button"
                data-slot="playback-pill-play-toggle"
                disabled={blocksResult.hiddenChordsOnlySheet}
                aria-label={pillPlayLabel}
                onClick={handleTogglePlay}
                className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45 motion-reduce:transition-none"
              >
                {snapshot.isPlaying ? (
                  <Pause aria-hidden="true" className="size-4 shrink-0" />
                ) : snapshot.isAtEnd ? (
                  <RotateCcw aria-hidden="true" className="size-4 shrink-0" />
                ) : (
                  <Play aria-hidden="true" className="size-4 shrink-0" />
                )}
              </button>

              <button
                ref={handleShowControlsButtonRef}
                type="button"
                data-slot="playback-show-controls"
                onClick={handleShowControls}
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              >
                <PanelBottomOpen
                  aria-hidden="true"
                  className="size-4 shrink-0"
                />
                <span>{CHORD_SHEET_COPY.playbackShowControlsLabel}</span>
              </button>
            </div>
          )}

          {/* Single polite live region for stage actions & end-of-sheet notifications (`FR-10`) */}
          <p
            role="status"
            aria-atomic="true"
            data-slot="playback-live-status"
            className="sr-only"
          >
            {announcement}
          </p>
        </div>
      </div>
    </div>
  )
}

export function ChordSheetPlaybackPage() {
  const { chordSheetId } = useParams<{ chordSheetId: string }>()
  const location = useLocation()
  const authorId = useSessionStore((state) => state.profile?.id)

  const {
    data: sheet,
    isLoading,
    isError,
    error,
    refetch,
  } = useChordSheet(authorId, chordSheetId)

  const isNotFoundOrDenied =
    isError && (error.status === 403 || error.status === 404)

  const fallbackBackTo = sanitizePlaybackReturnTo(
    typeof location.state === 'object' && location.state !== null
      ? (location.state as { returnTo?: unknown }).returnTo
      : undefined,
    CHORD_SHEETS_ROUTES.list,
  )

  if (sheet) {
    return (
      <ChordSheetPlaybackSession
        key={sheet.id}
        sheet={sheet}
        rawNavState={location.state}
      />
    )
  }

  if (isLoading) {
    return <PlaybackStageSkeleton />
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 px-4 py-8">
      {isNotFoundOrDenied ? (
        <ChordSheetNotFound backTo={fallbackBackTo} />
      ) : isError ? (
        <div className="flex flex-col gap-4">
          <Link
            to={fallbackBackTo}
            className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            {CHORD_SHEET_COPY.playbackExitLabel}
          </Link>

          <Alert variant="destructive" role="alert">
            <AlertCircle aria-hidden="true" />
            <AlertTitle>{CHORD_SHEET_COPY.detailLoadError}</AlertTitle>
            <AlertDescription className="mt-2 flex flex-col items-start gap-3">
              <span>Revisa tu conexión e intenta de nuevo.</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void refetch()}
              >
                <RefreshCw data-icon="inline-start" />
                {CHORD_SHEET_COPY.retryAction}
              </Button>
            </AlertDescription>
          </Alert>
        </div>
      ) : null}
    </div>
  )
}
