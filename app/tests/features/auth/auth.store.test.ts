import { beforeEach, describe, expect, it } from 'vitest'
import { useAuthStore } from '@/features/auth/stores/auth.store'

describe('auth.store', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: null, loading: false, error: null })
  })

  it('starts with no user, not loading, and no error', () => {
    const state = useAuthStore.getState()
    expect(state.user).toBeNull()
    expect(state.loading).toBe(false)
    expect(state.error).toBeNull()
  })

  it('updates state through setUser, setLoading, and setError', () => {
    useAuthStore.getState().setUser({
      uid: 'u1',
      displayName: 'Ana',
      email: 'ana@example.com',
      photoURL: null,
    })
    useAuthStore.getState().setLoading(true)
    useAuthStore.getState().setError('Auth failure')

    const state = useAuthStore.getState()
    expect(state.user?.uid).toBe('u1')
    expect(state.loading).toBe(true)
    expect(state.error).toBe('Auth failure')
  })

  it('allows resetting user and error back to null', () => {
    useAuthStore.getState().setUser({
      uid: 'u1',
      displayName: null,
      email: null,
      photoURL: null,
    })
    useAuthStore.getState().setError('Auth failure')

    useAuthStore.getState().setUser(null)
    useAuthStore.getState().setError(null)

    expect(useAuthStore.getState().user).toBeNull()
    expect(useAuthStore.getState().error).toBeNull()
  })
})
