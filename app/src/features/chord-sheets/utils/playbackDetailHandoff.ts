import type { InstrumentId } from '../types/chordSheet.type'

export interface PlaybackDetailReturnState {
  readonly sheetId: string
  readonly transposeSemitones: number
  readonly viewInstrument: InstrumentId
}

let pendingReturnState: PlaybackDetailReturnState | null = null

/**
 * Stores an ephemeral in-memory handoff when exiting `/chord-sheets/:id/play`
 * back to Detail so temporary transposition and viewing instrument survive the
 * round-trip without leaking into `window.history.state` (preserving `F5` reset
 * per Spec 006 AC-5 / Spec 010 FR-1).
 */
export function setPlaybackDetailReturnState(
  state: PlaybackDetailReturnState,
): void {
  pendingReturnState = {
    sheetId: state.sheetId,
    transposeSemitones: state.transposeSemitones,
    viewInstrument: state.viewInstrument,
  }
}

/**
 * Pure read safe across React 19 `<StrictMode>` double-invoked `useState`
 * initializers and separate state hooks (`viewInstrument`, `transposeSemitones`).
 */
export function peekPlaybackDetailReturnState(
  sheetId: string,
): PlaybackDetailReturnState | null {
  if (!pendingReturnState || pendingReturnState.sheetId !== sheetId) {
    return null
  }
  return pendingReturnState
}

/**
 * Clears the one-shot handoff once Detail has mounted (or on logout/teardown).
 */
export function clearPlaybackDetailReturnState(): void {
  pendingReturnState = null
}
