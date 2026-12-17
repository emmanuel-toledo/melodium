import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getChordAudioSnapshot,
  isChordAudioSupported,
  midiToFrequency,
  playChordVoicing,
  resetChordAudioForTests,
  stopChordAudio,
  subscribeChordAudio,
} from '@/shared/utils/chordAudio'
import { resolveChordDiagram } from '@/shared/utils/chordCatalog'

interface MockAudioParam {
  value: number
  setValueAtTime: ReturnType<typeof vi.fn>
  linearRampToValueAtTime: ReturnType<typeof vi.fn>
  exponentialRampToValueAtTime: ReturnType<typeof vi.fn>
  cancelScheduledValues: ReturnType<typeof vi.fn>
}

interface MockOscillatorNode {
  type: OscillatorType
  frequency: MockAudioParam
  connect: ReturnType<typeof vi.fn>
  disconnect: ReturnType<typeof vi.fn>
  start: ReturnType<typeof vi.fn>
  stop: ReturnType<typeof vi.fn>
}

interface MockGainNode {
  gain: MockAudioParam
  connect: ReturnType<typeof vi.fn>
  disconnect: ReturnType<typeof vi.fn>
}

interface MockBiquadFilterNode {
  type: BiquadFilterType
  Q: MockAudioParam
  frequency: MockAudioParam
  connect: ReturnType<typeof vi.fn>
  disconnect: ReturnType<typeof vi.fn>
}

interface MockAudioContextInstance {
  state: AudioContextState | 'interrupted'
  currentTime: number
  destination: Record<string, never>
  resume: ReturnType<typeof vi.fn>
  close: ReturnType<typeof vi.fn>
  createGain: ReturnType<typeof vi.fn>
  createOscillator: ReturnType<typeof vi.fn>
  createBiquadFilter: ReturnType<typeof vi.fn>
  oscillators: MockOscillatorNode[]
  gains: MockGainNode[]
  filters: MockBiquadFilterNode[]
}

function createMockAudioParam(initial = 0): MockAudioParam {
  return {
    value: initial,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  }
}

function installMockAudioContext(options?: {
  initialState?: AudioContextState | 'interrupted'
  resumeImpl?: (ctx: MockAudioContextInstance) => Promise<void>
}) {
  const instances: MockAudioContextInstance[] = []

  class FakeAudioContext {
    state: AudioContextState | 'interrupted' =
      options?.initialState ?? 'running'
    currentTime = 1.0
    destination = {}
    oscillators: MockOscillatorNode[] = []
    gains: MockGainNode[] = []
    filters: MockBiquadFilterNode[] = []

    resume = vi.fn(async () => {
      if (options?.resumeImpl) {
        await options.resumeImpl(this as unknown as MockAudioContextInstance)
      } else {
        this.state = 'running'
      }
    })

    close = vi.fn(async () => {
      this.state = 'closed'
    })

    createGain = vi.fn(() => {
      const node: MockGainNode = {
        gain: createMockAudioParam(1),
        connect: vi.fn(),
        disconnect: vi.fn(),
      }
      this.gains.push(node)
      return node
    })

    createOscillator = vi.fn(() => {
      const node: MockOscillatorNode = {
        type: 'sine',
        frequency: createMockAudioParam(440),
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      }
      this.oscillators.push(node)
      return node
    })

    createBiquadFilter = vi.fn(() => {
      const node: MockBiquadFilterNode = {
        type: 'lowpass',
        Q: createMockAudioParam(1),
        frequency: createMockAudioParam(2000),
        connect: vi.fn(),
        disconnect: vi.fn(),
      }
      this.filters.push(node)
      return node
    })

    constructor() {
      instances.push(this as unknown as MockAudioContextInstance)
    }
  }

  Object.defineProperty(window, 'AudioContext', {
    configurable: true,
    writable: true,
    value: FakeAudioContext,
  })
  Object.defineProperty(window, 'webkitAudioContext', {
    configurable: true,
    writable: true,
    value: undefined,
  })

  return { instances }
}

