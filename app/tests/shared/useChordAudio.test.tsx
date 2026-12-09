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
})
