import { Controller, type Control, type FieldErrors } from 'react-hook-form'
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
import type { ChordSheetFormValues } from '../../types/chordSheet.form.type'
import type {
  ChordSheetKeySelectValue,
  MusicalKey,
} from '../../types/chordSheet.type'
import {
  CAPO_FRETS,
  CHORD_SHEET_COPY,
  DEFAULT_INSTRUMENT,
  MAJOR_MUSICAL_KEYS,
  MINOR_MUSICAL_KEYS,
  NO_KEY_VALUE,
} from '../../utils/chordSheetConstants'
import { formatCapo } from '../../utils/formatChordSheet'
import { KeyDetectionBanner } from './KeyDetectionBanner'

export interface ChordSheetMetadataPanelProps {
  formId: string
  control: Control<ChordSheetFormValues>
  errors: FieldErrors<ChordSheetFormValues>
  isSubmitting: boolean
  showInlineKeySuggestion: boolean
  liveDetectedKey: MusicalKey | null
  onApplyInlineKey: (key: MusicalKey) => void
  onIgnoreInlineKey: (key: MusicalKey) => void
  variant: 'desktop' | 'drawer'
}

/**
 * Single-mounted composition metadata inspector (Nombre, Instrumento, Tonalidad,
 * Tempo, Capotraste) rendered either in the collapsible desktop right `<aside>`
 * or inside the mobile `< lg` right `Sheet` drawer (Spec 003 v1.4.0 FR-18, D35).
 * Uses RHF `<Controller>` for every field so values stay intact across collapse/expand.
 */
export function ChordSheetMetadataPanel({
  formId,
  control,
  errors,
  isSubmitting,
  showInlineKeySuggestion,
  liveDetectedKey,
  onApplyInlineKey,
  onIgnoreInlineKey,
  variant,
}: ChordSheetMetadataPanelProps) {
  return (
    <div
      data-slot="chord-sheet-metadata-panel"
      className="flex flex-col gap-5"
    >
      {variant === 'desktop' && (
        <div className="flex flex-col gap-1 border-b border-border/70 pb-3.5">
          <h2
            id="chord-sheet-metadata-heading"
            className="font-heading text-sm font-semibold tracking-tight text-foreground"
          >
            {CHORD_SHEET_COPY.sectionMetadata}
          </h2>
          <p className="text-xs text-muted-foreground">
            {CHORD_SHEET_COPY.metadataPanelSubtitle}
          </p>
        </div>
      )}

      <div className="flex flex-col gap-4">
        {/* Nombre (required) */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="chord-sheet-name" className="pb-1">
            {CHORD_SHEET_COPY.fieldName}
            <span aria-hidden="true" className="text-destructive">
              *
            </span>
          </Label>
          <Controller
            control={control}
            name="name"
            render={({ field }) => (
              <Input
                id="chord-sheet-name"
                form={formId}
                type="text"
                autoComplete="off"
                placeholder={CHORD_SHEET_COPY.fieldNamePlaceholder}
                disabled={isSubmitting}
                aria-required="true"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={
                  errors.name ? 'chord-sheet-name-error' : undefined
                }
                className="scroll-mt-20 text-base md:text-sm"
                name={field.name}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            )}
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

        {/* Instrumento (fixed Guitarra in v1) */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="chord-sheet-instrument" className="pb-1">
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

        {/* Tonalidad (optional + inline FR-9 detection banner when open) */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="chord-sheet-key" className="pb-1">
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
                    <SelectLabel>{CHORD_SHEET_COPY.majorKeysGroup}</SelectLabel>
                    {MAJOR_MUSICAL_KEYS.map((key) => (
                      <SelectItem key={key} value={key}>
                        {key}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                  <SelectSeparator />
                  <SelectGroup>
                    <SelectLabel>{CHORD_SHEET_COPY.minorKeysGroup}</SelectLabel>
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
          {showInlineKeySuggestion && liveDetectedKey !== null && (
            <KeyDetectionBanner
              detectedKey={liveDetectedKey}
              disabled={isSubmitting}
              onApply={onApplyInlineKey}
              onIgnore={onIgnoreInlineKey}
            />
          )}
        </div>

        {/* Tempo (BPM) */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="chord-sheet-tempo" className="pb-1">
            {CHORD_SHEET_COPY.fieldTempo}
          </Label>
          <div className="relative flex items-center">
            <Controller
              control={control}
              name="tempo"
              render={({ field }) => (
                <Input
                  id="chord-sheet-tempo"
                  form={formId}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder={CHORD_SHEET_COPY.fieldTempoPlaceholder}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(errors.tempo)}
                  aria-describedby={
                    errors.tempo ? 'chord-sheet-tempo-error' : undefined
                  }
                  className="scroll-mt-20 pr-14 text-base md:text-sm"
                  name={field.name}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                />
              )}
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

        {/* Capotraste (0–12) */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="chord-sheet-capo" className="pb-1">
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
  )
}
