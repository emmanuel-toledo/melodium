import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  SIDEBAR_STORAGE_KEY,
  useSidebarStore,
} from '@/shared/stores/sidebar.store'

describe('useSidebarStore (Spec 004 FR-4, EC-1)', () => {
  beforeEach(() => {
    localStorage.clear()
    useSidebarStore.setState({ desktopExpanded: true })
  })

  it('defaults to expanded on desktop, toggles cleanly, and persists to localStorage', () => {
    expect(useSidebarStore.getState().desktopExpanded).toBe(true)

    useSidebarStore.getState().toggleDesktop()
    expect(useSidebarStore.getState().desktopExpanded).toBe(false)

    const stored = JSON.parse(
      localStorage.getItem(SIDEBAR_STORAGE_KEY) ?? '{}',
    ) as { state?: { desktopExpanded?: unknown } }
    expect(stored.state?.desktopExpanded).toBe(false)

    useSidebarStore.getState().setDesktopExpanded(true)
    expect(useSidebarStore.getState().desktopExpanded).toBe(true)
  })

  it('EC-1: falls back to desktopExpanded=true when stored value is corrupt or non-boolean', async () => {
    localStorage.setItem(
      SIDEBAR_STORAGE_KEY,
      JSON.stringify({ state: { desktopExpanded: 'corrupt' }, version: 0 }),
    )

    await useSidebarStore.persist.rehydrate()
    expect(useSidebarStore.getState().desktopExpanded).toBe(true)

    localStorage.setItem(
      SIDEBAR_STORAGE_KEY,
      JSON.stringify({ state: { desktopExpanded: false }, version: 0 }),
    )

    await useSidebarStore.persist.rehydrate()
    expect(useSidebarStore.getState().desktopExpanded).toBe(false)
  })

  it('tolerates corrupt JSON and localStorage SecurityError / QuotaExceededError without throwing', async () => {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, '{corrupt-json')
    await expect(useSidebarStore.persist.rehydrate()).resolves.toBeUndefined()
    expect(localStorage.getItem(SIDEBAR_STORAGE_KEY)).toBeNull()

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    })
    expect(() => useSidebarStore.getState().toggleDesktop()).not.toThrow()
    vi.restoreAllMocks()
  })
})
