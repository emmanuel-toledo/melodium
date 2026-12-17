import { describe, expect, it } from 'vitest'
import {
  CHORD_DIAGRAM_COPY,
  DEFAULT_INSTRUMENT,
  INSTRUMENT_IDS,
  INSTRUMENT_LIST,
  INSTRUMENT_REGISTRY,
} from '@/shared/constants/instruments'
import {
  formatInstrument,
  getInstrumentMetadata,
} from '@/shared/utils/instruments'

describe('INSTRUMENT_REGISTRY & instrument utilities (Spec 009 FR-2)', () => {
  it('exposes complete capability metadata for every registered instrument in canonical order', () => {
    expect(DEFAULT_INSTRUMENT).toBe('guitar')
    expect(INSTRUMENT_IDS).toEqual(['guitar', 'piano'])
    expect(INSTRUMENT_LIST.map((item) => item.id)).toEqual(['guitar', 'piano'])

    expect(INSTRUMENT_REGISTRY.guitar).toMatchObject({
      id: 'guitar',
      label: 'Guitarra',
      supportsCapo: true,
      supportsLeftHanded: true,
      diagramAspect: 'portrait',
      voicingUnitLabel: { singular: 'posición', plural: 'posiciones' },
    })

    expect(INSTRUMENT_REGISTRY.piano).toMatchObject({
      id: 'piano',
      label: 'Piano',
      supportsCapo: false,
      supportsLeftHanded: false,
      diagramAspect: 'landscape',
      voicingUnitLabel: { singular: 'inversión', plural: 'inversiones' },
    })

    expect(INSTRUMENT_REGISTRY.guitar.modalDescription('Am')).toContain('Am')
    expect(INSTRUMENT_REGISTRY.piano.modalDescription('G/B')).toContain('G/B')
    expect(CHORD_DIAGRAM_COPY.playChordAriaLabel('Am')).toBe(
      'Escuchar acorde Am',
    )
    expect(CHORD_DIAGRAM_COPY.playChordAriaLabel('Am', 'Abierta')).toBe(
      'Escuchar acorde Am (Abierta)',
    )
  })

  it('resolves metadata and formats instrument labels via shared utilities', () => {
    expect(getInstrumentMetadata('guitar')).toBe(INSTRUMENT_REGISTRY.guitar)
    expect(getInstrumentMetadata('piano')).toBe(INSTRUMENT_REGISTRY.piano)
    expect(formatInstrument('guitar')).toBe('Guitarra')
    expect(formatInstrument('piano')).toBe('Piano')
  })
})
