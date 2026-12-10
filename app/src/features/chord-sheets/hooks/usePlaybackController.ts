import { useCallback, useState, useSyncExternalStore } from 'react'
import {
  createPlaybackEngine,
  type CreatePlaybackEngineOptions,
  type PlaybackEngine,
  type PlaybackEngineSnapshot,
} from '../utils/playbackEngine'

export interface UsePlaybackControllerResult {
  readonly engine: PlaybackEngine
  readonly snapshot: PlaybackEngineSnapshot
  readonly rootRef: (node: HTMLElement | null) => (() => void) | undefined
  readonly scrollContainerRef: (
    node: HTMLElement | null,
  ) => (() => void) | undefined
  readonly linesRef: (node: HTMLElement | null) => (() => void) | undefined
}

/**
 * Thin zero-`useEffect` React adapter around `createPlaybackEngine`:
 * - Subscribes to diffed snapshots via `useSyncExternalStore`.
 * - Attaches/detaches DOM observers, listeners, Fullscreen, and Wake Lock
 *   strictly via React 19 ref-callback cleanup functions (`react-effects`).
 */
export function usePlaybackController(
  options: CreatePlaybackEngineOptions = {},
): UsePlaybackControllerResult {
  const [engine] = useState(() => createPlaybackEngine(options))

  const snapshot = useSyncExternalStore(
    engine.subscribe,
    engine.getSnapshot,
    engine.getSnapshot,
  )

  const rootRef = useCallback(
    (node: HTMLElement | null) => engine.attachRoot(node),
    [engine],
  )

  const scrollContainerRef = useCallback(
    (node: HTMLElement | null) => engine.attachScrollContainer(node),
    [engine],
  )

  const linesRef = useCallback(
    (node: HTMLElement | null) => engine.attachLinesContainer(node),
    [engine],
  )

  return {
    engine,
    snapshot,
    rootRef,
    scrollContainerRef,
    linesRef,
  }
}
