import {
  useCallback,
  useDeferredValue,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  Controller,
  useForm,
  useWatch,
  type FieldErrors,
} from 'react-hook-form'
import { toast } from 'sonner'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/shared/components/shadcn/ui/sheet'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { usePreferencesStore } from '@/shared/stores/preferences.store'
import { stopChordAudio } from '@/shared/utils/chordAudio'
import { cn } from '@/shared/utils/cn'
import { useUnsavedChanges } from '../../hooks/useUnsavedChanges'
import type {
  ChordSheetNavState,
  CreateChordSheetInput,
} from '../../interfaces/chordSheet.interface'
import type { ChordSheetFormValues } from '../../types/chordSheet.form.type'
import type {
  ChordSheetFormMode,
  InstrumentId,
  MusicalKey,
} from '../../types/chordSheet.type'
import {
  chordSheetFormSchema,
  DEFAULT_CHORD_SHEET_FORM_VALUES,
  normalizeChordSheetContent,
  toChordSheetInput,
} from '../../utils/chordSheet.schema'
import {
  CHORD_SHEET_COPY,
  CHORD_SHEET_LIMITS,
  CHORD_SHEETS_ROUTES,
  NO_KEY_VALUE,
} from '../../utils/chordSheetConstants'
import {
  computeReadingInstrumentState,
  formatSemitoneOffset,
  insertSectionIntoText,
  transposeChordSheetContent,
  transposeMusicalKey,
} from '../../utils/chordSheetContent'
import { detectMusicalKey } from '../../utils/detectMusicalKey'
import {
  detectUnbracketedChords,
  isUnbracketedDetectionDismissed,
  wrapUnbracketedChords,
  type UnbracketedChordsDetection,
} from '../../utils/detectUnbracketedChords'
import {
  extractUsedChords,
  extractUsedChordSymbols,
  insertChordIntoText,
} from '../../utils/extractUsedChords'
import { formatCharacterCounter } from '../../utils/formatChordSheet'
import { ApplyTranspositionDialog } from './ApplyTranspositionDialog'
import { ChordDiagramModal } from '../chords/ChordDiagramModal'
import { ChordPreviewHoverCard } from '../chords/ChordPreviewHoverCard'
import {
  ChordSheetContentEditor,
  type ChordSheetEditorViewMode,
} from './ChordSheetContentEditor'
import { ChordSheetEditorHeader } from './ChordSheetEditorHeader'
import { ChordSheetMetadataPanel } from './ChordSheetMetadataPanel'
import type { ChordInteractionEvent } from '../chords/ChordSheetReader'
import { ChordSheetsSidebar, type ChordSidebarTab } from './ChordSheetsSidebar'
import { GuitarToPianoCapoDialog } from './GuitarToPianoCapoDialog'
import { KeyDetectionBanner } from './KeyDetectionBanner'
import { KeyDetectionDialog } from './KeyDetectionDialog'
import { UnbracketedChordsBanner } from './UnbracketedChordsBanner'
import { UnbracketedChordsDialog } from './UnbracketedChordsDialog'
import { UnsavedChangesDialog } from './UnsavedChangesDialog'

const UNBRACKETED_ADJUSTED_TOAST_PREFIX = 'chord-sheet-unbracketed-adjusted'
const UNBRACKETED_UNDO_TOAST_DURATION_MS = 8_000

interface StagedSubmitState {
  values: ChordSheetFormValues
  forceContentDirty: boolean
  appliedWrap: boolean
  appliedTransposition: boolean
  activeSubmitTransposeSemitones: number
}

const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)'
const WIDE_DESKTOP_MEDIA_QUERY = '(min-width: 1280px)'

const LEFT_PANEL_ID = 'editor-chords-panel'
const RIGHT_PANEL_ID = 'editor-metadata-panel'

const FIELD_FOCUS_ORDER: readonly (keyof ChordSheetFormValues)[] = [
  'name',
  'instrument',
  'key',
  'tempo',
  'capo',
  'content',
]

const METADATA_FIELDS = new Set<keyof ChordSheetFormValues>([
  'name',
  'instrument',
  'key',
  'tempo',
  'capo',
])

export interface ChordSheetFormSubmitHelpers {
  bypassNextNavigation: () => void
  resetBypass: () => void
  resetForm: (values: ChordSheetFormValues) => void
}

interface ChordSheetFormProps {
  mode: ChordSheetFormMode
  defaultValues?: ChordSheetFormValues
  backTo?: string
  backLabel?: string
  backState?: ChordSheetNavState
  pageTitle?: string
  cancelTo: string
  cancelState?: ChordSheetNavState
  isSubmitting: boolean
  onSubmit: (
    input: CreateChordSheetInput,
    values: ChordSheetFormValues,
    helpers: ChordSheetFormSubmitHelpers,
  ) => Promise<void> | void
}

/**
 * Full-height 3-panel collapsible chord sheet studio editor shared by Create
 * and Edit routes (Spec 003 v1.5.0 FR-8, FR-9, FR-11, FR-13, FR-18..FR-24).
 *
 * - Left collapsible panel: tabbed Chords (`En esta hoja` | `Biblioteca`) synced with visual transposition
 * - Center canvas: decoupled `ChordSheetContentEditor` (Write quick sections + Read monospace hybrid ChordPro)
 * - Right collapsible panel: single-mounted RHF `<Controller>` Metadata inspector
 * - Parent-owned `ChordPreviewHoverCard` (mouse hover) & `ChordDiagramModal` (click/tap) sharing `voicingBySymbol`
 */
