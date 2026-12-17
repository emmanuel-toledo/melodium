import { useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { CHORD_DIAGRAM_COPY } from '@/shared/constants/instruments'
import type { ChordDefinition } from '@/shared/interfaces/chordDiagram.interface'
import {
  getChordAudioSnapshot,
  isChordAudioSupported,
  playChordVoicing,
  stopChordAudio,
  subscribeChordAudio,
  type PlayChordOptions,
} from '@/shared/utils/chordAudio'
import { getVoicingMidiNotes } from '@/shared/utils/chordCatalog'

export const CHORD_AUDIO_UNSUPPORTED_TOAST_ID =
  'chord-audio-unsupported' as const

/**
 * Shared zero-`useEffect` hook subscribing to Web Audio chord playback state via
 * `useSyncExternalStore` (`Spec 009 FR-8`, consumed by `chord-library` & `chord-sheets`).
 */
export function useChordAudio() {
  const { playingId } = useSyncExternalStore(
    subscribeChordAudio,
    getChordAudioSnapshot,
    getChordAudioSnapshot,
  )

  const togglePlay = (
    playId: string,
    definition: ChordDefinition,
    voicingIndex: number,
    options?: PlayChordOptions,
  ) => {
    if (playingId === playId) {
      stopChordAudio()
      return
    }

    const midiNotes = getVoicingMidiNotes(
      definition,
      voicingIndex,
      options?.capo ?? 0,
    )
    if (midiNotes.length === 0) {
      stopChordAudio()
      return
    }

    void playChordVoicing(playId, definition, voicingIndex, options)
      .then((started) => {
        if (!started) {
          toast.info(CHORD_DIAGRAM_COPY.audioUnsupportedToast, {
            id: CHORD_AUDIO_UNSUPPORTED_TOAST_ID,
          })
        }
      })
      .catch(() => {
        toast.info(CHORD_DIAGRAM_COPY.audioUnsupportedToast, {
          id: CHORD_AUDIO_UNSUPPORTED_TOAST_ID,
        })
      })
  }

  return {
    playingId,
    isSupported: isChordAudioSupported(),
    togglePlay,
    stop: stopChordAudio,
  }
}
