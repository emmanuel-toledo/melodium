/** Domain-agnostic display identity shared across authenticated features (FR-11, D1). */
export interface SessionProfile {
  displayName: string | null
  email: string | null
  photoURL: string | null
}
