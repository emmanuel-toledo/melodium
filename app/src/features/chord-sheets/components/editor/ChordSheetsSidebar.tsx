import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { Badge } from '@/shared/components/shadcn/ui/badge'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/shared/components/shadcn/ui/sheet'
import type { ChordLibraryFilterState } from '@/shared/interfaces/chordDiagram.interface'
import { DEFAULT_CHORD_LIBRARY_FILTERS } from '@/shared/utils/chordTheory'
import { cn } from '@/shared/utils/cn'
import type { UsedChordItem } from '../../interfaces/chordSheet.interface'
import type { InstrumentId } from '../../types/chordSheet.type'
import {
  CHORD_LIBRARY_BATCH_SIZE,
  CHORD_SHEET_COPY,
} from '../../utils/chordSheetConstants'
import { ChordLibraryPanel } from './ChordLibraryPanel'
import { UsedChordsPanel } from '../chords/UsedChordsPanel'

export type ChordSidebarTab = 'used' | 'library'

interface ChordPanelTabListProps {
  activeTab: ChordSidebarTab
  usedChordsCount: number
  usedTabId: string
  libraryTabId: string
  tabPanelId: string
  onSelectTab: (tab: ChordSidebarTab) => void
}

/**
 * Accessible single-row segmented tablist with WAI-ARIA roving tabindex,
 * arrow/Home/End keyboard switching (selection follows focus), and non-color-only
 * active styling via border + bottom accent indicator (WCAG 1.4.1).
 */
function ChordPanelTabList({
  activeTab,
  usedChordsCount,
  usedTabId,
  libraryTabId,
  tabPanelId,
  onSelectTab,
}: ChordPanelTabListProps) {
  const usedRef = useRef<HTMLButtonElement | null>(null)
  const libraryRef = useRef<HTMLButtonElement | null>(null)

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    let nextTab: ChordSidebarTab | null = null

    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      nextTab = activeTab === 'used' ? 'library' : 'used'
    } else if (event.key === 'Home') {
      nextTab = 'used'
    } else if (event.key === 'End') {
      nextTab = 'library'
    }

    if (nextTab === null) return

    event.preventDefault()
    onSelectTab(nextTab)
    if (nextTab === 'used') {
      usedRef.current?.focus()
    } else {
      libraryRef.current?.focus()
    }
  }

  return (
    <div
      role="tablist"
      aria-label={CHORD_SHEET_COPY.chordTabsAriaLabel}
      onKeyDown={handleKeyDown}
      className="grid grid-cols-2 gap-1 rounded-xl border border-border/80 bg-muted/70 p-1"
    >
      <button
        ref={usedRef}
        id={usedTabId}
        type="button"
        role="tab"
        aria-selected={activeTab === 'used'}
        aria-controls={tabPanelId}
        tabIndex={activeTab === 'used' ? 0 : -1}
        onClick={() => onSelectTab('used')}
        className={cn(
          'relative inline-flex min-h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none',
          'aria-selected:border-primary/40 aria-selected:bg-background aria-selected:text-foreground aria-selected:shadow-xs aria-selected:after:absolute aria-selected:after:inset-x-3 aria-selected:after:bottom-0 aria-selected:after:h-0.5 aria-selected:after:rounded-full aria-selected:after:bg-primary aria-selected:after:content-[""]',
          activeTab !== 'used' &&
            'border-transparent text-muted-foreground hover:text-foreground',
        )}
      >
        <span>{CHORD_SHEET_COPY.usedChordsTabLabel}</span>
        {usedChordsCount > 0 && (
          <Badge
            variant="secondary"
            className="h-4 px-1.5 font-mono text-[10px] tabular-nums"
          >
            {usedChordsCount}
          </Badge>
        )}
      </button>

      <button
        ref={libraryRef}
        id={libraryTabId}
        type="button"
        role="tab"
        aria-selected={activeTab === 'library'}
        aria-controls={tabPanelId}
        tabIndex={activeTab === 'library' ? 0 : -1}
        onClick={() => onSelectTab('library')}
        className={cn(
          'relative inline-flex min-h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none',
          'aria-selected:border-primary/40 aria-selected:bg-background aria-selected:text-foreground aria-selected:shadow-xs aria-selected:after:absolute aria-selected:after:inset-x-3 aria-selected:after:bottom-0 aria-selected:after:h-0.5 aria-selected:after:rounded-full aria-selected:after:bg-primary aria-selected:after:content-[""]',
          activeTab !== 'library' &&
            'border-transparent text-muted-foreground hover:text-foreground',
        )}
      >
        <span>{CHORD_SHEET_COPY.chordLibraryTabLabel}</span>
      </button>
    </div>
  )
}

