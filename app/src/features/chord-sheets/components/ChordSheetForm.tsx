import { useCallback, useDeferredValue, useId, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch, type FieldErrors } from "react-hook-form";
import { toast } from "sonner";
import { Label } from "@/shared/components/shadcn/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/shared/components/shadcn/ui/sheet";
import { Textarea } from "@/shared/components/shadcn/ui/textarea";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { cn } from "@/shared/utils/cn";
import { useUnsavedChanges } from "../hooks/useUnsavedChanges";
import type {
  ChordSheetNavState,
  CreateChordSheetInput,
} from "../interfaces/chordSheet.interface";
import { useChordSheetEditorStore } from "../stores/chordSheetEditor.store";
import type { ChordSheetFormValues } from "../types/chordSheet.form.type";
import type { ChordSheetFormMode, MusicalKey } from "../types/chordSheet.type";
import {
  chordSheetFormSchema,
  DEFAULT_CHORD_SHEET_FORM_VALUES,
  normalizeChordSheetContent,
  toChordSheetInput,
} from "../utils/chordSheet.schema";
import {
  CHORD_SHEET_COPY,
  CHORD_SHEET_LIMITS,
  CHORD_SHEETS_ROUTES,
  NO_KEY_VALUE,
} from "../utils/chordSheetConstants";
import { detectMusicalKey } from "../utils/detectMusicalKey";
import {
  extractUsedChords,
  insertChordIntoText,
} from "../utils/extractUsedChords";
import { formatCharacterCounter } from "../utils/formatChordSheet";
import { ChordSheetEditorHeader } from "./ChordSheetEditorHeader";
import { ChordSheetMetadataPanel } from "./ChordSheetMetadataPanel";
import { ChordSheetsSidebar, type ChordSidebarTab } from "./ChordSheetsSidebar";
import { KeyDetectionBanner } from "./KeyDetectionBanner";
import { KeyDetectionDialog } from "./KeyDetectionDialog";
import { UnsavedChangesDialog } from "./UnsavedChangesDialog";

const DESKTOP_MEDIA_QUERY = "(min-width: 1024px)";
const WIDE_DESKTOP_MEDIA_QUERY = "(min-width: 1280px)";

const LEFT_PANEL_ID = "editor-chords-panel";
const RIGHT_PANEL_ID = "editor-metadata-panel";

const FIELD_FOCUS_ORDER: readonly (keyof ChordSheetFormValues)[] = [
  "name",
  "instrument",
  "key",
  "tempo",
  "capo",
  "content",
];

const METADATA_FIELDS = new Set<keyof ChordSheetFormValues>([
  "name",
  "instrument",
  "key",
  "tempo",
  "capo",
]);

export interface ChordSheetFormSubmitHelpers {
  bypassNextNavigation: () => void;
  resetBypass: () => void;
  resetForm: (values: ChordSheetFormValues) => void;
}

interface ChordSheetFormProps {
  mode: ChordSheetFormMode;
  defaultValues?: ChordSheetFormValues;
  backTo?: string;
  backLabel?: string;
  backState?: ChordSheetNavState;
  pageTitle?: string;
  cancelTo: string;
  cancelState?: ChordSheetNavState;
  isSubmitting: boolean;
  onSubmit: (
    input: CreateChordSheetInput,
    values: ChordSheetFormValues,
    helpers: ChordSheetFormSubmitHelpers,
  ) => Promise<void> | void;
}

