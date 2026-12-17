import { act, renderHook, waitFor } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  CHORD_AUDIO_UNSUPPORTED_TOAST_ID,
  useChordAudio,
} from '@/shared/hooks/useChordAudio'
import * as chordAudio from '@/shared/utils/chordAudio'
import { resolveChordDiagram } from '@/shared/utils/chordCatalog'

vi.mock('sonner', () => ({
  toast: {
    info: vi.fn(),
  },
}))

describe('useChordAudio hook (Spec 009 FR-8)', () => {
  beforeEach(() => {
    chordAudio.resetChordAudioForTests()
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    chordAudio.resetChordAudioForTests()
  })

  it('subscribes via useSyncExternalStore, toggles playback off when re-clicking active playId, and shows deduplicated info toast on unsupported audio', async () => {
    const def = resolveChordDiagram('C', 'piano').definition!
    const playSpy = vi
      .spyOn(chordAudio, 'playChordVoicing')
      .mockResolvedValueOnce(false)

    const { result } = renderHook(() => useChordAudio())
    expect(result.current.playingId).toBeNull()

    act(() => {
      result.current.togglePlay('card:C', def, 0)
    })

    expect(playSpy).toHaveBeenCalledWith('card:C', def, 0, undefined)
    await waitFor(() => {
      expect(toast.info).toHaveBeenCalledWith(
        'El audio no está disponible en este navegador.',
        { id: CHORD_AUDIO_UNSUPPORTED_TOAST_ID },
      )
    })

    // Clicking active playId invokes stopChordAudio instead of restarting
    const stopSpy = vi.spyOn(chordAudio, 'stopChordAudio')
    vi.spyOn(chordAudio, 'getChordAudioSnapshot').mockReturnValue({
      playingId: 'card:C',
    })
    const { result: activeHook } = renderHook(() => useChordAudio())
    expect(activeHook.current.playingId).toBe('card:C')

    act(() => {
      activeHook.current.togglePlay('card:C', def, 0)
    })
    expect(stopSpy).toHaveBeenCalledTimes(1)
  })

  it('exits silently as a no-op without showing unsupported toast for empty or all-muted voicings (EC-3)', () => {
    const pianoDef = resolveChordDiagram('C', 'piano').definition!
    const guitarDef = resolveChordDiagram('Am', 'guitar').definition!
    const allMutedGuitar = {
      ...guitarDef,
      voicings: [
        {
          ...guitarDef.voicings[0],
          frets: [-1, -1, -1, -1, -1, -1] as const,
        },
      ],
    }

    const playSpy = vi.spyOn(chordAudio, 'playChordVoicing')
    const stopSpy = vi.spyOn(chordAudio, 'stopChordAudio')

    const { result } = renderHook(() => useChordAudio())

    act(() => {
      result.current.togglePlay('empty-voicing', { ...pianoDef, voicings: [] }, 0)
      result.current.togglePlay('muted-guitar', allMutedGuitar, 0)
    })

    expect(playSpy).not.toHaveBeenCalled()
    expect(stopSpy).toHaveBeenCalledTimes(2)
    expect(toast.info).not.toHaveBeenCalled()
  })

  it('swallows unexpected playChordVoicing rejections without unhandled promise rejection', async () => {
    const pianoDef = resolveChordDiagram('C', 'piano').definition!
    vi.spyOn(chordAudio, 'playChordVoicing').mockRejectedValueOnce(
      new Error('Unexpected Web Audio failure'),
    )

    const { result } = renderHook(() => useChordAudio())
    act(() => {
      result.current.togglePlay('reject-test', pianoDef, 0)
    })

    await waitFor(() => {
      expect(toast.info).toHaveBeenCalledWith(
        'El audio no está disponible en este navegador.',
        { id: CHORD_AUDIO_UNSUPPORTED_TOAST_ID },
      )
    })
  })
})
