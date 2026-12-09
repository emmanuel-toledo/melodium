import type { ChordDefinition } from '@/shared/interfaces/chordDiagram.interface'
import type { ChordPlaybackMode } from '@/shared/types/music.type'
import { getVoicingMidiNotes } from '@/shared/utils/chordCatalog'

export interface ChordAudioSnapshot {
  readonly playingId: string | null
}

export interface PlayChordOptions {
  readonly capo?: number
  readonly playbackMode?: ChordPlaybackMode
}

interface ActiveVoiceHandle {
  readonly masterGain: GainNode
  readonly oscillators: readonly OscillatorNode[]
  readonly nodes: readonly AudioNode[]
}

const GUITAR_STRUM_STAGGER_S = 0.028
const PIANO_STRUM_STAGGER_S = 0.016
const ARPEGGIO_STAGGER_S = 0.145
const GUITAR_DECAY_S = 1.6
const PIANO_DECAY_S = 1.8
const STOP_FADE_S = 0.015
const MAX_MASTER_GAIN = 0.35

type AudioContextConstructor = new () => AudioContext

let sharedAudioContext: AudioContext | null = null
let activeVoice: ActiveVoiceHandle | null = null
let activeTimer: ReturnType<typeof setTimeout> | null = null
let playbackToken = 0
let visibilityListenerAttached = false
let snapshot: ChordAudioSnapshot = { playingId: null }

const listeners = new Set<() => void>()

function emitSnapshot(nextPlayingId: string | null): void {
  if (snapshot.playingId === nextPlayingId) return
  snapshot = { playingId: nextPlayingId }
  for (const listener of listeners) {
    listener()
  }
}

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') return null
  const win = window as Window & {
    AudioContext?: AudioContextConstructor
    webkitAudioContext?: AudioContextConstructor
  }
  return win.AudioContext ?? win.webkitAudioContext ?? null
}

function handleVisibilityChange(): void {
  if (typeof document !== 'undefined' && document.hidden) {
    stopChordAudio()
  }
}

function ensureVisibilityListener(): void {
  if (visibilityListenerAttached || typeof document === 'undefined') return
  document.addEventListener('visibilitychange', handleVisibilityChange)
  visibilityListenerAttached = true
}

function disconnectVoice(voice: ActiveVoiceHandle): void {
  for (const osc of voice.oscillators) {
    try {
      osc.stop()
    } catch {
      /* Already stopped. */
    }
  }
  for (const node of voice.nodes) {
    try {
      node.disconnect()
    } catch {
      /* Already disconnected. */
    }
  }
}

/** Converts a MIDI note number (`69 = A4 = 440 Hz`) into its frequency in Hz. */
export function midiToFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}

/** Feature-detects browser Web Audio API support. */
export function isChordAudioSupported(): boolean {
  return getAudioContextConstructor() !== null
}

