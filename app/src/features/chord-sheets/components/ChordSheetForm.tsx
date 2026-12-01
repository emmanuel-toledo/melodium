import { useDeferredValue, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  Controller,
  useForm,
  useWatch,
  type FieldErrors,
} from 'react-hook-form'
import { Link } from 'react-router-dom'
import { Button } from '@/shared/components/shadcn/ui/button'
import { Input } from '@/shared/components/shadcn/ui/input'
import { Label } from '@/shared/components/shadcn/ui/label'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/shadcn/ui/select'
import { Spinner } from '@/shared/components/shadcn/ui/spinner'
import { Textarea } from '@/shared/components/shadcn/ui/textarea'
import { cn } from '@/shared/utils/cn'
import { useUnsavedChanges } from '../hooks/useUnsavedChanges'
import type {
  ChordSheetNavState,
  CreateChordSheetInput,
} from '../interfaces/chordSheet.interface'
import type { ChordSheetFormValues } from '../types/chordSheet.form.type'
import type {
  ChordSheetFormMode,
  ChordSheetKeySelectValue,
  MusicalKey,
} from '../types/chordSheet.type'
import {
  chordSheetFormSchema,
  DEFAULT_CHORD_SHEET_FORM_VALUES,
  normalizeChordSheetContent,
  toChordSheetInput,
} from '../utils/chordSheet.schema'
import {
  CAPO_FRETS,
  CHORD_SHEET_COPY,
  CHORD_SHEET_LIMITS,
  DEFAULT_INSTRUMENT,
  MAJOR_MUSICAL_KEYS,
  MINOR_MUSICAL_KEYS,
  NO_KEY_VALUE,
} from '../utils/chordSheetConstants'
import { detectMusicalKey } from '../utils/detectMusicalKey'
import {
  formatCapo,
  formatCharacterCounter,
} from '../utils/formatChordSheet'
import { KeyDetectionBanner } from './KeyDetectionBanner'
import { KeyDetectionDialog } from './KeyDetectionDialog'
import { UnsavedChangesDialog } from './UnsavedChangesDialog'

const FIELD_FOCUS_ORDER: readonly (keyof ChordSheetFormValues)[] = [
  'name',
  'instrument',
  'key',
  'tempo',
  'capo',
  'content',
]

export interface ChordSheetFormSubmitHelpers {
  bypassNextNavigation: () => void
  resetBypass: () => void
  resetForm: (values: ChordSheetFormValues) => void
}

interface ChordSheetFormProps {
  mode: ChordSheetFormMode
  defaultValues?: ChordSheetFormValues
  cancelTo: string
  cancelState?: ChordSheetNavState
  isSubmitting: boolean
  onSubmit: (
    input: CreateChordSheetInput,
    values: ChordSheetFormValues,
    helpers: ChordSheetFormSubmitHelpers,
  ) => Promise<void> | void
}

