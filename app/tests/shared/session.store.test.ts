import { beforeEach, describe, expect, it } from 'vitest'
import { useSessionStore } from '@/shared/stores/session.store'

describe('session.store', () => {
  beforeEach(() => {
    useSessionStore.setState({
      isAuthenticated: false,
      loading: true,
      profile: null,
      signingOut: false,
      logoutRequestId: 0,
    })
  })

  it('starts unauthenticated, loading, without profile, and not signing out', () => {
    const state = useSessionStore.getState()
    expect(state.isAuthenticated).toBe(false)
    expect(state.loading).toBe(true)
    expect(state.profile).toBeNull()
    expect(state.signingOut).toBe(false)
    expect(state.logoutRequestId).toBe(0)
  })

  it('FR-11/D2: setSession atomically updates isAuthenticated and profile', () => {
    const snapshots: Array<{
      isAuthenticated: boolean
      profileName: string | null
    }> = []
    const unsubscribe = useSessionStore.subscribe((state) => {
      snapshots.push({
        isAuthenticated: state.isAuthenticated,
        profileName: state.profile?.displayName ?? null,
      })
    })

    useSessionStore.getState().setSession(true, {
      id: 'user-1',
      displayName: 'Emmanuel Toledo',
      email: 'emmanuel@example.com',
      photoURL: 'https://example.com/avatar.jpg',
    })
    useSessionStore.getState().setLoading(false)

    unsubscribe()

    expect(snapshots).toHaveLength(2)
    expect(snapshots[0]).toEqual({
      isAuthenticated: true,
      profileName: 'Emmanuel Toledo',
    })
    expect(useSessionStore.getState().loading).toBe(false)
  })

  it('FR-11/EC-12: setSession(false, null) clears profile and resets signingOut', () => {
    useSessionStore.getState().setSession(true, {
      id: 'user-2',
      displayName: 'Ana',
      email: 'ana@example.com',
      photoURL: null,
    })
    useSessionStore.getState().setSigningOut(true)

    useSessionStore.getState().setSession(false, null)

    const state = useSessionStore.getState()
    expect(state.isAuthenticated).toBe(false)
    expect(state.profile).toBeNull()
    expect(state.signingOut).toBe(false)
  })

  it('FR-10: setSigningOut toggles in-flight logout flag', () => {
    useSessionStore.getState().setSigningOut(true)
    expect(useSessionStore.getState().signingOut).toBe(true)

    useSessionStore.getState().setSigningOut(false)
    expect(useSessionStore.getState().signingOut).toBe(false)
  })

  it('requestLogout increments the counter consumed by the auth feature', () => {
    useSessionStore.getState().requestLogout()
    useSessionStore.getState().requestLogout()
    expect(useSessionStore.getState().logoutRequestId).toBe(2)
  })
})
