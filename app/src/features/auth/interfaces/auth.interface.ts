/** Domain view of the authenticated user (mapped from the Firebase user). */
export interface AuthUser {
  uid: string
  displayName: string | null
  email: string | null
  photoURL: string | null
}

export interface AuthState {
  user: AuthUser | null
  /** True while a sign-in attempt is in flight (disables the Google button). */
  loading: boolean
  /** User-facing Spanish error message ready for display; `null` when none. */
  error: string | null
}