export interface ChordSheetsSidebarProps {
  id?: string
  isDesktop: boolean
  isOpen: boolean
  onOpenChange?: (open: boolean) => void
  initialTab?: ChordSidebarTab
  instrument: InstrumentId
  capo: number
  /** Non-null when viewing a Guitar capo sheet adapted to Piano real pitch in Read mode. */
  capoAdaptedFrom?: number | null
  /** Active visual transposition offset from Read mode (shown as notice in `En esta hoja`). */
  transposeSemitones?: number
  /** True while the center editor is in Read mode (shows hint and disables `+ Insertar`). */
  isReadMode?: boolean
  /** Optional controlled voicing map shared with Read-mode chord previews/modal (Spec 003 v1.5.0). */
  voicingBySymbol?: Readonly<Record<string, number>>
  onVoicingChange?: (voicingKey: string, nextIndex: number) => void
  usedChords: readonly UsedChordItem[]
  onInsertChord: (
    symbol: string,
    options: { fromMobileSheet: boolean },
  ) => void
  disabled?: boolean
  /** Called by Radix `Dialog.Content` when the mobile `Sheet` closes so focus/caret can return to `Contenido`. */
  onMobileSheetCloseAutoFocus?: (event: Event) => void
}

/**
 * Left collapsible studio chord panel (desktop `lg+`) and spatially consistent
 * left slide-over `Sheet` drawer (`< lg`), switching cleanly between
 * `"En esta hoja"` and `"Biblioteca"` via segmented tabs while preserving shared
 * voicing selection and local library filters across collapse/expand cycles
 * (Spec 003 v1.4.0 FR-18..FR-22, D34).
 */