/**
 * Full-height 3-panel collapsible chord sheet studio editor shared by Create
 * and Edit routes (Spec 003 v1.4.0 FR-8, FR-9, FR-11, FR-13, FR-18..FR-22).
 *
 * - Left collapsible panel: tabbed Chords (`En esta hoja` | `Biblioteca`)
 * - Center canvas: expanding monospace chord sheet editor
 * - Right collapsible panel: single-mounted RHF `<Controller>` Metadata inspector
 * - `< lg` mobile/tablet: left Chords `Sheet` + right Metadata `Sheet`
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
  const formId = useId();
  const isDesktop = useMediaQuery(DESKTOP_MEDIA_QUERY);
  const isWideDesktop = useMediaQuery(WIDE_DESKTOP_MEDIA_QUERY);

  const {
    leftPanelOpen,
    rightPanelOpen,
    hasCustomPanelLayout,
    toggleLeftPanel,
    toggleRightPanel,
    openRightPanel,
  } = useChordSheetEditorStore();

  const {
    control,
    register,
    handleSubmit,
    getValues,
    setFocus,
    setValue,
    reset,
    formState: { errors, isDirty, dirtyFields },
  } = useForm<ChordSheetFormValues>({
    resolver: zodResolver(chordSheetFormSchema),
    defaultValues,
    shouldFocusError: false,
  });

  const watchedName = useWatch({ control, name: "name" });
  const watchedInstrument = useWatch({ control, name: "instrument" });
  const watchedCapo = useWatch({ control, name: "capo" });
  const watchedKey = useWatch({ control, name: "key" });
  const watchedTempo = useWatch({ control, name: "tempo" });
  const watchedContent = useWatch({ control, name: "content" });
  const deferredContent = useDeferredValue(watchedContent);

  const parsedCapo = Number.parseInt(watchedCapo, 10);
  const activeCapo = Number.isNaN(parsedCapo)
    ? 0
    : Math.min(
        CHORD_SHEET_LIMITS.capoMax,
        Math.max(CHORD_SHEET_LIMITS.capoMin, parsedCapo),
      );

  const usedChords = extractUsedChords(deferredContent, watchedInstrument);

  const liveDetectedKey =
    watchedKey === NO_KEY_VALUE ? detectMusicalKey(deferredContent) : null;

  const [dismissedKey, setDismissedKey] = useState<MusicalKey | null>(null);
  const [pendingKeyPrompt, setPendingKeyPrompt] = useState<{
    values: ChordSheetFormValues;
    detectedKey: MusicalKey;
  } | null>(null);
  const [mobileDrawer, setMobileDrawer] = useState<
    "chords" | "metadata" | null
  >(null);

  // Effective desktop panel visibility (adapts on `lg` until first manual toggle)
  const desktopLeftOpen = hasCustomPanelLayout
    ? leftPanelOpen
    : isWideDesktop
      ? true
      : mode === "edit";

  const desktopRightOpen = hasCustomPanelLayout
    ? rightPanelOpen
    : isWideDesktop
      ? true
      : mode === "create";

  const isChordsOpen = isDesktop ? desktopLeftOpen : mobileDrawer === "chords";
  const isMetadataOpen = isDesktop
    ? desktopRightOpen
    : mobileDrawer === "metadata";

  const initialLeftTab: ChordSidebarTab =
    mode === "edit" &&
    extractUsedChords(defaultValues.content, defaultValues.instrument).length >
      0
      ? "used"
      : "library";

  const contentTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const hasTouchedContentCursorRef = useRef(false);
  const lastSelectionRef = useRef<{ start: number; end: number } | null>(null);
  const pendingMobileCaretRef = useRef<number | null>(null);
  const pendingMetadataFocusFieldRef = useRef<
    keyof ChordSheetFormValues | null
  >(null);

  const {
    ref: registerContentRef,
    onChange: registerContentOnChange,
    onBlur: registerContentOnBlur,
    ...contentRegisterProps
  } = register("content");

  const setContentTextareaRef = useCallback(
    (element: HTMLTextAreaElement | null) => {
      registerContentRef(element);
      contentTextareaRef.current = element;
    },
    [registerContentRef],
  );

  const syncContentSelection = (target: HTMLTextAreaElement) => {
    hasTouchedContentCursorRef.current = true;
    const fallback = target.value.length;
    lastSelectionRef.current = {
      start: target.selectionStart ?? fallback,
      end: target.selectionEnd ?? fallback,
    };
  };

  const handleToggleChords = () => {
    if (isDesktop) {
      toggleLeftPanel(desktopLeftOpen, desktopRightOpen);
    } else {
      setMobileDrawer((prev) => (prev === "chords" ? null : "chords"));
    }
  };

  const handleToggleMetadata = () => {
    if (isDesktop) {
      toggleRightPanel(desktopLeftOpen, desktopRightOpen);
    } else {
      setMobileDrawer((prev) => (prev === "metadata" ? null : "metadata"));
    }
  };

  const handleOpenMetadata = () => {
    if (isDesktop) {
      openRightPanel(desktopLeftOpen);
    } else {
      setMobileDrawer("metadata");
    }
  };

  const handleInsertChord = (
    symbol: string,
    { fromMobileSheet }: { fromMobileSheet: boolean },
  ) => {
    if (isSubmitting) return;

    const currentContent = getValues("content") ?? "";
    const textarea = contentTextareaRef.current;

    let selectionStart = currentContent.length;
    let selectionEnd = currentContent.length;

    if (hasTouchedContentCursorRef.current) {
      if (fromMobileSheet) {
        selectionStart =
          lastSelectionRef.current?.start ?? currentContent.length;
        selectionEnd = lastSelectionRef.current?.end ?? selectionStart;
      } else {
        selectionStart =
          textarea?.selectionStart ??
          lastSelectionRef.current?.start ??
          currentContent.length;
        selectionEnd =
          textarea?.selectionEnd ??
          lastSelectionRef.current?.end ??
          selectionStart;
      }
    }

    const result = insertChordIntoText(
      currentContent,
      symbol,
      selectionStart,
      selectionEnd,
      CHORD_SHEET_LIMITS.contentMax,
    );

    if (!result.inserted) {
      toast.error(CHORD_SHEET_COPY.toastContentLimitReached, {
        id: "chord-sheet-content-limit",
      });
      return;
    }

    setValue("content", result.nextText, {
      shouldDirty: true,
      shouldValidate: false,
    });

    hasTouchedContentCursorRef.current = true;
    lastSelectionRef.current = {
      start: result.nextCaret,
      end: result.nextCaret,
    };

    if (fromMobileSheet) {
      pendingMobileCaretRef.current = result.nextCaret;
      toast.success(CHORD_SHEET_COPY.toastChordInserted(symbol), {
        id: "chord-sheet-chord-inserted",
      });
      return;
    }

    requestAnimationFrame(() => {
      const target = contentTextareaRef.current;
      if (!target) return;
      target.focus();
      target.setSelectionRange(result.nextCaret, result.nextCaret);
    });
  };

  const handleMobileSheetCloseAutoFocus = (event: Event) => {
    const pendingCaret = pendingMobileCaretRef.current;
    if (pendingCaret === null) return;

    pendingMobileCaretRef.current = null;
    event.preventDefault();

    const target = contentTextareaRef.current;
    if (!target) return;
    target.focus();
    target.setSelectionRange(pendingCaret, pendingCaret);
  };

  const handleMetadataSheetOpenAutoFocus = (event: Event) => {
    const fieldToFocus = pendingMetadataFocusFieldRef.current;
    if (!fieldToFocus) return;

    pendingMetadataFocusFieldRef.current = null;
    event.preventDefault();
    setFocus(fieldToFocus);
  };

  const showInlineSuggestion =
    liveDetectedKey !== null && dismissedKey !== liveDetectedKey;

  const hasMetadataErrors = Boolean(
    errors.name ||
    errors.instrument ||
    errors.key ||
    errors.tempo ||
    errors.capo,
  );

  const unsaved = useUnsavedChanges({
    isDirty,
    isSubmitting,
  });

  const normalizedContentLength =
    normalizeChordSheetContent(watchedContent).length;
  const showCharCounter =
    normalizedContentLength >= CHORD_SHEET_LIMITS.contentCounterThreshold;
  const isContentOverLimit =
    normalizedContentLength > CHORD_SHEET_LIMITS.contentMax;

  const executeSubmit = (values: ChordSheetFormValues) => {
    const input = toChordSheetInput(values);
    void onSubmit(input, values, {
      bypassNextNavigation: unsaved.bypassNextNavigation,
      resetBypass: unsaved.resetBypass,
      resetForm: (nextValues) => reset(nextValues),
    });
  };

  const handleValidSubmit = (values: ChordSheetFormValues) => {
    if (isSubmitting) return;

    const exactDetectedKey =
      values.key === NO_KEY_VALUE ? detectMusicalKey(values.content) : null;
    const hadInitialKey = defaultValues.key !== NO_KEY_VALUE;
    const shouldPromptOnEdit = Boolean(dirtyFields.content) || hadInitialKey;
    const shouldPrompt =
      exactDetectedKey !== null &&
      dismissedKey !== exactDetectedKey &&
      (mode === "create" || shouldPromptOnEdit);

    if (shouldPrompt) {
      setPendingKeyPrompt({ values, detectedKey: exactDetectedKey });
      return;
    }

    executeSubmit(values);
  };

  const handleInvalidSubmit = (
    formErrors: FieldErrors<ChordSheetFormValues>,
  ) => {
    const firstField = FIELD_FOCUS_ORDER.find((field) =>
      Boolean(formErrors[field]),
    );
    if (!firstField) return;

    if (METADATA_FIELDS.has(firstField) && !isMetadataOpen) {
      if (isDesktop) {
        openRightPanel(desktopLeftOpen);
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setFocus(firstField);
          });
        });
      } else {
        pendingMetadataFocusFieldRef.current = firstField;
        setMobileDrawer("metadata");
      }
      return;
    }

    setFocus(firstField);
  };

  const handleApplyInlineKey = (key: MusicalKey) => {
    setValue("key", key, { shouldDirty: true, shouldValidate: true });
  };

  const handleIgnoreInlineKey = (key: MusicalKey) => {
    setDismissedKey(key);
  };

  const handleAcceptDialogKey = (key: MusicalKey) => {
    if (!pendingKeyPrompt) return;
    const updatedValues: ChordSheetFormValues = {
      ...pendingKeyPrompt.values,
      key,
    };
    setValue("key", key, { shouldDirty: true, shouldValidate: true });
    setPendingKeyPrompt(null);
    executeSubmit(updatedValues);
  };

  const handleDeclineDialogKey = () => {
    if (!pendingKeyPrompt) return;
    const values = pendingKeyPrompt.values;
    setPendingKeyPrompt(null);
    executeSubmit(values);
  };

  const handleCancelDialogKey = () => {
    setPendingKeyPrompt(null);
  };

  const isSubmitDisabled = isSubmitting || (mode === "edit" && !isDirty);
  const resolvedBackTo = backTo ?? cancelTo ?? CHORD_SHEETS_ROUTES.list;
  const resolvedBackLabel = backLabel ?? CHORD_SHEET_COPY.backToList;
  const resolvedFallbackTitle =
    pageTitle ??
    (mode === "edit"
      ? defaultValues.name || CHORD_SHEET_COPY.editTitle
      : CHORD_SHEET_COPY.createTitle);

  return (
    <>
      <form
        id={formId}
        noValidate
        onSubmit={(event) => {
          void handleSubmit(handleValidSubmit, handleInvalidSubmit)(event);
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
                setMobileDrawer(open ? "chords" : null);
              }
            }}
            initialTab={initialLeftTab}
            instrument={watchedInstrument}
            capo={activeCapo}
            usedChords={usedChords}
            onInsertChord={handleInsertChord}
            disabled={isSubmitting}
            onMobileSheetCloseAutoFocus={handleMobileSheetCloseAutoFocus}
          />

          {/* Center Content Canvas — expands automatically when side panels collapse */}
          <section
            aria-labelledby="chord-sheet-content-heading"
            data-slot="editor-content-canvas"
            className="flex min-h-0 min-w-0 flex-1 flex-col p-3 sm:p-4 lg:p-5"
          >
            {showInlineSuggestion &&
              liveDetectedKey !== null &&
              !isMetadataOpen && (
                <div className="mb-3 shrink-0">
                  <KeyDetectionBanner
                    detectedKey={liveDetectedKey}
                    disabled={isSubmitting}
                    onApply={handleApplyInlineKey}
                    onIgnore={handleIgnoreInlineKey}
                  />
                </div>
              )}

            <div className="flex min-h-0 flex-1 flex-col gap-2.5 rounded-2xl border border-border/80 bg-card p-4 shadow-xs sm:p-5">
              <div className="flex shrink-0 flex-wrap items-baseline justify-between gap-2">
                <div className="flex flex-wrap items-baseline gap-2">
                  <h2
                    id="chord-sheet-content-heading"
                    className="font-heading text-sm font-semibold tracking-tight text-foreground"
                  >
                    {CHORD_SHEET_COPY.sectionContent}
                  </h2>
                  <Label
                    htmlFor="chord-sheet-content"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    {CHORD_SHEET_COPY.fieldContent}
                    <span aria-hidden="true" className="text-destructive">
                      *
                    </span>
                  </Label>
                </div>

                {showCharCounter && (
                  <p
                    aria-live="polite"
                    className={cn(
                      "font-mono text-xs font-medium tabular-nums",
                      isContentOverLimit
                        ? "text-destructive"
                        : "text-muted-foreground",
                    )}
                  >
                    {formatCharacterCounter(
                      normalizedContentLength,
                      CHORD_SHEET_LIMITS.contentMax,
                    )}
                  </p>
                )}
              </div>

              <Textarea
                id="chord-sheet-content"
                rows={16}
                spellCheck={false}
                autoCapitalize="none"
                autoCorrect="off"
                placeholder={CHORD_SHEET_COPY.fieldContentPlaceholder}
                disabled={isSubmitting}
                aria-required="true"
                aria-invalid={Boolean(errors.content)}
                aria-describedby={
                  errors.content
                    ? "chord-sheet-content-hint chord-sheet-content-error"
                    : "chord-sheet-content-hint"
                }
                className="studio-scroll min-h-[52dvh] w-full flex-1 scroll-mt-20 resize-y overflow-auto font-mono text-base leading-relaxed whitespace-pre md:text-sm lg:min-h-0 lg:resize-none"
                {...contentRegisterProps}
                ref={setContentTextareaRef}
                onFocus={(event) => syncContentSelection(event.currentTarget)}
                onClick={(event) => syncContentSelection(event.currentTarget)}
                onKeyUp={(event) => syncContentSelection(event.currentTarget)}
                onSelect={(event) => syncContentSelection(event.currentTarget)}
                onChange={(event) => {
                  void registerContentOnChange(event);
                  syncContentSelection(event.currentTarget);
                }}
                onBlur={(event) => {
                  void registerContentOnBlur(event);
                  syncContentSelection(event.currentTarget);
                }}
              />

              <div className="flex shrink-0 flex-col gap-1">
                <p
                  id="chord-sheet-content-hint"
                  className="text-xs text-muted-foreground"
                >
                  {CHORD_SHEET_COPY.fieldContentFormatHint}
                </p>
                {errors.content && (
                  <p
                    id="chord-sheet-content-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {errors.content.message}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Right collapsible animated metadata panel (desktop lg+) */}
          {isDesktop && (
            <div
              data-slot="editor-right-pane"
              data-state={desktopRightOpen ? "open" : "closed"}
              className={cn(
                "flex min-h-0 shrink-0 overflow-hidden transition-[width] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                desktopRightOpen
                  ? "w-[18.5rem] xl:w-80"
                  : "pointer-events-none w-0",
              )}
            >
              <aside
                id={RIGHT_PANEL_ID}
                aria-label={CHORD_SHEET_COPY.metadataPanelAriaLabel}
                aria-hidden={!desktopRightOpen}
                inert={!desktopRightOpen}
                data-slot="chord-sheet-metadata-aside"
                className={cn(
                  "studio-scroll flex min-h-0 w-[18.5rem] shrink-0 flex-col overflow-y-auto border-l border-border/80 bg-card/65 p-4 duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] xl:w-80 xl:p-5 motion-reduce:transition-none",
                  desktopRightOpen
                    ? "visible translate-x-0 opacity-100 transition-[translate,opacity]"
                    : "invisible translate-x-4 opacity-0 transition-[translate,opacity,visibility]",
                )}
              >
                <ChordSheetMetadataPanel
                  formId={formId}
                  control={control}
                  errors={errors}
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
            open={mobileDrawer === "metadata"}
            onOpenChange={(open) => setMobileDrawer(open ? "metadata" : null)}
          >
            <SheetContent
              side="right"
              className="gap-3 p-0"
              onOpenAutoFocus={handleMetadataSheetOpenAutoFocus}
            >
              <SheetHeader className="border-b border-border/80 pb-3">
                <SheetTitle>{CHORD_SHEET_COPY.metadataDrawerTitle}</SheetTitle>
                <SheetDescription className="sr-only">
                  {CHORD_SHEET_COPY.metadataDrawerDescription}
                </SheetDescription>
              </SheetHeader>

              <div className="studio-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-6">
                <ChordSheetMetadataPanel
                  formId={formId}
                  control={control}
                  errors={errors}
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

      <KeyDetectionDialog
        open={pendingKeyPrompt !== null}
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
  );
}