export function ChordSheetForm({
  mode,
  defaultValues = DEFAULT_CHORD_SHEET_FORM_VALUES,
  backTo,
  backLabel,
  backState,
  pageTitle,
  cancelTo,
  cancelState,
  isSubmitting,
  onSubmit,
}: ChordSheetFormProps) {
  const formId = useId()
  const isDesktop = useMediaQuery(DESKTOP_MEDIA_QUERY)
  const isWideDesktop = useMediaQuery(WIDE_DESKTOP_MEDIA_QUERY)

  const editorLeftPanelMode = usePreferencesStore(
    (state) => state.editorLeftPanelMode,
  )
  const editorRightPanelMode = usePreferencesStore(
    (state) => state.editorRightPanelMode,
  )
  const toggleLeftPanel = usePreferencesStore(
    (state) => state.toggleEditorLeftPanel,
  )
  const toggleRightPanel = usePreferencesStore(
    (state) => state.toggleEditorRightPanel,
  )
  const openRightPanel = usePreferencesStore(
    (state) => state.openEditorRightPanel,
  )

  const readerFontScale = usePreferencesStore((state) => state.readerFontScale)
  const increaseFontScale = usePreferencesStore(
    (state) => state.increaseFontScale,
  )
  const decreaseFontScale = usePreferencesStore(
    (state) => state.decreaseFontScale,
  )
  const resetFontScale = usePreferencesStore((state) => state.resetFontScale)

  const {
    control,
    handleSubmit,
    getValues,
    setFocus,
    setValue,
    reset,
    formState: { errors, isDirty, dirtyFields, defaultValues: formDefaultValues },
  } = useForm<ChordSheetFormValues>({
    resolver: zodResolver(chordSheetFormSchema),
    defaultValues,
    shouldFocusError: false,
  })

  const watchedName = useWatch({ control, name: 'name' })
  const watchedInstrument = useWatch({ control, name: 'instrument' })
  const watchedCapo = useWatch({ control, name: 'capo' })
  const watchedKey = useWatch({ control, name: 'key' })
  const watchedTempo = useWatch({ control, name: 'tempo' })
  const watchedContent = useWatch({ control, name: 'content' })
  const deferredContent = useDeferredValue(watchedContent)

  const parsedCapo = Number.parseInt(watchedCapo, 10)
  const activeCapo =
    watchedInstrument === 'piano' || Number.isNaN(parsedCapo)
      ? 0
      : Math.min(
          CHORD_SHEET_LIMITS.capoMax,
          Math.max(CHORD_SHEET_LIMITS.capoMin, parsedCapo),
        )

  const [viewMode, setViewMode] = useState<ChordSheetEditorViewMode>('write')
  const [readViewInstrumentOverride, setReadViewInstrumentOverride] =
    useState<InstrumentId | null>(null)
  const [transposeSemitones, setTransposeSemitones] = useState<number>(0)
  const [voicingBySymbol, setVoicingBySymbol] = useState<
    Record<string, number>
  >({})
  const [hoveredChord, setHoveredChord] =
    useState<ChordInteractionEvent | null>(null)
  const [modalChord, setModalChord] = useState<ChordInteractionEvent | null>(
    null,
  )
  const [pendingCapoConversion, setPendingCapoConversion] = useState<{
    capo: number
    sampleChord: string
  } | null>(null)
  const [applyTranspositionOpen, setApplyTranspositionOpen] =
    useState<boolean>(false)
  const [pendingUnbracketedPrompt, setPendingUnbracketedPrompt] = useState<{
    staged: StagedSubmitState
    detection: UnbracketedChordsDetection
  } | null>(null)
  const [pendingTranspositionSubmit, setPendingTranspositionSubmit] =
    useState<StagedSubmitState | null>(null)

  const [dismissedKey, setDismissedKey] = useState<MusicalKey | null>(null)
  const [dismissedChordCounts, setDismissedChordCounts] = useState<Readonly<
    Record<string, number>
  > | null>(null)
  const [ignoreStatusAnnouncement, setIgnoreStatusAnnouncement] = useState('')
  const [pendingKeyPrompt, setPendingKeyPrompt] = useState<{
    staged: StagedSubmitState
    detectedKey: MusicalKey
  } | null>(null)
  const [mobileDrawer, setMobileDrawer] = useState<
    'chords' | 'metadata' | null
  >(null)
  const isMountedRef = useRef(true)
  const submitInFlightRef = useRef(false)
  const undoToastSeqRef = useRef(0)
  const activeUndoToastIdRef = useRef<string | null>(null)
  const lastUndoSnapshotRef = useRef<{
    previousContent: string
    appliedContent: string
  } | null>(null)
  const readerContainerRef = useRef<HTMLDivElement | null>(null)

  const dismissActiveUndoToast = useCallback(() => {
    const activeToastId = activeUndoToastIdRef.current
    activeUndoToastIdRef.current = null
    if (activeToastId !== null && typeof toast.dismiss === 'function') {
      toast.dismiss(activeToastId)
    }
  }, [])

  const formLifecycleRef = useCallback(
    (node: HTMLFormElement | null) => {
      if (!node) return
      isMountedRef.current = true
      return () => {
        isMountedRef.current = false
        lastUndoSnapshotRef.current = null
        stopChordAudio()
        dismissActiveUndoToast()
      }
    },
    [dismissActiveUndoToast],
  )

  const effectiveViewInstrument: InstrumentId =
    viewMode === 'read'
      ? (readViewInstrumentOverride ?? watchedInstrument)
      : watchedInstrument
  const baseChordSymbols = useMemo(
    () => extractUsedChordSymbols(deferredContent),
    [deferredContent],
  )
  const hasChords = baseChordSymbols.length > 0

  const readingState = computeReadingInstrumentState({
    originalInstrument: watchedInstrument,
    originalCapo: activeCapo,
    viewInstrument: effectiveViewInstrument,
    transposeSemitones,
    hasChords,
  })

  const effectiveTransposeSemitones = readingState.effectiveTransposeSemitones
  const effectiveSidebarContent = useMemo(
    () =>
      readingState.totalDisplaySemitones !== 0
        ? transposeChordSheetContent(
            deferredContent,
            readingState.totalDisplaySemitones,
            Number.POSITIVE_INFINITY,
          ).nextContent
        : deferredContent,
    [deferredContent, readingState.totalDisplaySemitones],
  )
  const usedChords = useMemo(
    () => extractUsedChords(effectiveSidebarContent, effectiveViewInstrument),
    [effectiveSidebarContent, effectiveViewInstrument],
  )

  const liveDetectedKey = useMemo(
    () =>
      watchedKey === NO_KEY_VALUE ? detectMusicalKey(deferredContent) : null,
    [watchedKey, deferredContent],
  )

  const liveUnbracketedDetection = useMemo(
    () => detectUnbracketedChords(deferredContent),
    [deferredContent],
  )

  // Clear session dismissal automatically when unbracketed chords reach 0 (zero useEffect, <StrictMode>-safe).
  if (dismissedChordCounts !== null && liveUnbracketedDetection.count === 0) {
    setDismissedChordCounts(null)
  }

  const currentMusicalKey: MusicalKey | null =
    watchedKey === NO_KEY_VALUE ? null : watchedKey

  // Effective desktop panel visibility (independent tri-state per panel, Spec 007 FR-8)
  const desktopLeftOpen =
    editorLeftPanelMode === 'auto'
      ? isWideDesktop
        ? true
        : mode === 'edit'
      : editorLeftPanelMode === 'open'

  const desktopRightOpen =
    editorRightPanelMode === 'auto'
      ? isWideDesktop
        ? true
        : mode === 'create'
      : editorRightPanelMode === 'open'

  const isChordsOpen = isDesktop ? desktopLeftOpen : mobileDrawer === 'chords'
  const isMetadataOpen = isDesktop
    ? desktopRightOpen
    : mobileDrawer === 'metadata'

  const [initialLeftTab] = useState<ChordSidebarTab>(() =>
    mode === 'edit' &&
    extractUsedChords(defaultValues.content, defaultValues.instrument).length >
      0
      ? 'used'
      : 'library',
  )

  const contentTextareaRef = useRef<HTMLTextAreaElement | null>(null)
  const hasTouchedContentCursorRef = useRef(false)
  const lastSelectionRef = useRef<{ start: number; end: number } | null>(null)
  const pendingMobileCaretRef = useRef<number | null>(null)
  const pendingContentFocusAfterSheetCloseRef = useRef(false)
  const pendingMetadataFocusFieldRef = useRef<
    keyof ChordSheetFormValues | null
  >(null)

  const syncContentSelection = (target: HTMLTextAreaElement) => {
    hasTouchedContentCursorRef.current = true
    const fallback = target.value.length
    lastSelectionRef.current = {
      start: target.selectionStart ?? fallback,
      end: target.selectionEnd ?? fallback,
    }
  }

  const handleVoicingChange = (canonicalSymbol: string, nextIndex: number) => {
    setVoicingBySymbol((prev) => ({
      ...prev,
      [canonicalSymbol]: nextIndex,
    }))
  }

  const handleToggleChords = () => {
    if (isDesktop) {
      toggleLeftPanel(desktopLeftOpen)
    } else {
      setMobileDrawer((prev) => (prev === 'chords' ? null : 'chords'))
    }
  }

  const handleToggleMetadata = () => {
    if (isDesktop) {
      toggleRightPanel(desktopRightOpen)
    } else {
      setMobileDrawer((prev) => (prev === 'metadata' ? null : 'metadata'))
    }
  }

  const handleOpenMetadata = () => {
    if (isDesktop) {
      openRightPanel()
    } else {
      setMobileDrawer('metadata')
    }
  }

  const handleViewModeChange = (nextMode: ChordSheetEditorViewMode) => {
    stopChordAudio()
    setHoveredChord(null)
    setModalChord(null)
    if (nextMode === 'write') {
      setReadViewInstrumentOverride(null)
    }
    setViewMode(nextMode)
  }

  const handleReadViewInstrumentChange = (nextInstrument: InstrumentId) => {
    stopChordAudio()
    setHoveredChord(null)
    setModalChord(null)
    setReadViewInstrumentOverride(
      nextInstrument === watchedInstrument ? null : nextInstrument,
    )
  }

  const handleInstrumentChange = (nextInstrument: InstrumentId) => {
    if (isSubmitting || nextInstrument === watchedInstrument) return
    stopChordAudio()

    if (nextInstrument === 'guitar') {
      setValue('instrument', 'guitar', {
        shouldDirty: true,
        shouldValidate: true,
      })
      setTransposeSemitones(0)
      setReadViewInstrumentOverride(null)
      setHoveredChord(null)
      setModalChord(null)
      return
    }

    const currentContent = getValues('content') ?? ''
    const currentChords = extractUsedChordSymbols(currentContent)

    if (
      activeCapo > 0 &&
      activeCapo % 12 !== 0 &&
      currentChords.length > 0
    ) {
      setHoveredChord(null)
      setModalChord(null)
      setPendingCapoConversion({
        capo: activeCapo,
        sampleChord: currentChords[0],
      })
      return
    }

    setValue('instrument', 'piano', {
      shouldDirty: true,
      shouldValidate: true,
    })
    setValue('capo', '0', {
      shouldDirty: activeCapo !== 0,
      shouldValidate: true,
    })
    setTransposeSemitones(0)
    setReadViewInstrumentOverride(null)
    setHoveredChord(null)
    setModalChord(null)
  }

  const handleConfirmTransposeToPiano = () => {
    if (!pendingCapoConversion) return
    const { capo } = pendingCapoConversion
    const currentValues = getValues()
    const result = transposeChordSheetContent(
      currentValues.content,
      capo,
      CHORD_SHEET_LIMITS.contentMax,
    )

    if (result.exceedsLimit) {
      setPendingCapoConversion(null)
      toast.error(CHORD_SHEET_COPY.toastContentLimitReached, {
        id: 'chord-sheet-content-limit',
      })
      return
    }

    setValue('content', result.nextContent, {
      shouldDirty: true,
      shouldValidate: true,
    })

    if (currentValues.key !== NO_KEY_VALUE) {
      const nextKey = transposeMusicalKey(currentValues.key, capo)
      if (nextKey !== currentValues.key) {
        setValue('key', nextKey, {
          shouldDirty: true,
          shouldValidate: true,
        })
      }
    }

    setValue('instrument', 'piano', {
      shouldDirty: true,
      shouldValidate: true,
    })
    setValue('capo', '0', {
      shouldDirty: true,
      shouldValidate: true,
    })

    setPendingCapoConversion(null)
    setTransposeSemitones(0)
    setDismissedKey(null)
    setReadViewInstrumentOverride(null)
    setHoveredChord(null)
    setModalChord(null)
    hasTouchedContentCursorRef.current = false
    lastSelectionRef.current = null
    lastUndoSnapshotRef.current = null
    dismissActiveUndoToast()
    toast.success(CHORD_SHEET_COPY.toastCapoTransposedToPiano(capo), {
      id: 'chord-sheet-piano-capo-transposed',
    })
  }

  const handleKeepOriginalToPiano = () => {
    if (!pendingCapoConversion) return
    setValue('instrument', 'piano', {
      shouldDirty: true,
      shouldValidate: true,
    })
    setValue('capo', '0', {
      shouldDirty: true,
      shouldValidate: true,
    })
    setPendingCapoConversion(null)
    setTransposeSemitones(0)
    setReadViewInstrumentOverride(null)
    setHoveredChord(null)
    setModalChord(null)
    toast.success(CHORD_SHEET_COPY.toastSwitchedToPianoKept, {
      id: 'chord-sheet-piano-capo-kept',
    })
  }

  const handleCancelCapoConversion = () => {
    setPendingCapoConversion(null)
  }

  const handleTransposeSemitonesChange = (nextSemitones: number) => {
    stopChordAudio()
    setHoveredChord(null)
    setTransposeSemitones(
      Math.min(
        CHORD_SHEET_LIMITS.transposeMax,
        Math.max(CHORD_SHEET_LIMITS.transposeMin, nextSemitones),
      ),
    )
  }

  const handleChordHover = (event: ChordInteractionEvent) => {
    if (modalChord !== null) return
    setHoveredChord(event)
  }

  const handleChordHoverEnd = () => {
    setHoveredChord(null)
  }

  const handleChordClick = (event: ChordInteractionEvent) => {
    setHoveredChord(null)
    setModalChord(event)
  }

  const handleInsertChord = (
    symbol: string,
    { fromMobileSheet }: { fromMobileSheet: boolean },
  ) => {
    if (isSubmitting || viewMode === 'read') return

    const currentContent = getValues('content') ?? ''
    const textarea = contentTextareaRef.current

    let selectionStart = currentContent.length
    let selectionEnd = currentContent.length

    if (hasTouchedContentCursorRef.current) {
      if (fromMobileSheet) {
        selectionStart =
          lastSelectionRef.current?.start ?? currentContent.length
        selectionEnd = lastSelectionRef.current?.end ?? selectionStart
      } else {
        selectionStart =
          textarea?.selectionStart ??
          lastSelectionRef.current?.start ??
          currentContent.length
        selectionEnd =
          textarea?.selectionEnd ??
          lastSelectionRef.current?.end ??
          selectionStart
      }
    }

    const result = insertChordIntoText(
      currentContent,
      symbol,
      selectionStart,
      selectionEnd,
      CHORD_SHEET_LIMITS.contentMax,
    )

    if (!result.inserted) {
      toast.error(CHORD_SHEET_COPY.toastContentLimitReached, {
        id: 'chord-sheet-content-limit',
      })
      return
    }

    setValue('content', result.nextText, {
      shouldDirty: true,
      shouldValidate: true,
    })
    setIgnoreStatusAnnouncement('')

    hasTouchedContentCursorRef.current = true
    lastSelectionRef.current = {
      start: result.nextCaret,
      end: result.nextCaret,
    }

    if (fromMobileSheet) {
      pendingMobileCaretRef.current = result.nextCaret
      toast.success(CHORD_SHEET_COPY.toastChordInserted(symbol), {
        id: 'chord-sheet-chord-inserted',
      })
      return
    }

    requestAnimationFrame(() => {
      const target = contentTextareaRef.current
      if (!target) return
      target.focus()
      target.setSelectionRange(result.nextCaret, result.nextCaret)
    })
  }

  const handleInsertSection = (sectionLabel: string) => {
    if (isSubmitting || viewMode === 'read') return

    const currentContent = getValues('content') ?? ''
    const textarea = contentTextareaRef.current

    let selectionStart = currentContent.length
    let selectionEnd = currentContent.length

    if (hasTouchedContentCursorRef.current) {
      selectionStart =
        textarea?.selectionStart ??
        lastSelectionRef.current?.start ??
        currentContent.length
      selectionEnd =
        textarea?.selectionEnd ??
        lastSelectionRef.current?.end ??
        selectionStart
    }

    const result = insertSectionIntoText(
      currentContent,
      sectionLabel,
      selectionStart,
      selectionEnd,
      CHORD_SHEET_LIMITS.contentMax,
    )

    if (!result.inserted) {
      toast.error(CHORD_SHEET_COPY.toastContentLimitReached, {
        id: 'chord-sheet-content-limit',
      })
      return
    }

    setValue('content', result.nextText, {
      shouldDirty: true,
      shouldValidate: true,
    })
    setIgnoreStatusAnnouncement('')

    hasTouchedContentCursorRef.current = true
    lastSelectionRef.current = {
      start: result.nextCaret,
      end: result.nextCaret,
    }

    requestAnimationFrame(() => {
      const target = contentTextareaRef.current
      if (!target) return
      target.focus()
      target.setSelectionRange(result.nextCaret, result.nextCaret)
    })
  }

  const handleMobileSheetCloseAutoFocus = (event: Event) => {
    if (pendingContentFocusAfterSheetCloseRef.current) {
      pendingContentFocusAfterSheetCloseRef.current = false
      event.preventDefault()
      if (contentTextareaRef.current) {
        setFocus('content')
      } else {
        requestAnimationFrame(() => {
          setFocus('content')
        })
      }
      return
    }

    const pendingCaret = pendingMobileCaretRef.current
    if (pendingCaret === null) return

    pendingMobileCaretRef.current = null
    event.preventDefault()

    const target = contentTextareaRef.current
    if (!target) return
    target.focus()
    target.setSelectionRange(pendingCaret, pendingCaret)
  }

  const handleMetadataSheetCloseAutoFocus = (event: Event) => {
    if (!pendingContentFocusAfterSheetCloseRef.current) return
    pendingContentFocusAfterSheetCloseRef.current = false
    event.preventDefault()
    if (contentTextareaRef.current) {
      setFocus('content')
    } else {
      requestAnimationFrame(() => {
        setFocus('content')
      })
    }
  }

  const handleMetadataSheetOpenAutoFocus = (event: Event) => {
    const fieldToFocus = pendingMetadataFocusFieldRef.current
    if (!fieldToFocus) return

    pendingMetadataFocusFieldRef.current = null
    event.preventDefault()
    setFocus(fieldToFocus)
  }

  // Hide FR-9 inline suggestion while unapplied visual transposition or capo-to-piano adaptation is active (Spec 008 FR-7)
  const showInlineSuggestion =
    liveDetectedKey !== null &&
    dismissedKey !== liveDetectedKey &&
    effectiveTransposeSemitones === 0 &&
    !readingState.isCapoAdaptedToPiano

  const hasMetadataErrors = Boolean(
    errors.name ||
      errors.instrument ||
      errors.key ||
      errors.tempo ||
      errors.capo,
  )

  const unsaved = useUnsavedChanges({
    isDirty,
    isSubmitting,
  })

  const normalizedContentLength =
    normalizeChordSheetContent(watchedContent).length
  const showCharCounter =
    normalizedContentLength >= CHORD_SHEET_LIMITS.contentCounterThreshold
  const isContentOverLimit =
    normalizedContentLength > CHORD_SHEET_LIMITS.contentMax
  const formattedCharCounter = formatCharacterCounter(
    normalizedContentLength,
    CHORD_SHEET_LIMITS.contentMax,
  )

  const showUnbracketedBanner =
    liveUnbracketedDetection.count > 0 &&
    !isUnbracketedDetectionDismissed(
      liveUnbracketedDetection,
      dismissedChordCounts,
    ) &&
    !isContentOverLimit

  const focusActiveEditorSurface = (
    targetMode: ChordSheetEditorViewMode,
    moveCaretToEnd = false,
  ) => {
    requestAnimationFrame(() => {
      if (!isMountedRef.current) return
      if (targetMode === 'write') {
        const textarea = contentTextareaRef.current
        if (!textarea) return
        textarea.focus({ preventScroll: true })
        if (moveCaretToEnd) {
          const end = textarea.value.length
          textarea.setSelectionRange(end, end)
          syncContentSelection(textarea)
        }
      } else {
        readerContainerRef.current?.focus({ preventScroll: true })
      }
    })
  }

  const handleUndoInlineUnbracketedChords = () => {
    if (!isMountedRef.current) return
    const snapshot = lastUndoSnapshotRef.current
    if (!snapshot) return

    if ((getValues('content') ?? '') !== snapshot.appliedContent) {
      toast.error(CHORD_SHEET_COPY.toastUnbracketedUndoUnavailable, {
        id: 'chord-sheet-unbracketed-undo',
      })
      return
    }

    lastUndoSnapshotRef.current = null
    dismissActiveUndoToast()
    setValue('content', snapshot.previousContent, {
      shouldDirty: true,
      shouldValidate: true,
    })
    setDismissedChordCounts(null)
    setIgnoreStatusAnnouncement('')
    hasTouchedContentCursorRef.current = false
    lastSelectionRef.current = null
    setHoveredChord(null)
    setModalChord(null)
    toast.success(CHORD_SHEET_COPY.toastUnbracketedChordsUndone, {
      id: 'chord-sheet-unbracketed-undo',
    })
  }

  const handleAdjustInlineUnbracketedChords = () => {
    if (isSubmitting) return

    const currentContent = getValues('content') ?? ''
    const result = wrapUnbracketedChords(
      currentContent,
      CHORD_SHEET_LIMITS.contentMax,
    )

    if (result.exceedsLimit) {
      toast.error(CHORD_SHEET_COPY.toastContentLimitReached, {
        id: 'chord-sheet-content-limit',
      })
      return
    }

    if (result.wrappedCount === 0) return

    lastUndoSnapshotRef.current = {
      previousContent: currentContent,
      appliedContent: result.nextContent,
    }

    setValue('content', result.nextContent, {
      shouldDirty: true,
      shouldValidate: true,
    })
    setDismissedChordCounts(null)
    setIgnoreStatusAnnouncement('')
    hasTouchedContentCursorRef.current = false
    lastSelectionRef.current = null
    setHoveredChord(null)
    setModalChord(null)
    focusActiveEditorSurface(viewMode, true)

    dismissActiveUndoToast()
    undoToastSeqRef.current += 1
    const toastId = `${UNBRACKETED_ADJUSTED_TOAST_PREFIX}-${undoToastSeqRef.current}`
    activeUndoToastIdRef.current = toastId

    toast.success(
      CHORD_SHEET_COPY.toastUnbracketedChordsAdjusted(result.wrappedCount),
      {
        id: toastId,
        duration: UNBRACKETED_UNDO_TOAST_DURATION_MS,
        action: {
          label: CHORD_SHEET_COPY.undoAction,
          onClick: handleUndoInlineUnbracketedChords,
        },
      },
    )
  }

  const handleIgnoreInlineUnbracketedChords = () => {
    if (isSubmitting) return
    setDismissedChordCounts(liveUnbracketedDetection.symbolCounts)
    setIgnoreStatusAnnouncement(CHORD_SHEET_COPY.unbracketedIgnoredAnnouncement)
    focusActiveEditorSurface(viewMode, false)
  }

  const executeSubmit = (values: ChordSheetFormValues) => {
    if (submitInFlightRef.current) return
    submitInFlightRef.current = true
    const input = toChordSheetInput(values)
    void Promise.resolve(
      onSubmit(input, values, {
        bypassNextNavigation: unsaved.bypassNextNavigation,
        resetBypass: unsaved.resetBypass,
        resetForm: (nextValues) => reset(nextValues),
      }),
    ).finally(() => {
      submitInFlightRef.current = false
    })
  }

  const commitAndExecuteSubmit = (staged: StagedSubmitState) => {
    lastUndoSnapshotRef.current = null
    dismissActiveUndoToast()

    if (staged.appliedWrap || staged.appliedTransposition) {
      setValue('content', staged.values.content, {
        shouldDirty: true,
        shouldValidate: true,
      })
      hasTouchedContentCursorRef.current = false
      lastSelectionRef.current = null
    }

    if (staged.values.key !== getValues('key')) {
      setValue('key', staged.values.key, {
        shouldDirty: true,
        shouldValidate: true,
      })
    }

    if (staged.appliedTransposition) {
      setTransposeSemitones(0)
      setHoveredChord(null)
      setModalChord(null)
    }

    if (staged.appliedWrap) {
      setDismissedChordCounts(null)
      setIgnoreStatusAnnouncement('')
      setHoveredChord(null)
      setModalChord(null)
    }

    executeSubmit(staged.values)
  }

  const proceedWithKeyCheckAndSubmit = (staged: StagedSubmitState) => {
    const exactDetectedKey =
      staged.values.key === NO_KEY_VALUE
        ? detectMusicalKey(staged.values.content)
        : null
    const baselineKey = formDefaultValues?.key ?? defaultValues.key
    const hadInitialKey = baselineKey !== NO_KEY_VALUE
    const shouldPromptOnEdit =
      staged.forceContentDirty || Boolean(dirtyFields.content) || hadInitialKey
    const shouldPrompt =
      exactDetectedKey !== null &&
      dismissedKey !== exactDetectedKey &&
      (mode === 'create' || shouldPromptOnEdit)

    if (shouldPrompt) {
      setPendingKeyPrompt({ staged, detectedKey: exactDetectedKey })
      return
    }

    commitAndExecuteSubmit(staged)
  }

  const proceedWithTranspositionAndKeyCheck = (staged: StagedSubmitState) => {
    const hasPendingTransposition =
      staged.activeSubmitTransposeSemitones !== 0 &&
      extractUsedChordSymbols(staged.values.content).length > 0

    if (hasPendingTransposition) {
      setHoveredChord(null)
      setPendingTranspositionSubmit(staged)
      return
    }

    proceedWithKeyCheckAndSubmit(staged)
  }

  const applyTranspositionToValues = (
    values: ChordSheetFormValues,
    semitones: number,
  ): ChordSheetFormValues | null => {
    const result = transposeChordSheetContent(
      values.content,
      semitones,
      CHORD_SHEET_LIMITS.contentMax,
    )

    if (result.exceedsLimit) {
      toast.error(CHORD_SHEET_COPY.toastContentLimitReached, {
        id: 'chord-sheet-content-limit',
      })
      return null
    }

    const nextKey =
      values.key !== NO_KEY_VALUE
        ? transposeMusicalKey(values.key, semitones)
        : values.key

    setValue('content', result.nextContent, {
      shouldDirty: true,
      shouldValidate: true,
    })

    if (nextKey !== values.key) {
      setValue('key', nextKey, {
        shouldDirty: true,
        shouldValidate: true,
      })
    }

    setTransposeSemitones(0)
    setHoveredChord(null)
    setModalChord(null)
    hasTouchedContentCursorRef.current = false
    lastSelectionRef.current = null
    lastUndoSnapshotRef.current = null
    dismissActiveUndoToast()

    return {
      ...values,
      content: result.nextContent,
      key: nextKey,
    }
  }

  const handleConfirmApplyTransposition = () => {
    if (transposeSemitones === 0) {
      setApplyTranspositionOpen(false)
      return
    }

    const offsetLabel = formatSemitoneOffset(transposeSemitones)
    const applied = applyTranspositionToValues(getValues(), transposeSemitones)
    setApplyTranspositionOpen(false)

    if (applied !== null) {
      toast.success(CHORD_SHEET_COPY.toastTranspositionApplied(offsetLabel), {
        id: 'chord-sheet-transposition-applied',
      })
    }
  }

  const handleValidSubmit = (values: ChordSheetFormValues) => {
    if (isSubmitting || submitInFlightRef.current) return

    const activeSubmitTransposeSemitones =
      extractUsedChordSymbols(values.content).length > 0
        ? transposeSemitones
        : 0

    const initialStaged: StagedSubmitState = {
      values,
      forceContentDirty: false,
      appliedWrap: false,
      appliedTransposition: false,
      activeSubmitTransposeSemitones,
    }

    const exactDetection = detectUnbracketedChords(values.content)
    const shouldPromptUnbracketed =
      exactDetection.count > 0 &&
      !isUnbracketedDetectionDismissed(exactDetection, dismissedChordCounts) &&
      (mode === 'create' || Boolean(dirtyFields.content))

    if (shouldPromptUnbracketed) {
      setHoveredChord(null)
      setPendingUnbracketedPrompt({
        staged: initialStaged,
        detection: exactDetection,
      })
      return
    }

    proceedWithTranspositionAndKeyCheck(initialStaged)
  }

  const handleAcceptUnbracketedDialog = () => {
    if (!pendingUnbracketedPrompt || isSubmitting || submitInFlightRef.current)
      return
    const { staged } = pendingUnbracketedPrompt
    const wrapped = wrapUnbracketedChords(
      staged.values.content,
      CHORD_SHEET_LIMITS.contentMax,
    )
    setPendingUnbracketedPrompt(null)

    if (wrapped.exceedsLimit) {
      toast.error(CHORD_SHEET_COPY.toastContentLimitReached, {
        id: 'chord-sheet-content-limit',
      })
      return
    }

    proceedWithTranspositionAndKeyCheck({
      ...staged,
      values: {
        ...staged.values,
        content: wrapped.nextContent,
      },
      forceContentDirty: true,
      appliedWrap: true,
    })
  }

  const handleDeclineUnbracketedDialog = () => {
    if (!pendingUnbracketedPrompt || isSubmitting || submitInFlightRef.current)
      return
    const { staged } = pendingUnbracketedPrompt
    setPendingUnbracketedPrompt(null)
    proceedWithTranspositionAndKeyCheck(staged)
  }

  const handleCancelUnbracketedDialog = () => {
    setPendingUnbracketedPrompt(null)
  }

  const handleConfirmApplyAndSave = () => {
    if (!pendingTranspositionSubmit || isSubmitting || submitInFlightRef.current)
      return
    const staged = pendingTranspositionSubmit
    const semitones = staged.activeSubmitTransposeSemitones
    setPendingTranspositionSubmit(null)

    const result = transposeChordSheetContent(
      staged.values.content,
      semitones,
      CHORD_SHEET_LIMITS.contentMax,
    )

    if (result.exceedsLimit) {
      toast.error(CHORD_SHEET_COPY.toastContentLimitReached, {
        id: 'chord-sheet-content-limit',
      })
      return
    }

    const nextKey =
      staged.values.key !== NO_KEY_VALUE
        ? transposeMusicalKey(staged.values.key, semitones)
        : staged.values.key

    proceedWithKeyCheckAndSubmit({
      ...staged,
      values: {
        ...staged.values,
        content: result.nextContent,
        key: nextKey,
      },
      forceContentDirty: true,
      appliedTransposition: true,
    })
  }

  const handleKeepOriginalAndSave = () => {
    if (!pendingTranspositionSubmit || isSubmitting || submitInFlightRef.current)
      return
    const staged = pendingTranspositionSubmit
    setPendingTranspositionSubmit(null)
    proceedWithKeyCheckAndSubmit(staged)
  }

  const handleCancelTranspositionDialog = () => {
    setApplyTranspositionOpen(false)
    setPendingTranspositionSubmit(null)
  }

  const handleInvalidSubmit = (
    formErrors: FieldErrors<ChordSheetFormValues>,
  ) => {
    const firstField = FIELD_FOCUS_ORDER.find((field) =>
      Boolean(formErrors[field]),
    )
    if (!firstField) return

    if (METADATA_FIELDS.has(firstField) && !isMetadataOpen) {
      if (isDesktop) {
        openRightPanel()
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setFocus(firstField)
          })
        })
      } else {
        pendingMetadataFocusFieldRef.current = firstField
        setMobileDrawer('metadata')
      }
      return
    }

    if (
      firstField === 'content' &&
      ((!isDesktop && mobileDrawer !== null) || viewMode === 'read')
    ) {
      const closingMobileSheet = !isDesktop && mobileDrawer !== null
      if (closingMobileSheet) {
        pendingContentFocusAfterSheetCloseRef.current = true
        setMobileDrawer(null)
      }
      if (viewMode === 'read') {
        stopChordAudio()
        setReadViewInstrumentOverride(null)
        setHoveredChord(null)
        setModalChord(null)
        setViewMode('write')
      }
      if (!closingMobileSheet) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setFocus('content')
          })
        })
      }
      return
    }

    setFocus(firstField)
  }

  const handleApplyInlineKey = (key: MusicalKey) => {
    setValue('key', key, { shouldDirty: true, shouldValidate: true })
  }

  const handleIgnoreInlineKey = (key: MusicalKey) => {
    setDismissedKey(key)
  }

  const handleAcceptDialogKey = (key: MusicalKey) => {
    if (!pendingKeyPrompt || isSubmitting || submitInFlightRef.current) return
    const { staged } = pendingKeyPrompt
    setPendingKeyPrompt(null)
    commitAndExecuteSubmit({
      ...staged,
      values: {
        ...staged.values,
        key,
      },
    })
  }

  const handleDeclineDialogKey = () => {
    if (!pendingKeyPrompt || isSubmitting || submitInFlightRef.current) return
    const { staged } = pendingKeyPrompt
    setPendingKeyPrompt(null)
    commitAndExecuteSubmit(staged)
  }

  const handleCancelDialogKey = () => {
    setPendingKeyPrompt(null)
  }

  const isSubmitDisabled = isSubmitting || (mode === 'edit' && !isDirty)
  const resolvedBackTo = backTo ?? cancelTo ?? CHORD_SHEETS_ROUTES.list
  const resolvedBackLabel = backLabel ?? CHORD_SHEET_COPY.backToList
  const resolvedFallbackTitle =
    pageTitle ??
    (mode === 'edit'
      ? CHORD_SHEET_COPY.editTitle
      : CHORD_SHEET_COPY.createTitle)

  const transpositionDialogMode: 'apply' | 'submit' =
    pendingTranspositionSubmit !== null ? 'submit' : 'apply'
  const isTranspositionDialogOpen =
    !unsaved.isBlocked &&
    (pendingTranspositionSubmit !== null || applyTranspositionOpen)
  const transpositionDialogSemitones =
    transpositionDialogMode === 'submit'
      ? (pendingTranspositionSubmit?.activeSubmitTransposeSemitones ?? 0)
      : effectiveTransposeSemitones
  const transpositionDialogCurrentKey: MusicalKey | null =
    transpositionDialogMode === 'submit'
      ? pendingTranspositionSubmit &&
        pendingTranspositionSubmit.values.key !== NO_KEY_VALUE
        ? pendingTranspositionSubmit.values.key
        : null
      : currentMusicalKey
  const showCenterKeyBanner =
    showInlineSuggestion && liveDetectedKey !== null && !isMetadataOpen

  return (
    <>
      <form
        ref={formLifecycleRef}
        id={formId}
        noValidate
        onKeyDown={(event) => {
          if (event.key === 'Escape' && hoveredChord !== null) {
            setHoveredChord(null)
          }
        }}
        onSubmit={(event) => {
          void handleSubmit(handleValidSubmit, handleInvalidSubmit)(event)
        }}
        className="flex min-h-0 flex-1 flex-col"
      >
        <ChordSheetEditorHeader
          mode={mode}
          backTo={resolvedBackTo}
          backLabel={resolvedBackLabel}
          backState={backState ?? cancelState}
          cancelTo={cancelTo}
          cancelState={cancelState}
          fallbackTitle={resolvedFallbackTitle}
          watchedName={watchedName}
          watchedInstrument={watchedInstrument}
          watchedKey={watchedKey}
          watchedTempo={watchedTempo}
          activeCapo={activeCapo}
          usedChordsCount={usedChords.length}
          isDesktop={isDesktop}
          isChordsOpen={isChordsOpen}
          isMetadataOpen={isMetadataOpen}
          leftPanelId={LEFT_PANEL_ID}
          rightPanelId={RIGHT_PANEL_ID}
          hasMetadataErrors={hasMetadataErrors}
          isSubmitting={isSubmitting}
          isSubmitDisabled={isSubmitDisabled}
          onToggleChords={handleToggleChords}
          onToggleMetadata={handleToggleMetadata}
          onOpenMetadata={handleOpenMetadata}
        />

        <div
          data-slot="editor-studio-workspace"
          className="flex min-h-0 w-full flex-1 flex-col lg:flex-row lg:overflow-hidden"
        >
          {/* Left collapsible chord panel (desktop) + left Sheet (mobile) */}
          <ChordSheetsSidebar
            id={LEFT_PANEL_ID}
            isDesktop={isDesktop}
            isOpen={isChordsOpen}
            onOpenChange={(open) => {
              if (!isDesktop) {
                setMobileDrawer(open ? 'chords' : null)
              }
            }}
            initialTab={initialLeftTab}
            instrument={effectiveViewInstrument}
            capo={readingState.effectiveDiagramCapo}
            capoAdaptedFrom={readingState.adaptedFromCapo}
            transposeSemitones={effectiveTransposeSemitones}
            isReadMode={viewMode === 'read'}
            voicingBySymbol={voicingBySymbol}
            onVoicingChange={handleVoicingChange}
            usedChords={usedChords}
            onInsertChord={handleInsertChord}
            disabled={isSubmitting}
            onMobileSheetCloseAutoFocus={handleMobileSheetCloseAutoFocus}
          />

          {/* Center Content Canvas — custom decoupled editor & monospace hybrid ChordPro reader */}
          <section
            aria-labelledby="chord-sheet-content-heading"
            data-slot="editor-content-canvas"
            className="flex min-h-0 min-w-0 flex-1 flex-col p-3 sm:p-4 lg:p-5"
          >
            <p role="status" aria-atomic="true" className="sr-only">
              {ignoreStatusAnnouncement}
            </p>

            {(showCenterKeyBanner || showUnbracketedBanner) && (
              <div className="mb-3 flex shrink-0 flex-col gap-2">
                {showCenterKeyBanner && liveDetectedKey !== null && (
                  <KeyDetectionBanner
                    detectedKey={liveDetectedKey}
                    disabled={isSubmitting}
                    onApply={handleApplyInlineKey}
                    onIgnore={handleIgnoreInlineKey}
                  />
                )}

                {showUnbracketedBanner && (
                  <UnbracketedChordsBanner
                    detection={liveUnbracketedDetection}
                    disabled={isSubmitting}
                    onAdjust={handleAdjustInlineUnbracketedChords}
                    onIgnore={handleIgnoreInlineUnbracketedChords}
                  />
                )}
              </div>
            )}

            <Controller
              name="content"
              control={control}
              render={({ field }) => (
                <ChordSheetContentEditor
                  value={field.value}
                  deferredValue={deferredContent}
                  viewMode={viewMode}
                  onViewModeChange={handleViewModeChange}
                  transposeSemitones={effectiveTransposeSemitones}
                  onTransposeSemitonesChange={handleTransposeSemitonesChange}
                  hasChords={hasChords}
                  currentKey={currentMusicalKey}
                  onRequestApplyTransposition={() => {
                    setHoveredChord(null)
                    setApplyTranspositionOpen(true)
                  }}
                  onInsertSection={handleInsertSection}
                  textareaId="chord-sheet-content"
                  textareaName={field.name}
                  textareaRef={(element) => {
                    field.ref(element)
                    contentTextareaRef.current = element
                  }}
                  readerRef={readerContainerRef}
                  onContentChange={(event) => {
                    field.onChange(event)
                    if (ignoreStatusAnnouncement !== '') {
                      setIgnoreStatusAnnouncement('')
                    }
                    if (
                      dismissedChordCounts !== null &&
                      event.target.value.trim().length === 0
                    ) {
                      setDismissedChordCounts(null)
                    }
                  }}
                  onContentBlur={field.onBlur}
                  onTextareaCursorSync={syncContentSelection}
                  formattedCharCounter={formattedCharCounter}
                  showCharCounter={showCharCounter}
                  isOverLimit={isContentOverLimit}
                  errorMessage={errors.content?.message}
                  disabled={isSubmitting}
                  onChordHover={handleChordHover}
                  onChordHoverEnd={handleChordHoverEnd}
                  onChordClick={handleChordClick}
                  fontScale={readerFontScale}
                  onDecreaseFontScale={decreaseFontScale}
                  onIncreaseFontScale={increaseFontScale}
                  onResetFontScale={resetFontScale}
                  originalInstrument={watchedInstrument}
                  viewInstrument={effectiveViewInstrument}
                  onViewInstrumentChange={handleReadViewInstrumentChange}
                  capoAdaptationSemitones={readingState.capoAdaptationSemitones}
                  adaptedFromCapo={readingState.adaptedFromCapo}
                />
              )}
            />
          </section>

          {/* Right collapsible animated metadata panel (desktop lg+) */}
          {isDesktop && (
            <div
              data-slot="editor-right-pane"
              data-state={desktopRightOpen ? 'open' : 'closed'}
              className={cn(
                'flex min-h-0 shrink-0 overflow-hidden transition-[width] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none',
                desktopRightOpen
                  ? 'w-[18.5rem] xl:w-80'
                  : 'pointer-events-none w-0',
              )}
            >
              <aside
                id={RIGHT_PANEL_ID}
                aria-label={CHORD_SHEET_COPY.metadataPanelAriaLabel}
                aria-hidden={!desktopRightOpen}
                inert={!desktopRightOpen}
                data-slot="chord-sheet-metadata-aside"
                className={cn(
                  'studio-scroll flex min-h-0 w-[18.5rem] shrink-0 flex-col overflow-y-auto border-l border-border/80 bg-card/65 p-4 duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] xl:w-80 xl:p-5 motion-reduce:transition-none',
                  desktopRightOpen
                    ? 'visible translate-x-0 opacity-100 transition-[translate,opacity]'
                    : 'invisible translate-x-4 opacity-0 transition-[translate,opacity,visibility]',
                )}
              >
                <ChordSheetMetadataPanel
                  formId={formId}
                  control={control}
                  errors={errors}
                  selectedInstrument={watchedInstrument}
                  onInstrumentChange={handleInstrumentChange}
                  isSubmitting={isSubmitting}
                  showInlineKeySuggestion={
                    showInlineSuggestion && desktopRightOpen
                  }
                  liveDetectedKey={liveDetectedKey}
                  onApplyInlineKey={handleApplyInlineKey}
                  onIgnoreInlineKey={handleIgnoreInlineKey}
                  variant="desktop"
                />
              </aside>
            </div>
          )}
        </div>

        {/* Mobile / tablet right Sheet drawer for Metadata (< lg only) */}
        {!isDesktop && (
          <Sheet
            open={mobileDrawer === 'metadata'}
            onOpenChange={(open) => setMobileDrawer(open ? 'metadata' : null)}
          >
            <SheetContent
              side="right"
              className="gap-3 p-0"
              onOpenAutoFocus={handleMetadataSheetOpenAutoFocus}
              onCloseAutoFocus={handleMetadataSheetCloseAutoFocus}
            >
              <SheetHeader className="border-b border-border/80 pb-3">
                <SheetTitle>{CHORD_SHEET_COPY.metadataDrawerTitle}</SheetTitle>
                <SheetDescription className="sr-only">
                  {watchedInstrument === 'piano'
                    ? CHORD_SHEET_COPY.metadataDrawerDescriptionPiano
                    : CHORD_SHEET_COPY.metadataDrawerDescription}
                </SheetDescription>
              </SheetHeader>

              <div className="studio-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-6">
                <ChordSheetMetadataPanel
                  formId={formId}
                  control={control}
                  errors={errors}
                  selectedInstrument={watchedInstrument}
                  onInstrumentChange={handleInstrumentChange}
                  isSubmitting={isSubmitting}
                  showInlineKeySuggestion={showInlineSuggestion}
                  liveDetectedKey={liveDetectedKey}
                  onApplyInlineKey={handleApplyInlineKey}
                  onIgnoreInlineKey={handleIgnoreInlineKey}
                  variant="drawer"
                />
              </div>
            </SheetContent>
          </Sheet>
        )}
      </form>

      {/* Parent-owned Read-mode chord overlays (decoupled from ChordSheetContentEditor) */}
      <ChordPreviewHoverCard
        hoveredChord={modalChord === null ? hoveredChord : null}
        instrument={effectiveViewInstrument}
        capo={readingState.effectiveDiagramCapo}
        capoAdaptedFrom={readingState.adaptedFromCapo}
        voicingBySymbol={voicingBySymbol}
        onDismiss={handleChordHoverEnd}
      />

      <ChordDiagramModal
        chord={modalChord}
        instrument={effectiveViewInstrument}
        capo={readingState.effectiveDiagramCapo}
        capoAdaptedFrom={readingState.adaptedFromCapo}
        transposeSemitones={effectiveTransposeSemitones}
        voicingBySymbol={voicingBySymbol}
        onVoicingChange={handleVoicingChange}
        onClose={() => setModalChord(null)}
      />

      <GuitarToPianoCapoDialog
        open={pendingCapoConversion !== null && !unsaved.isBlocked}
        capo={pendingCapoConversion?.capo ?? 0}
        sampleChord={pendingCapoConversion?.sampleChord ?? ''}
        currentKey={currentMusicalKey}
        onTransposeAndSwitch={handleConfirmTransposeToPiano}
        onKeepOriginalAndSwitch={handleKeepOriginalToPiano}
        onCancel={handleCancelCapoConversion}
      />

      <UnbracketedChordsDialog
        open={pendingUnbracketedPrompt !== null && !unsaved.isBlocked}
        detection={pendingUnbracketedPrompt?.detection ?? null}
        disabled={isSubmitting}
        onAccept={handleAcceptUnbracketedDialog}
        onDecline={handleDeclineUnbracketedDialog}
        onCancel={handleCancelUnbracketedDialog}
      />

      <ApplyTranspositionDialog
        open={isTranspositionDialogOpen}
        mode={transpositionDialogMode}
        semitones={transpositionDialogSemitones}
        currentKey={transpositionDialogCurrentKey}
        onConfirmApply={
          transpositionDialogMode === 'submit'
            ? handleConfirmApplyAndSave
            : handleConfirmApplyTransposition
        }
        onKeepOriginal={
          transpositionDialogMode === 'submit'
            ? handleKeepOriginalAndSave
            : undefined
        }
        onCancel={handleCancelTranspositionDialog}
      />

      <KeyDetectionDialog
        open={pendingKeyPrompt !== null && !unsaved.isBlocked}
        detectedKey={pendingKeyPrompt?.detectedKey ?? null}
        onAccept={handleAcceptDialogKey}
        onDecline={handleDeclineDialogKey}
        onCancel={handleCancelDialogKey}
      />

      <UnsavedChangesDialog
        open={unsaved.isBlocked}
        onStay={unsaved.stay}
        onLeave={unsaved.proceed}
      />
    </>
  )
}
