import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'

function createMockMatchMedia(initialMatches: Record<string, boolean>) {
  const state = { ...initialMatches }
  const listenersByQuery = new Map<string, Set<() => void>>()

  const spy = vi
    .spyOn(window, 'matchMedia')
    .mockImplementation((query: string) => {
      if (!listenersByQuery.has(query)) {
        listenersByQuery.set(query, new Set())
      }
      const listeners = listenersByQuery.get(query)!

      return {
        get matches() {
          return Boolean(state[query])
        },
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: (_event: string, cb: () => void) => {
          listeners.add(cb)
        },
        removeEventListener: (_event: string, cb: () => void) => {
          listeners.delete(cb)
        },
        dispatchEvent: vi.fn(),
      } as unknown as MediaQueryList
    })

  return {
    spy,
    listenersByQuery,
    setMatches(query: string, matches: boolean) {
      state[query] = matches
      listenersByQuery.get(query)?.forEach((cb) => cb())
    },
  }
}

describe('useMediaQuery', () => {
  it('returns initial match state, reacts to media changes, and cleans up listener on unmount', () => {
    const query = '(min-width: 1024px)'
    const media = createMockMatchMedia({ [query]: false })

    const { result, unmount } = renderHook(() => useMediaQuery(query))
    expect(result.current).toBe(false)
    expect(media.listenersByQuery.get(query)?.size).toBe(1)

    act(() => {
      media.setMatches(query, true)
    })
    expect(result.current).toBe(true)

    unmount()
    expect(media.listenersByQuery.get(query)?.size).toBe(0)
  })

  it('resubscribes cleanly when the query string changes', () => {
    const lgQuery = '(min-width: 1024px)'
    const xlQuery = '(min-width: 1280px)'
    const media = createMockMatchMedia({ [lgQuery]: true, [xlQuery]: false })

    const { result, rerender } = renderHook(
      ({ q }: { q: string }) => useMediaQuery(q),
      { initialProps: { q: lgQuery } },
    )

    expect(result.current).toBe(true)
    expect(media.listenersByQuery.get(lgQuery)?.size).toBe(1)

    rerender({ q: xlQuery })
    expect(result.current).toBe(false)
    expect(media.listenersByQuery.get(lgQuery)?.size).toBe(0)
    expect(media.listenersByQuery.get(xlQuery)?.size).toBe(1)
  })
})
