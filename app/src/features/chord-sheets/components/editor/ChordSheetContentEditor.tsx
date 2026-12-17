import {
  useState,
  type ChangeEventHandler,
  type FocusEventHandler,
  type Ref,
} from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  Minus,
  PenLine,
  Plus,
  RotateCcw,
} from "lucide-react";
import { Badge } from "@/shared/components/shadcn/ui/badge";
import { Label } from "@/shared/components/shadcn/ui/label";
import { Textarea } from "@/shared/components/shadcn/ui/textarea";
import { cn } from "@/shared/utils/cn";
import type {
  ChordSheetReaderFontScale,
  InstrumentId,
  MusicalKey,
} from "../../types/chordSheet.type";
import {
  CHORD_SHEET_COPY,
  CHORD_SHEET_LIMITS,
  DEFAULT_INSTRUMENT,
  DEFAULT_READER_FONT_SCALE,
} from "../../utils/chordSheetConstants";
import {
  CHORD_SHEET_SECTIONS,
  formatSemitoneOffset,
  transposeMusicalKey,
} from "../../utils/chordSheetContent";
import {
  ChordSheetReader,
  type ChordInteractionEvent,
} from "../chords/ChordSheetReader";
import { ReaderFontScaleControls } from "../chords/ReaderFontScaleControls";
import { ReadingInstrumentSwitcher } from "../chords/ReadingInstrumentSwitcher";

export type ChordSheetEditorViewMode = "write" | "read";

export interface ChordSheetContentEditorProps {
  /** Controlled raw content string (synced with RHF `<Controller name="content" />`). */
  value: string;
  /** Deferred content used for Read-mode parsing to protect INP on 50k-char sheets. */
  deferredValue?: string;
  /** Active view mode (`'write'` | `'read'`). */
  viewMode: ChordSheetEditorViewMode;
  onViewModeChange: (mode: ChordSheetEditorViewMode) => void;
  /** Visual transposition offset in semitones (`-11..+11`). */
  transposeSemitones: number;
  onTransposeSemitonesChange: (nextSemitones: number) => void;
  /** Whether the document contains at least one valid bracketed chord. */
  hasChords: boolean;
  /** Current selected musical key (optional; used purely for live key preview e.g. `Em → F#m`). */
  currentKey?: MusicalKey | null;
  /** Opens confirmation dialog to permanently apply visual transposition to the form. */
  onRequestApplyTransposition: () => void;
  /** Inserts a quick-action section tag (`[Intro]`, `[Verso]`, etc.) at the active cursor. */
  onInsertSection: (sectionLabel: string) => void;
  /** Textarea wiring props from RHF `<Controller>` + cursor synchronization. */
  textareaId: string;
  textareaName: string;
  textareaRef: (element: HTMLTextAreaElement | null) => void;
  onContentChange: ChangeEventHandler<HTMLTextAreaElement>;
  onContentBlur: FocusEventHandler<HTMLTextAreaElement>;
  onTextareaCursorSync: (target: HTMLTextAreaElement) => void;
  /** Character counter & validation error state. */
  formattedCharCounter: string;
  showCharCounter: boolean;
  isOverLimit: boolean;
  errorMessage?: string;
  disabled?: boolean;
  /** Decoupled chord preview callbacks (zero catalog/modal dependency inside this component). */
  onChordHover?: (event: ChordInteractionEvent) => void;
  onChordHoverEnd?: () => void;
  onChordClick?: (event: ChordInteractionEvent) => void;
  /** Shared reading font scale (`sm` | `md` | `lg` | `xl`) applied in Read mode only. */
  fontScale?: ChordSheetReaderFontScale;
  onDecreaseFontScale?: () => void;
  onIncreaseFontScale?: () => void;
  onResetFontScale?: () => void;
  /** Non-destructive viewing-instrument controls in Read mode (Spec 008 FR-6/FR-7). */
  originalInstrument?: InstrumentId;
  viewInstrument?: InstrumentId;
  onViewInstrumentChange?: (nextInstrument: InstrumentId) => void;
  capoAdaptationSemitones?: number;
  adaptedFromCapo?: number | null;
  /** Optional ref forwarded to `ChordSheetReader` for deterministic Read-mode focus handoff (Spec 011). */
  readerRef?: Ref<HTMLDivElement>;
}

const NOOP = () => {};