export function ChordSheetsSidebar({
  id,
  isDesktop,
  isOpen,
  onOpenChange,
  initialTab = 'library',
  instrument,
  capo,
  capoAdaptedFrom = null,
  transposeSemitones = 0,
  isReadMode = false,
  voicingBySymbol: controlledVoicingBySymbol,
  onVoicingChange: controlledOnVoicingChange,
  usedChords,
  onInsertChord,
  disabled = false,
  onMobileSheetCloseAutoFocus,
}: ChordSheetsSidebarProps) {
  const [activeTab, setActiveTab] = useState<ChordSidebarTab>(initialTab)
  const [internalVoicingBySymbol, setInternalVoicingBySymbol] = useState<
    Record<string, number>
  >({})
  const [libraryFilters, setLibraryFilters] = useState<ChordLibraryFilterState>(
    DEFAULT_CHORD_LIBRARY_FILTERS,
  )
  // Pair visible count with instrument so switching instruments resets batch pagination cleanly without useEffect.
  const [visibleState, setVisibleState] = useState<{
    instrument: InstrumentId
    count: number
  }>({
    instrument,
    count: CHORD_LIBRARY_BATCH_SIZE,
  })
  const libraryVisibleCount =
    visibleState.instrument === instrument
      ? visibleState.count
      : CHORD_LIBRARY_BATCH_SIZE
  const setLibraryVisibleCount = (nextCount: number) => {
    setVisibleState({ instrument, count: nextCount })
  }

  const tabsBaseId = useId()
  const usedTabId = `${tabsBaseId}-used-tab`
  const libraryTabId = `${tabsBaseId}-library-tab`
  const tabPanelId = `${tabsBaseId}-panel`

  const voicingBySymbol = controlledVoicingBySymbol ?? internalVoicingBySymbol

  const handleVoicingChange = (canonicalSymbol: string, nextIndex: number) => {
    if (controlledOnVoicingChange) {
      controlledOnVoicingChange(canonicalSymbol, nextIndex)
      return
    }
    setInternalVoicingBySymbol((prev) => ({
      ...prev,
      [canonicalSymbol]: nextIndex,
    }))
  }

  const isTransposedWritePreview = !isReadMode && transposeSemitones !== 0
  const libraryInsertDisabled = disabled || isReadMode
  const usedInsertDisabled =
    disabled || isReadMode || isTransposedWritePreview

  const handleDesktopInsert = (symbol: string) => {
    onInsertChord(symbol, { fromMobileSheet: false })
  }

  const handleMobileInsert = (symbol: string) => {
    onInsertChord(symbol, { fromMobileSheet: true })
  }

  const activeTabLabelId = activeTab === 'library' ? libraryTabId : usedTabId

  if (isDesktop) {
    return (
      <div
        data-slot="editor-left-pane"
        data-state={isOpen ? 'open' : 'closed'}
        className={cn(
          'flex min-h-0 shrink-0 overflow-hidden transition-[width] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none',
          isOpen ? 'w-80 xl:w-[21rem]' : 'pointer-events-none w-0',
        )}
      >
        <aside
          id={id}
          aria-label={CHORD_SHEET_COPY.chordToolsAriaLabel}
          aria-hidden={!isOpen}
          inert={!isOpen}
          data-slot="chord-sheets-sidebar"
          className={cn(
            'flex min-h-0 w-80 shrink-0 flex-col border-r border-border/80 bg-card/65 duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] xl:w-[21rem] motion-reduce:transition-none',
            isOpen
              ? 'visible translate-x-0 opacity-100 transition-[translate,opacity]'
              : 'invisible -translate-x-4 opacity-0 transition-[translate,opacity,visibility]',
          )}
        >
          <h2 className="sr-only">{CHORD_SHEET_COPY.chordToolsAriaLabel}</h2>

          <div className="shrink-0 border-b border-border/70 p-3.5">
            <ChordPanelTabList
              activeTab={activeTab}
              usedChordsCount={usedChords.length}
              usedTabId={usedTabId}
              libraryTabId={libraryTabId}
              tabPanelId={tabPanelId}
              onSelectTab={setActiveTab}
            />
          </div>

          <div
            id={tabPanelId}
            role="tabpanel"
            aria-labelledby={activeTabLabelId}
            className="flex min-h-0 flex-1 flex-col gap-2.5 gap-y-4 p-3.5"
          >
            {isReadMode && (
              <p
                data-slot="sidebar-read-mode-hint"
                className="shrink-0 rounded-xl border border-border/70 bg-muted/45 px-3 py-2 text-xs text-muted-foreground"
              >
                {CHORD_SHEET_COPY.readModeInsertDisabledHint}
              </p>
            )}

            {activeTab === 'used' && isTransposedWritePreview && (
              <p
                data-slot="sidebar-transpose-insert-hint"
                className="shrink-0 rounded-xl border border-border/70 bg-muted/45 px-3 py-2 text-xs text-muted-foreground"
              >
                {CHORD_SHEET_COPY.transposeInsertDisabledHint}
              </p>
            )}

            {activeTab === 'used' ? (
              <UsedChordsPanel
                usedChords={usedChords}
                instrument={instrument}
                capo={capo}
                capoAdaptedFrom={capoAdaptedFrom}
                transposeSemitones={transposeSemitones}
                voicingBySymbol={voicingBySymbol}
                onVoicingChange={handleVoicingChange}
                onInsertChord={handleDesktopInsert}
                disabled={usedInsertDisabled}
                variant="studio"
              />
            ) : (
              <ChordLibraryPanel
                instrument={instrument}
                capo={capo}
                voicingBySymbol={voicingBySymbol}
                onVoicingChange={handleVoicingChange}
                onInsertChord={handleDesktopInsert}
                disabled={libraryInsertDisabled}
                variant="studio"
                filters={libraryFilters}
                onFiltersChange={setLibraryFilters}
                visibleCount={libraryVisibleCount}
                onVisibleCountChange={setLibraryVisibleCount}
              />
            )}
          </div>
        </aside>
      </div>
    )
  }

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="gap-3 p-0"
        onCloseAutoFocus={onMobileSheetCloseAutoFocus}
      >
        <SheetHeader className="pb-1">
          <SheetTitle>{CHORD_SHEET_COPY.mobileDrawerTitle}</SheetTitle>
          <SheetDescription className="sr-only">
            {CHORD_SHEET_COPY.mobileDrawerDescription}
          </SheetDescription>
        </SheetHeader>

        <div className="shrink-0 border-b border-border px-4 pb-3">
          <ChordPanelTabList
            activeTab={activeTab}
            usedChordsCount={usedChords.length}
            usedTabId={usedTabId}
            libraryTabId={libraryTabId}
            tabPanelId={tabPanelId}
            onSelectTab={setActiveTab}
          />
        </div>

        <div
          id={tabPanelId}
          role="tabpanel"
          aria-labelledby={activeTabLabelId}
          className="flex min-h-0 flex-1 flex-col gap-2.5 px-4 pb-4"
        >
          {isReadMode && (
            <p
              data-slot="sidebar-read-mode-hint"
              className="shrink-0 rounded-xl border border-border/70 bg-muted/45 px-3 py-2 text-xs text-muted-foreground"
            >
              {CHORD_SHEET_COPY.readModeInsertDisabledHint}
            </p>
          )}

          {activeTab === 'used' && isTransposedWritePreview && (
            <p
              data-slot="sidebar-transpose-insert-hint"
              className="shrink-0 rounded-xl border border-border/70 bg-muted/45 px-3 py-2 text-xs text-muted-foreground"
            >
              {CHORD_SHEET_COPY.transposeInsertDisabledHint}
            </p>
          )}

          {activeTab === 'used' ? (
            <UsedChordsPanel
              usedChords={usedChords}
              instrument={instrument}
              capo={capo}
              capoAdaptedFrom={capoAdaptedFrom}
              transposeSemitones={transposeSemitones}
              voicingBySymbol={voicingBySymbol}
              onVoicingChange={handleVoicingChange}
              onInsertChord={handleMobileInsert}
              disabled={usedInsertDisabled}
              variant="drawer"
            />
          ) : (
            <ChordLibraryPanel
              instrument={instrument}
              capo={capo}
              voicingBySymbol={voicingBySymbol}
              onVoicingChange={handleVoicingChange}
              onInsertChord={handleMobileInsert}
              disabled={libraryInsertDisabled}
              variant="drawer"
              filters={libraryFilters}
              onFiltersChange={setLibraryFilters}
              visibleCount={libraryVisibleCount}
              onVisibleCountChange={setLibraryVisibleCount}
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
