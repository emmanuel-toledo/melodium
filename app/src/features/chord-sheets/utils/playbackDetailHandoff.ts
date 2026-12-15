import type { InstrumentId } from '../types/chordSheet.type'
import { CHORD_SHEETS_ROUTES } from './chordSheetConstants'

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

/**
 * Clears any pending handoff whenever navigation lands on a pathname that is
 * neither the target song's Detail route nor its Playback route — preventing
 * orphaned state when leaving `/play` for List, Settings, Edit, or another song
 * (Spec 010 v1.4.2 FR-1, EC-10).
 */
export function prunePlaybackDetailReturnState(pathname: string): void {
  if (!pendingReturnState) return
  const expectedDetail = CHORD_SHEETS_ROUTES.detail(pendingReturnState.sheetId)
  const expectedPlay = CHORD_SHEETS_ROUTES.play(pendingReturnState.sheetId)
  if (pathname !== expectedDetail && pathname !== expectedPlay) {
    pendingReturnState = null
  }
}