/**
 * Custom decoupled chord-sheet content container (Spec 003 v1.5.0 FR-24 / D36–D37):
 * - Write mode: horizontal scrollable quick-action section buttons + monospace `<Textarea>`.
 * - Read mode: `-11..+11` visual transposition + shared `A− / % / A+` font scale toolbar + `ChordSheetReader`.
 * - Zero dependency on chord catalogs, diagram SVGs, or modal components.
 */
export function ChordSheetContentEditor({
  value,
  deferredValue,
  viewMode,
  onViewModeChange,
  transposeSemitones,
  onTransposeSemitonesChange,
  hasChords,
  currentKey = null,
  onRequestApplyTransposition,
  onInsertSection,
  textareaId,
  textareaName,
  textareaRef,
  onContentChange,
  onContentBlur,
  onTextareaCursorSync,
  formattedCharCounter,
  showCharCounter,
  isOverLimit,
  errorMessage,
  disabled = false,
  onChordHover,
  onChordHoverEnd,
  onChordClick,
  fontScale = DEFAULT_READER_FONT_SCALE,
  onDecreaseFontScale = NOOP,
  onIncreaseFontScale = NOOP,
  onResetFontScale = NOOP,
  originalInstrument = DEFAULT_INSTRUMENT,
  viewInstrument = originalInstrument,
  onViewInstrumentChange = NOOP,
  capoAdaptationSemitones = 0,
  adaptedFromCapo = null,
  readerRef,
}: ChordSheetContentEditorProps) {
  const [toolbarStatus, setToolbarStatus] = useState("");
  const isWriteMode = viewMode === "write";
  const readerContent = deferredValue ?? value;
  const formattedOffset = formatSemitoneOffset(transposeSemitones);
  const totalDisplaySemitones = hasChords
    ? transposeSemitones + capoAdaptationSemitones
    : 0;
  const effectiveShiftMod12 = ((totalDisplaySemitones % 12) + 12) % 12;
  const transposedKeyPreview =
    currentKey && hasChords && effectiveShiftMod12 !== 0
      ? transposeMusicalKey(currentKey, totalDisplaySemitones)
      : null;

  const capoAdaptationNotice =
    hasChords && adaptedFromCapo !== null
      ? transposeSemitones !== 0
        ? CHORD_SHEET_COPY.capoAdaptedAndTransposedNotice(
            adaptedFromCapo,
            formattedOffset,
          )
        : CHORD_SHEET_COPY.capoAdaptedNotice(adaptedFromCapo)
      : null;

  const canDecrease =
    !disabled &&
    hasChords &&
    transposeSemitones > CHORD_SHEET_LIMITS.transposeMin;
  const canIncrease =
    !disabled &&
    hasChords &&
    transposeSemitones < CHORD_SHEET_LIMITS.transposeMax;

  return (
    <div
      data-slot="chord-sheet-content-editor"
      data-view-mode={viewMode}
      className="flex min-h-0 flex-1 flex-col gap-2.5 rounded-2xl border border-border/80 bg-card p-4 shadow-xs sm:p-7"
    >
      {/* Top row: section heading, content label, optional pending badge/counter, and Write/Read switch */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-3">
        <div className="flex flex-wrap items-baseline gap-2">
          <h2 id="chord-sheet-content-heading" className="font-heading text-sm font-semibold tracking-tight text-foreground">
            {CHORD_SHEET_COPY.sectionContent}
          </h2>

          <Label htmlFor={textareaId} className="text-xs font-medium text-muted-foreground">
            <span className="sr-only">{CHORD_SHEET_COPY.contentAriaLabel}</span>
            <span aria-hidden="true" className="text-destructive">
              *
            </span>
          </Label>

          {isWriteMode && transposeSemitones !== 0 && hasChords && (
            <Badge
              variant="secondary"
              data-slot="pending-transpose-write-badge"
              className="font-mono text-[11px] tabular-nums"
            >
              {CHORD_SHEET_COPY.transposePendingWriteBadge(formattedOffset)}
            </Badge>
          )}
        </div>
      </div>

      <div className="flex items-start flex-col gap-2 gap-y-4 my-2">
        {/* Change view mode from write to read */}
        <div
          role="group"
          aria-label={CHORD_SHEET_COPY.contentViewModeAriaLabel}
          data-slot="content-view-mode-switch"
          className="inline-flex items-center gap-1 rounded-xl border border-border/80 bg-muted/70 p-1"
        >
          <button
            type="button"
            disabled={disabled}
            aria-pressed={isWriteMode}
            data-slot="view-mode-write"
            onClick={() => onViewModeChange("write")}
            className={cn(
              "relative inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none",
              isWriteMode
                ? 'border-primary/40 bg-background text-foreground shadow-xs after:absolute after:inset-x-2.5 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary after:content-[""]'
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            <PenLine aria-hidden="true" className="size-3.5 shrink-0" />
            <span>{CHORD_SHEET_COPY.contentViewWriteLabel}</span>
          </button>

          <button
            type="button"
            disabled={disabled}
            aria-pressed={!isWriteMode}
            data-slot="view-mode-read"
            onClick={() => onViewModeChange("read")}
            className={cn(
              "relative inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none",
              !isWriteMode
                ? 'border-primary/40 bg-background text-foreground shadow-xs after:absolute after:inset-x-2.5 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary after:content-[""]'
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            <BookOpen aria-hidden="true" className="size-3.5 shrink-0" />
            <span>{CHORD_SHEET_COPY.contentViewReadLabel}</span>
          </button>
        </div>

        {/* Secondary contextual toolbar: quick section pills (Write) OR transposition controls (Read) */}
        {isWriteMode ? (
          <div
            role="group"
            aria-label={CHORD_SHEET_COPY.sectionsBarAriaLabel}
            data-slot="section-quick-actions"
            className="studio-scroll flex w-full flex-col justify-center gap-1.5 overflow-x-auto pb-0.5"
          >
            <div className="flex w-max flex-nowrap items-center gap-1.5">
              {CHORD_SHEET_SECTIONS.map((section) => (
                <button
                  key={section.id}
                  type="button"
                  disabled={disabled}
                  aria-label={CHORD_SHEET_COPY.insertSectionAriaLabel(
                    section.label,
                  )}
                  onClick={() => onInsertSection(section.label)}
                  className="inline-flex min-h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-border/80 bg-background/80 px-2.5 text-xs font-medium whitespace-nowrap text-foreground transition-colors hover:border-primary/45 hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
                >
                  <Plus
                    aria-hidden="true"
                    className="size-3 shrink-0 text-primary"
                  />
                  <span>{section.label}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div
            data-slot="reader-transpose-toolbar"
            className="flex w-full shrink-0 flex-col gap-2 rounded-xl border border-border/75 bg-muted/40 px-3 py-2"
          >
            <p role="status" aria-atomic="true" className="sr-only">
              {toolbarStatus}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <ReadingInstrumentSwitcher
                  originalInstrument={originalInstrument}
                  value={viewInstrument}
                  disabled={disabled || !hasChords}
                  onChange={onViewInstrumentChange}
                  onAnnounce={setToolbarStatus}
                />

                <div
                  role="group"
                  aria-label={CHORD_SHEET_COPY.transposeToolbarAriaLabel}
                  className="flex flex-wrap items-center gap-2"
                >
                  <span className="text-xs font-medium text-foreground">
                    {CHORD_SHEET_COPY.transposeLabel}
                  </span>

                  <div className="inline-flex items-center gap-1 rounded-full border border-border bg-background/90 p-0.5">
                    <button
                      type="button"
                      disabled={!canDecrease}
                      aria-label={CHORD_SHEET_COPY.transposeDownLabel}
                      onClick={() =>
                        onTransposeSemitonesChange(
                          Math.max(
                            CHORD_SHEET_LIMITS.transposeMin,
                            transposeSemitones - 1,
                          ),
                        )
                      }
                      className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none"
                    >
                      <Minus aria-hidden="true" className="size-3.5" />
                    </button>

                    <span
                      data-slot="transpose-offset-value"
                      aria-live="polite"
                      className={cn(
                        "min-w-10 px-1 text-center font-mono text-xs font-semibold tabular-nums",
                        transposeSemitones !== 0 && hasChords
                          ? "text-primary"
                          : "text-muted-foreground",
                      )}
                    >
                      {formattedOffset} st
                    </span>

                    <button
                      type="button"
                      disabled={!canIncrease}
                      aria-label={CHORD_SHEET_COPY.transposeUpLabel}
                      onClick={() =>
                        onTransposeSemitonesChange(
                          Math.min(
                            CHORD_SHEET_LIMITS.transposeMax,
                            transposeSemitones + 1,
                          ),
                        )
                      }
                      className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none"
                    >
                      <Plus aria-hidden="true" className="size-3.5" />
                    </button>
                  </div>

                  {!hasChords && (
                    <span className="text-xs text-muted-foreground">
                      {CHORD_SHEET_COPY.transposeNoChordsHint}
                    </span>
                  )}

                  {hasChords && transposedKeyPreview !== null && currentKey && (
                    <Badge
                      variant="secondary"
                      data-slot="transpose-key-preview"
                      className="gap-1 font-mono text-[11px]"
                    >
                      <span>{currentKey}</span>
                      <ArrowRight aria-hidden="true" className="size-3" />
                      <span className="font-semibold text-primary">
                        {transposedKeyPreview}
                      </span>
                    </Badge>
                  )}

                  {capoAdaptationNotice !== null && (
                    <Badge
                      variant="outline"
                      data-slot="reader-capo-adapted-badge"
                      className="h-auto max-w-full text-left text-[11px] leading-snug font-medium whitespace-normal text-primary"
                    >
                      {capoAdaptationNotice}
                    </Badge>
                  )}
                </div>
              </div>

              <ReaderFontScaleControls
                fontScale={fontScale}
                disabled={disabled}
                onDecrease={onDecreaseFontScale}
                onIncrease={onIncreaseFontScale}
                onReset={onResetFontScale}
                onAnnounce={setToolbarStatus}
              />
            </div>

            {hasChords && transposeSemitones !== 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2">
                <span className="hidden text-xs text-muted-foreground xl:inline">
                  {CHORD_SHEET_COPY.transposePreviewHint}
                </span>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onTransposeSemitonesChange(0)}
                    className="inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-full border border-border bg-background/90 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
                  >
                    <RotateCcw
                      aria-hidden="true"
                      className="size-3 shrink-0"
                    />
                    <span>{CHORD_SHEET_COPY.transposeResetLabel}</span>
                  </button>

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={onRequestApplyTransposition}
                    className="inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-full bg-primary px-3 text-xs font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
                  >
                    <Check aria-hidden="true" className="size-3 shrink-0" />
                    <span>{CHORD_SHEET_COPY.transposeApplyLabel}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main canvas: controlled monospace Textarea (Write) OR decoupled ChordSheetReader (Read) */}
      {isWriteMode ? (
        <>
          <Textarea
            id={textareaId}
            name={textareaName}
            value={value}
            rows={16}
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            placeholder={CHORD_SHEET_COPY.fieldContentPlaceholder}
            disabled={disabled}
            aria-required="true"
            aria-invalid={Boolean(errorMessage)}
            aria-describedby={
              errorMessage
                ? "chord-sheet-content-hint chord-sheet-content-error"
                : "chord-sheet-content-hint"
            }
            className="studio-scroll min-h-[52dvh] w-full flex-1 scroll-mt-20 resize-y overflow-auto font-mono text-base leading-relaxed whitespace-pre md:text-sm lg:min-h-0 lg:resize-none"
            ref={textareaRef}
            onFocus={(event) => onTextareaCursorSync(event.currentTarget)}
            onClick={(event) => onTextareaCursorSync(event.currentTarget)}
            onKeyUp={(event) => onTextareaCursorSync(event.currentTarget)}
            onSelect={(event) => onTextareaCursorSync(event.currentTarget)}
            onChange={(event) => {
              onContentChange(event);
              onTextareaCursorSync(event.currentTarget);
            }}
            onBlur={(event) => {
              onContentBlur(event);
              onTextareaCursorSync(event.currentTarget);
            }}
          />

          <div className="flex shrink-0 flex-col gap-1">
            {showCharCounter && (
              <p
                aria-live="polite"
                className={cn(
                  "text-xs font-medium tabular-nums",
                  isOverLimit ? "text-destructive" : "text-muted-foreground",
                )}
              >
                {formattedCharCounter}
              </p>
            )}
            <p
              id="chord-sheet-content-hint"
              className="text-xs text-muted-foreground"
            >
              {CHORD_SHEET_COPY.fieldContentFormatHint}
            </p>
            {errorMessage && (
              <p
                id="chord-sheet-content-error"
                role="alert"
                className="text-sm text-destructive"
              >
                {errorMessage}
              </p>
            )}
          </div>
        </>
      ) : (
        <>
          <ChordSheetReader
            containerRef={readerRef}
            content={readerContent}
            transposeSemitones={totalDisplaySemitones}
            fontScale={fontScale}
            onChordHover={onChordHover}
            onChordHoverEnd={onChordHoverEnd}
            onChordClick={onChordClick}
          />
          {errorMessage && (
            <p
              id="chord-sheet-content-error"
              role="alert"
              className="shrink-0 text-sm text-destructive"
            >
              {errorMessage}
            </p>
          )}
        </>
      )}
    </div>
  );
}