/** `useSyncExternalStore` subscription entry point (zero `useEffect`). */
export function subscribeChordAudio(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** `useSyncExternalStore` snapshot getter. */
export function getChordAudioSnapshot(): ChordAudioSnapshot {
  return snapshot
}

/**
 * Immediately stops any active or pending chord playback with a smooth `15ms`
 * anti-click fade-out and clears the active `playingId` (`Spec 009 FR-8`).
 */
export function stopChordAudio(): void {
  playbackToken += 1

  if (activeTimer !== null) {
    clearTimeout(activeTimer)
    activeTimer = null
  }

  const voice = activeVoice
  activeVoice = null

  if (voice && sharedAudioContext) {
    const now = sharedAudioContext.currentTime
    try {
      voice.masterGain.gain.cancelScheduledValues(now)
      voice.masterGain.gain.setValueAtTime(
        Math.max(0.0001, voice.masterGain.gain.value),
        now,
      )
      voice.masterGain.gain.linearRampToValueAtTime(0.0001, now + STOP_FADE_S)
      for (const osc of voice.oscillators) {
        try {
          osc.stop(now + STOP_FADE_S + 0.005)
        } catch {
          /* Already stopped. */
        }
      }
    } catch {
      disconnectVoice(voice)
    }
  } else if (voice) {
    disconnectVoice(voice)
  }

  emitSnapshot(null)
}

function scheduleGuitarVoices(
  ctx: AudioContext,
  masterGain: GainNode,
  midiNotes: readonly number[],
  playbackMode: ChordPlaybackMode,
): {
  oscillators: OscillatorNode[]
  nodes: AudioNode[]
  totalDurationS: number
} {
  const staggerS =
    playbackMode === 'arpeggio' ? ARPEGGIO_STAGGER_S : GUITAR_STRUM_STAGGER_S
  const perNoteGain = Math.min(
    MAX_MASTER_GAIN,
    MAX_MASTER_GAIN / Math.sqrt(Math.max(1, midiNotes.length)),
  )
  const startBase = ctx.currentTime + 0.01
  const oscillators: OscillatorNode[] = []
  const nodes: AudioNode[] = [masterGain]

  midiNotes.forEach((midi, index) => {
    const freq = midiToFrequency(midi)
    const noteStart = startBase + index * staggerS
    const noteEnd = noteStart + GUITAR_DECAY_S

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.Q.setValueAtTime(1.2, noteStart)
    filter.frequency.setValueAtTime(2800, noteStart)
    filter.frequency.exponentialRampToValueAtTime(750, noteStart + 0.35)

    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, noteStart)
    env.gain.linearRampToValueAtTime(perNoteGain, noteStart + 0.008)
    env.gain.exponentialRampToValueAtTime(0.0001, noteEnd)

    const fundamental = ctx.createOscillator()
    fundamental.type = 'triangle'
    fundamental.frequency.setValueAtTime(freq, noteStart)

    const bodyHarmonic = ctx.createOscillator()
    bodyHarmonic.type = 'sawtooth'
    bodyHarmonic.frequency.setValueAtTime(freq, noteStart)

    const bodyGain = ctx.createGain()
    bodyGain.gain.setValueAtTime(0.28, noteStart)

    fundamental.connect(filter)
    bodyHarmonic.connect(bodyGain)
    bodyGain.connect(filter)
    filter.connect(env)
    env.connect(masterGain)

    fundamental.start(noteStart)
    bodyHarmonic.start(noteStart)
    fundamental.stop(noteEnd + 0.02)
    bodyHarmonic.stop(noteEnd + 0.02)

    oscillators.push(fundamental, bodyHarmonic)
    nodes.push(fundamental, bodyHarmonic, bodyGain, filter, env)
  })

  const totalDurationS =
    (midiNotes.length - 1) * staggerS + GUITAR_DECAY_S + 0.05
  return { oscillators, nodes, totalDurationS }
}

function schedulePianoVoices(
  ctx: AudioContext,
  masterGain: GainNode,
  midiNotes: readonly number[],
  hasSlashBass: boolean,
  playbackMode: ChordPlaybackMode,
): {
  oscillators: OscillatorNode[]
  nodes: AudioNode[]
  totalDurationS: number
} {
  const staggerS =
    playbackMode === 'arpeggio' ? ARPEGGIO_STAGGER_S : PIANO_STRUM_STAGGER_S
  const perNoteGain = Math.min(
    MAX_MASTER_GAIN,
    MAX_MASTER_GAIN / Math.sqrt(Math.max(1, midiNotes.length)),
  )
  const startBase = ctx.currentTime + 0.01
  const oscillators: OscillatorNode[] = []
  const nodes: AudioNode[] = [masterGain]

  midiNotes.forEach((midi, index) => {
    const freq = midiToFrequency(midi)
    const isLeftHandBass = hasSlashBass && index === 0
    const noteStart = startBase + index * staggerS
    const noteEnd = noteStart + PIANO_DECAY_S
    const voicePeak = isLeftHandBass
      ? Math.min(MAX_MASTER_GAIN, perNoteGain * 1.15)
      : perNoteGain

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(isLeftHandBass ? 2200 : 3200, noteStart)
    filter.frequency.exponentialRampToValueAtTime(
      isLeftHandBass ? 850 : 1100,
      noteStart + 0.45,
    )

    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, noteStart)
    env.gain.linearRampToValueAtTime(voicePeak, noteStart + 0.008)
    env.gain.exponentialRampToValueAtTime(0.0001, noteEnd)

    const fundamental = ctx.createOscillator()
    fundamental.type = 'triangle'
    fundamental.frequency.setValueAtTime(freq, noteStart)

    const secondHarmonic = ctx.createOscillator()
    secondHarmonic.type = 'sine'
    secondHarmonic.frequency.setValueAtTime(freq * 2, noteStart)
    const secondGain = ctx.createGain()
    secondGain.gain.setValueAtTime(0.24, noteStart)
    secondGain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.75)

    const thirdHarmonic = ctx.createOscillator()
    thirdHarmonic.type = 'sine'
    thirdHarmonic.frequency.setValueAtTime(freq * 3, noteStart)
    const thirdGain = ctx.createGain()
    thirdGain.gain.setValueAtTime(0.09, noteStart)
    thirdGain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.35)

    fundamental.connect(filter)
    secondHarmonic.connect(secondGain)
    secondGain.connect(filter)
    thirdHarmonic.connect(thirdGain)
    thirdGain.connect(filter)
    filter.connect(env)
    env.connect(masterGain)

    fundamental.start(noteStart)
    secondHarmonic.start(noteStart)
    thirdHarmonic.start(noteStart)
    fundamental.stop(noteEnd + 0.02)
    secondHarmonic.stop(noteEnd + 0.02)
    thirdHarmonic.stop(noteEnd + 0.02)

    oscillators.push(fundamental, secondHarmonic, thirdHarmonic)
    nodes.push(
      fundamental,
      secondHarmonic,
      thirdHarmonic,
      secondGain,
      thirdGain,
      filter,
      env,
    )
  })

  const totalDurationS =
    (midiNotes.length - 1) * staggerS + PIANO_DECAY_S + 0.05
  return { oscillators, nodes, totalDurationS }
}