export function ChordSheetForm({
  mode,
  defaultValues = DEFAULT_CHORD_SHEET_FORM_VALUES,
  cancelTo,
  cancelState,
  isSubmitting,
  onSubmit,
}: ChordSheetFormProps) {
  const {
    control,
    register,
    handleSubmit,
    setFocus,
    setValue,
    reset,
    formState: { errors, isDirty, dirtyFields },
  } = useForm<ChordSheetFormValues>({
    resolver: zodResolver(chordSheetFormSchema),
    defaultValues,
  })

  const watchedKey = useWatch({ control, name: 'key' })
  const watchedContent = useWatch({ control, name: 'content' })
  const deferredContent = useDeferredValue(watchedContent)

  const liveDetectedKey =
    watchedKey === NO_KEY_VALUE ? detectMusicalKey(deferredContent) : null

  const [dismissedKey, setDismissedKey] = useState<MusicalKey | null>(null)
  const [pendingKeyPrompt, setPendingKeyPrompt] = useState<{
    values: ChordSheetFormValues
    detectedKey: MusicalKey
  } | null>(null)

  const showInlineSuggestion =
    liveDetectedKey !== null && dismissedKey !== liveDetectedKey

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

  const executeSubmit = (values: ChordSheetFormValues) => {
    const input = toChordSheetInput(values)
    void onSubmit(input, values, {
      bypassNextNavigation: unsaved.bypassNextNavigation,
      resetBypass: unsaved.resetBypass,
      resetForm: (nextValues) => reset(nextValues),
    })
  }

  const handleValidSubmit = (values: ChordSheetFormValues) => {
    if (isSubmitting) return

    const exactDetectedKey =
      values.key === NO_KEY_VALUE ? detectMusicalKey(values.content) : null
    const hadInitialKey = defaultValues.key !== NO_KEY_VALUE
    const shouldPromptOnEdit = Boolean(dirtyFields.content) || hadInitialKey
    const shouldPrompt =
      exactDetectedKey !== null &&
      dismissedKey !== exactDetectedKey &&
      (mode === 'create' || shouldPromptOnEdit)

    if (shouldPrompt) {
      setPendingKeyPrompt({ values, detectedKey: exactDetectedKey })
      return
    }

    executeSubmit(values)
  }

  const handleInvalidSubmit = (
    formErrors: FieldErrors<ChordSheetFormValues>,
  ) => {
    const firstField = FIELD_FOCUS_ORDER.find((field) => Boolean(formErrors[field]))
    if (firstField) {
      setFocus(firstField)
    }
  }

  const handleApplyInlineKey = (key: MusicalKey) => {
    setValue('key', key, { shouldDirty: true, shouldValidate: true })
  }

  const handleIgnoreInlineKey = (key: MusicalKey) => {
    setDismissedKey(key)
  }

  const handleAcceptDialogKey = (key: MusicalKey) => {
    if (!pendingKeyPrompt) return
    const updatedValues: ChordSheetFormValues = {
      ...pendingKeyPrompt.values,
      key,
    }
    setValue('key', key, { shouldDirty: true, shouldValidate: true })
    setPendingKeyPrompt(null)
    executeSubmit(updatedValues)
  }

  const handleDeclineDialogKey = () => {
    if (!pendingKeyPrompt) return
    const values = pendingKeyPrompt.values
    setPendingKeyPrompt(null)
    executeSubmit(values)
  }

  const handleCancelDialogKey = () => {
    setPendingKeyPrompt(null)
  }

  const isSubmitDisabled = isSubmitting || (mode === 'edit' && !isDirty)
  const submitLabel =
    mode === 'create'
      ? CHORD_SHEET_COPY.createSubmit
      : CHORD_SHEET_COPY.editSubmit

  return (
    <>
      <form
        noValidate
        onSubmit={handleSubmit(handleValidSubmit, handleInvalidSubmit)}
        className="flex flex-col gap-6"
      >
        <section
          aria-labelledby="chord-sheet-metadata-heading"
          className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 sm:p-6"
        >
          <h2
            id="chord-sheet-metadata-heading"
            className="font-heading text-lg font-semibold text-foreground"
          >
            {CHORD_SHEET_COPY.sectionMetadata}
          </h2>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="chord-sheet-name" className="pb-2">
                {CHORD_SHEET_COPY.fieldName}
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              </Label>
              <Input
                id="chord-sheet-name"
                type="text"
                autoComplete="off"
                placeholder={CHORD_SHEET_COPY.fieldNamePlaceholder}
                disabled={isSubmitting}
                aria-required="true"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={
                  errors.name ? 'chord-sheet-name-error' : undefined
                }
                className="scroll-mt-20"
                {...register('name')}
              />
              {errors.name && (
                <p
                  id="chord-sheet-name-error"
                  role="alert"
                  className="text-sm text-destructive"
                >
                  {errors.name.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="chord-sheet-instrument" className="pb-2">
                  {CHORD_SHEET_COPY.fieldInstrument}
                </Label>
                <Controller
                  control={control}
                  name="instrument"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled
                    >
                      <SelectTrigger
                        id="chord-sheet-instrument"
                        aria-describedby="chord-sheet-instrument-helper"
                        className="w-full scroll-mt-20 text-base md:text-sm"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        <SelectGroup>
                          <SelectItem value={DEFAULT_INSTRUMENT}>
                            {CHORD_SHEET_COPY.instrumentGuitar}
                          </SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  )}
                />
                <p
                  id="chord-sheet-instrument-helper"
                  className="text-xs text-muted-foreground"
                >
                  {CHORD_SHEET_COPY.instrumentHelper}
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="chord-sheet-key" className="pb-2">
                  {CHORD_SHEET_COPY.fieldKey}
                </Label>
                <Controller
                  control={control}
                  name="key"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(value) =>
                        field.onChange(value as ChordSheetKeySelectValue)
                      }
                      disabled={isSubmitting}
                    >
                      <SelectTrigger
                        id="chord-sheet-key"
                        aria-invalid={Boolean(errors.key)}
                        className="w-full scroll-mt-20 text-base md:text-sm"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        <SelectGroup>
                          <SelectItem value={NO_KEY_VALUE}>
                            {CHORD_SHEET_COPY.noKeyOption}
                          </SelectItem>
                        </SelectGroup>
                        <SelectSeparator />
                        <SelectGroup>
                          <SelectLabel>
                            {CHORD_SHEET_COPY.majorKeysGroup}
                          </SelectLabel>
                          {MAJOR_MUSICAL_KEYS.map((key) => (
                            <SelectItem key={key} value={key}>
                              {key}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                        <SelectSeparator />
                        <SelectGroup>
                          <SelectLabel>
                            {CHORD_SHEET_COPY.minorKeysGroup}
                          </SelectLabel>
                          {MINOR_MUSICAL_KEYS.map((key) => (
                            <SelectItem key={key} value={key}>
                              {key}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  )}
                />
                {showInlineSuggestion && liveDetectedKey !== null && (
                  <KeyDetectionBanner
                    detectedKey={liveDetectedKey}
                    disabled={isSubmitting}
                    onApply={handleApplyInlineKey}
                    onIgnore={handleIgnoreInlineKey}
                  />
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="chord-sheet-tempo" className="pb-2">
                  {CHORD_SHEET_COPY.fieldTempo}
                </Label>
                <div className="relative flex items-center">
                  <Input
                    id="chord-sheet-tempo"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder={CHORD_SHEET_COPY.fieldTempoPlaceholder}
                    disabled={isSubmitting}
                    aria-invalid={Boolean(errors.tempo)}
                    aria-describedby={
                      errors.tempo ? 'chord-sheet-tempo-error' : undefined
                    }
                    className="scroll-mt-20 pr-14"
                    {...register('tempo')}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-3 text-xs font-medium text-muted-foreground"
                  >
                    {CHORD_SHEET_COPY.fieldTempoUnit}
                  </span>
                </div>
                {errors.tempo && (
                  <p
                    id="chord-sheet-tempo-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {errors.tempo.message}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="chord-sheet-capo" className="pb-2">
                  {CHORD_SHEET_COPY.fieldCapo}
                </Label>
                <Controller
                  control={control}
                  name="capo"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={isSubmitting}
                    >
                      <SelectTrigger
                        id="chord-sheet-capo"
                        aria-invalid={Boolean(errors.capo)}
                        className="w-full scroll-mt-20 text-base md:text-sm"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        <SelectGroup>
                          {CAPO_FRETS.map((fret) => (
                            <SelectItem key={fret} value={String(fret)}>
                              {formatCapo(fret)}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  )}
                />
                {errors.capo && (
                  <p
                    id="chord-sheet-capo-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {errors.capo.message}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="chord-sheet-content-heading"
          className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="chord-sheet-content-heading"
              className="font-heading text-lg font-semibold text-foreground"
            >
              {CHORD_SHEET_COPY.sectionContent}
            </h2>
            {showCharCounter && (
              <p
                aria-live="polite"
                className={cn(
                  'text-xs font-medium',
                  isContentOverLimit
                    ? 'text-destructive'
                    : 'text-muted-foreground',
                )}
              >
                {formatCharacterCounter(
                  normalizedContentLength,
                  CHORD_SHEET_LIMITS.contentMax,
                )}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="chord-sheet-content" className="pb-2">
              {CHORD_SHEET_COPY.fieldContent}
              <span aria-hidden="true" className="text-destructive">
                *
              </span>
            </Label>
            <Textarea
              id="chord-sheet-content"
              rows={14}
              spellCheck={false}
              autoCapitalize="none"
              autoCorrect="off"
              placeholder={CHORD_SHEET_COPY.fieldContentPlaceholder}
              disabled={isSubmitting}
              aria-required="true"
              aria-invalid={Boolean(errors.content)}
              aria-describedby={
                errors.content ? 'chord-sheet-content-error' : undefined
              }
              className="max-h-[70vh] min-h-72 scroll-mt-20 resize-y overflow-auto font-mono text-base leading-relaxed whitespace-pre md:text-sm"
              {...register('content')}
            />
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
        </section>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          {isSubmitting ? (
            <Button
              type="button"
              variant="outline"
              disabled
              className="scroll-mt-20"
            >
              {CHORD_SHEET_COPY.cancel}
            </Button>
          ) : (
            <Button variant="outline" asChild className="scroll-mt-20">
              <Link to={cancelTo} state={cancelState}>
                {CHORD_SHEET_COPY.cancel}
              </Link>
            </Button>
          )}

          <Button
            type="submit"
            disabled={isSubmitDisabled}
            className="scroll-mt-20"
          >
            {isSubmitting && <Spinner />}
            {isSubmitting ? CHORD_SHEET_COPY.saving : submitLabel}
          </Button>
        </div>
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
  )
}
