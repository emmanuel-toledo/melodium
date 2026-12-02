/** Domain-agnostic identity shared across authenticated features (Spec 002 FR-11, Spec 003 FR-16). */
export interface SessionProfile {
  id: string
  displayName: string | null
  email: string | null
  photoURL: string | null
}