/**
 * Synthesizes and plays a chord voicing via native Web Audio API (`Spec 009 FR-8`):
 * - Awaits `ctx.resume()` when `suspended` or `interrupted` before scheduling notes.
 * - Guards against stale async resumes with a monotonic playback token.
 * - Returns `true` when playback started or was superseded cleanly, and `false`
 *   when Web Audio is unavailable or rejected so callers can show a polite toast.
 */
export async function playChordVoicing(
  playId: string,
  definition: ChordDefinition,
  voicingIndex: number,
  options: PlayChordOptions = {},
): Promise<boolean> {
  const { capo = 0, playbackMode = 'strum' } = options
  const midiNotes = getVoicingMidiNotes(definition, voicingIndex, capo)
  if (midiNotes.length === 0) {
    stopChordAudio()
    return false
  }

  const AudioCtx = getAudioContextConstructor()
  if (!AudioCtx) {
    stopChordAudio()
    return false
  }

  stopChordAudio()
  const currentToken = playbackToken
  ensureVisibilityListener()

  try {
    if (!sharedAudioContext) {
      sharedAudioContext = new AudioCtx()
    }

    if (sharedAudioContext.state !== 'running') {
      await sharedAudioContext.resume()
    }
  } catch {
    if (playbackToken === currentToken) {
      emitSnapshot(null)
    }
    return false
  }

  if (playbackToken !== currentToken || !sharedAudioContext) {
    return true
  }

  const ctx = sharedAudioContext
  const masterGain = ctx.createGain()
  masterGain.gain.setValueAtTime(1, ctx.currentTime)
  masterGain.connect(ctx.destination)

  const safeVoicingIdx =
    ((voicingIndex % definition.voicings.length) +
      definition.voicings.length) %
    definition.voicings.length

  const scheduled =
    definition.instrument === 'piano'
      ? schedulePianoVoices(
          ctx,
          masterGain,
          midiNotes,
          definition.voicings[safeVoicingIdx]?.bassKey !== undefined,
          playbackMode,
        )
      : scheduleGuitarVoices(ctx, masterGain, midiNotes, playbackMode)

  activeVoice = {
    masterGain,
    oscillators: scheduled.oscillators,
    nodes: scheduled.nodes,
  }
  emitSnapshot(playId)

  activeTimer = setTimeout(() => {
    if (playbackToken !== currentToken) return
    if (activeVoice) {
      disconnectVoice(activeVoice)
      activeVoice = null
    }
    activeTimer = null
    emitSnapshot(null)
  }, Math.ceil(scheduled.totalDurationS * 1000))

  return true
}

/** Resets module-level Web Audio state between unit tests. */
export function resetChordAudioForTests(): void {
  stopChordAudio()
  if (sharedAudioContext) {
    try {
      void sharedAudioContext.close()
    } catch {
      /* Ignore close errors in test stubs. */
    }
    sharedAudioContext = null
  }
  if (visibilityListenerAttached && typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange)
    visibilityListenerAttached = false
  }
}