describe('chordAudio Web Audio synthesizer', () => {
  const originalAudioContext = (window as unknown as Record<string, unknown>)
    .AudioContext
  const originalWebkitAudioContext = (
    window as unknown as Record<string, unknown>
  ).webkitAudioContext

  beforeEach(() => {
    vi.useFakeTimers()
    resetChordAudioForTests()
  })

  afterEach(() => {
    resetChordAudioForTests()
    vi.useRealTimers()
    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      writable: true,
      value: originalAudioContext,
    })
    Object.defineProperty(window, 'webkitAudioContext', {
      configurable: true,
      writable: true,
      value: originalWebkitAudioContext,
    })
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: false,
    })
  })

  it('converts MIDI pitches to exact equal-temperament Hz frequencies', () => {
    expect(midiToFrequency(69)).toBeCloseTo(440, 5)
    expect(midiToFrequency(60)).toBeCloseTo(261.6256, 3)
    expect(midiToFrequency(40)).toBeCloseTo(82.4069, 3)
    expect(midiToFrequency(57)).toBeCloseTo(220, 5)
  })

  it('synthesizes guitar strum & arpeggio with capo shift, safe RMS gain <= 0.35, and clears playingId after decay', async () => {
    const { instances } = installMockAudioContext()
    expect(isChordAudioSupported()).toBe(true)

    const listener = vi.fn()
    const unsubscribe = subscribeChordAudio(listener)

    const am = resolveChordDiagram('Am', 'guitar').definition!
    const started = await playChordVoicing('grid:guitar:Am:0', am, 0, {
      capo: 2,
      playbackMode: 'strum',
    })

    expect(started).toBe(true)
    expect(getChordAudioSnapshot().playingId).toBe('grid:guitar:Am:0')
    expect(listener).toHaveBeenCalled()

    const ctx = instances[0]
    // Open Am has 5 sounding strings → 2 oscillators (triangle + sawtooth) per string = 10 oscillators
    expect(ctx.oscillators).toHaveLength(10)
    // First string (A2 = 45 + capo 2 = 47 = B2 ≈ 123.47 Hz)
    expect(ctx.oscillators[0].frequency.setValueAtTime).toHaveBeenCalledWith(
      expect.closeTo(midiToFrequency(47), 2),
      expect.any(Number),
    )

    // Verify strum stagger (28ms between consecutive strings)
    const note0Start = ctx.oscillators[0].start.mock.calls[0][0] as number
    const note1Start = ctx.oscillators[2].start.mock.calls[0][0] as number
    expect(note1Start - note0Start).toBeCloseTo(0.028, 4)

    // Verify peak envelope gain never exceeds 0.35 ceiling
    for (const gainNode of ctx.gains) {
      for (const call of gainNode.gain.linearRampToValueAtTime.mock.calls) {
        expect(call[0] as number).toBeLessThanOrEqual(0.35)
      }
    }

    // Arpeggio uses 145ms stagger and stops prior voice with 15ms anti-click ramp
    const arpeggioStarted = await playChordVoicing('modal:guitar:Am:0:arpeggio', am, 0, {
      playbackMode: 'arpeggio',
    })
    expect(arpeggioStarted).toBe(true)
    expect(getChordAudioSnapshot().playingId).toBe('modal:guitar:Am:0:arpeggio')
    expect(ctx.gains[0].gain.linearRampToValueAtTime).toHaveBeenCalledWith(
      0.0001,
      expect.closeTo(ctx.currentTime + 0.015, 4),
    )

    const arpNote0 = ctx.oscillators[10].start.mock.calls[0][0] as number
    const arpNote1 = ctx.oscillators[12].start.mock.calls[0][0] as number
    expect(arpNote1 - arpNote0).toBeCloseTo(0.145, 4)

    // Natural decay clears active snapshot
    vi.runAllTimers()
    expect(getChordAudioSnapshot().playingId).toBeNull()
    unsubscribe()
  })

  it('synthesizes piano standard & two-hand slash voicings with 3 harmonics per note and safe gain ceiling', async () => {
    const { instances } = installMockAudioContext()
    const gb = resolveChordDiagram('G/B', 'piano').definition!

    const started = await playChordVoicing('modal:piano:G/B:0:strum', gb, 0, {
      playbackMode: 'strum',
    })
    expect(started).toBe(true)

    const ctx = instances[0]
    // G/B has 4 sounding keys [59, 62, 67, 71] × 3 oscillators = 12 oscillators
    expect(ctx.oscillators).toHaveLength(12)
    expect(ctx.oscillators[0].frequency.setValueAtTime).toHaveBeenCalledWith(
      expect.closeTo(midiToFrequency(59), 2),
      expect.any(Number),
    )

    // Strum stagger is 16ms on piano
    const n0 = ctx.oscillators[0].start.mock.calls[0][0] as number
    const n1 = ctx.oscillators[3].start.mock.calls[0][0] as number
    expect(n1 - n0).toBeCloseTo(0.016, 4)

    // Left-hand slash bass peak receives real +15% warmth emphasis over right-hand notes while staying <= 0.35
    // gains[0] = masterGain; each note allocates [env, secondGain, thirdGain] -> env indices are 1, 4, 7, 10
    const bassPeak = ctx.gains[1].gain.linearRampToValueAtTime.mock.calls[0][0] as number
    const rightHandPeak = ctx.gains[4].gain.linearRampToValueAtTime.mock.calls[0][0] as number
    expect(bassPeak).toBeGreaterThan(rightHandPeak)
    expect(bassPeak / rightHandPeak).toBeCloseTo(1.15, 2)
    expect(bassPeak).toBeLessThanOrEqual(0.35)

    for (const gainNode of ctx.gains) {
      for (const call of gainNode.gain.linearRampToValueAtTime.mock.calls) {
        expect(call[0] as number).toBeLessThanOrEqual(0.35)
      }
    }

    // Piano arpeggio uses ARPEGGIO_STAGGER_S (145ms)
    await playChordVoicing('modal:piano:G/B:0:arpeggio', gb, 0, {
      playbackMode: 'arpeggio',
    })
    const arp0 = ctx.oscillators[12].start.mock.calls[0][0] as number
    const arp1 = ctx.oscillators[15].start.mock.calls[0][0] as number
    expect(arp1 - arp0).toBeCloseTo(0.145, 4)
  })

  it('awaits ctx.resume() on suspended/interrupted AudioContext and cancels stale async resumes via monotonic token (EC-6)', async () => {
    let resolveFirstResume!: () => void
    const { instances } = installMockAudioContext({
      initialState: 'interrupted',
      resumeImpl: (ctx) =>
        new Promise<void>((resolve) => {
          resolveFirstResume = () => {
            ctx.state = 'running'
            resolve()
          }
        }),
    })

    const c = resolveChordDiagram('C', 'piano').definition!
    const firstPromise = playChordVoicing('first', c, 0)

    // Before first resume finishes, caller stops audio (e.g., modal closed or another click)
    stopChordAudio()
    resolveFirstResume()

    const firstResult = await firstPromise
    expect(firstResult).toBe(true)
    // Stale playback MUST NOT schedule oscillators or update playingId
    expect(instances[0].oscillators).toHaveLength(0)
    expect(getChordAudioSnapshot().playingId).toBeNull()
  })

  it('stops active playback automatically when the document becomes hidden (visibilitychange, EC-7)', async () => {
    installMockAudioContext()
    const g = resolveChordDiagram('G', 'guitar').definition!
    await playChordVoicing('grid:guitar:G:0', g, 0)
    expect(getChordAudioSnapshot().playingId).toBe('grid:guitar:G:0')

    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: true,
    })
    document.dispatchEvent(new Event('visibilitychange'))

    expect(getChordAudioSnapshot().playingId).toBeNull()
  })

  it('degrades gracefully without throwing when AudioContext is missing, resume rejects, or voicings are empty (EC-8)', async () => {
    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      writable: true,
      value: undefined,
    })
    Object.defineProperty(window, 'webkitAudioContext', {
      configurable: true,
      writable: true,
      value: undefined,
    })
    expect(isChordAudioSupported()).toBe(false)

    const c = resolveChordDiagram('C', 'piano').definition!
    expect(await playChordVoicing('missing-ctx', c, 0)).toBe(false)
    expect(getChordAudioSnapshot().playingId).toBeNull()

    // Empty voicing list returns false cleanly
    installMockAudioContext()
    expect(await playChordVoicing('empty', { ...c, voicings: [] }, 0)).toBe(
      false,
    )

    // Rejected resume() clears state and returns false
    resetChordAudioForTests()
    installMockAudioContext({
      initialState: 'suspended',
      resumeImpl: () => Promise.reject(new Error('Autoplay blocked')),
    })
    expect(await playChordVoicing('rejected', c, 0)).toBe(false)
    expect(getChordAudioSnapshot().playingId).toBeNull()
  })

  it('disconnects nodes after fade-out, recreates closed AudioContext, and returns true when a superseded resume rejects', async () => {
    const { instances } = installMockAudioContext()
    const g = resolveChordDiagram('G', 'guitar').definition!
    await playChordVoicing('disconnect-test', g, 0)
    const firstCtx = instances[0]

    stopChordAudio()
    vi.advanceTimersByTime(30)
    expect(firstCtx.gains[0].disconnect).toHaveBeenCalled()
    expect(firstCtx.oscillators[0].disconnect).toHaveBeenCalled()

    // Simulate OS closing AudioContext -> next playback creates a fresh instance
    firstCtx.state = 'closed'
    const resumed = await playChordVoicing('recreate-test', g, 0)
    expect(resumed).toBe(true)
    expect(instances).toHaveLength(2)

    // Superseded rejected resume() returns true (cancelled) instead of false
    resetChordAudioForTests()
    let rejectFirst!: (err: Error) => void
    installMockAudioContext({
      initialState: 'suspended',
      resumeImpl: () =>
        new Promise<void>((_resolve, reject) => {
          rejectFirst = reject
        }),
    })
    const pending = playChordVoicing('stale-reject', g, 0)
    stopChordAudio()
    rejectFirst(new Error('Interrupted'))
    expect(await pending).toBe(true)
  })

  it('disconnects partially created nodes on mid-schedule throw and guards double-tap & visibilitychange during pending resume (EC-5 / EC-6)', async () => {
    // 1. Mid-schedule throw cleans up already-created masterGain, filter, gain, and oscillator nodes
    const { instances } = installMockAudioContext()
    const g = resolveChordDiagram('G', 'guitar').definition!
    const OriginalAudioContext = window.AudioContext
    let oscCallCount = 0
    class ThrowingAudioContext extends OriginalAudioContext {
      constructor() {
        super()
        const origCreateOsc = this.createOscillator.bind(this)
        this.createOscillator = vi.fn(() => {
          oscCallCount += 1
          if (oscCallCount === 3) {
            throw new Error('Synthetic WebAudio scheduling failure')
          }
          return origCreateOsc()
        }) as unknown as typeof this.createOscillator
      }
    }
    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      writable: true,
      value: ThrowingAudioContext,
    })

    const failed = await playChordVoicing('throw-mid-schedule', g, 0)
    expect(failed).toBe(false)
    expect(getChordAudioSnapshot().playingId).toBeNull()
    const throwingCtx = instances[0]
    expect(throwingCtx.gains[0].disconnect).toHaveBeenCalled()
    expect(throwingCtx.oscillators[0].disconnect).toHaveBeenCalled()

    // 2. EC-5: Double-tap mid-resume cancels the first invocation and lets only the second schedule
    resetChordAudioForTests()
    const resolvers: Array<() => void> = []
    const { instances: doubleTapInstances } = installMockAudioContext({
      initialState: 'suspended',
      resumeImpl: (ctx) =>
        new Promise<void>((resolve) => {
          resolvers.push(() => {
            ctx.state = 'running'
            resolve()
          })
        }),
    })
    const firstTap = playChordVoicing('tap-1', g, 0)
    const secondTap = playChordVoicing('tap-2', g, 0)
    resolvers[0]()
    resolvers[1]()
    expect(await firstTap).toBe(true)
    expect(await secondTap).toBe(true)
    expect(getChordAudioSnapshot().playingId).toBe('tap-2')
    // Only one chord (6 strings * 2 oscs = 12) should have been scheduled
    expect(doubleTapInstances[0].oscillators).toHaveLength(12)

    // 3. EC-6: Tab hidden mid-resume cancels scheduled playback cleanly
    resetChordAudioForTests()
    let resolveHiddenResume!: () => void
    const { instances: hiddenInstances } = installMockAudioContext({
      initialState: 'suspended',
      resumeImpl: (ctx) =>
        new Promise<void>((resolve) => {
          resolveHiddenResume = () => {
            ctx.state = 'running'
            resolve()
          }
        }),
    })
    const hiddenPlay = playChordVoicing('hidden-during-resume', g, 0)
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: true,
    })
    document.dispatchEvent(new Event('visibilitychange'))
    resolveHiddenResume()
    expect(await hiddenPlay).toBe(true)
    expect(hiddenInstances[0].oscillators).toHaveLength(0)
    expect(getChordAudioSnapshot().playingId).toBeNull()
  })
})
