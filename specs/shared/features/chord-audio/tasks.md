# Tasks — Shared Web Audio Chord Synthesizer

**Module:** [`shared`](../../module.md)
**Feature:** `chord-audio`
**Spec:** [`spec.md`](./spec.md)
**Plan:** [`plan.md`](./plan.md)

---

## Phase 1 — Web Audio Engine & Shared Hook
- [x] **T1.1** Implement `app/src/shared/utils/chordAudio.ts` with zero-dependency Web Audio API guitar/piano `'strum'` and `'arpeggio'` synthesis, MIDI-to-Hz conversion, lazy `AudioContext` + `await ctx.resume()` monotonic token guard, RMS gain normalization (`<= 0.35`), `15ms` anti-click ramp-down, module-level `visibilitychange` teardown, and external subscription store (`subscribeChordAudio`, `getChordAudioSnapshot`, `stopChordAudio`).  
  Refs: FR-1..FR-4, AC-1..AC-3, EC-1..EC-3 (D1..D3). Done when: `chordAudio.ts` compiles cleanly with zero external dependencies and zero React imports.
- [x] **T1.2** Implement `app/src/shared/hooks/useChordAudio.ts` wrapping `chordAudio.ts` via `useSyncExternalStore` (zero `useEffect`) and displaying the deduplicated Spanish fallback toast (`id: 'chord-audio-unsupported'`) when Web Audio is unavailable or fails.  
  Refs: FR-5, AC-4 (D3, D4). Done when: `useChordAudio.ts` compiles cleanly and emits no competing `aria-live` announcements.

## Phase 2 — Automated Tests & Verification
- [x] **T2.1** Create `app/tests/shared/chordAudio.test.ts` and `app/tests/shared/useChordAudio.test.tsx` covering frequency accuracy, capo pitch shifting, `'strum'` vs `'arpeggio'` scheduling, `'suspended'`/`'interrupted'` `await resume()` + monotonic token cancellation, gain ceiling, `15ms` stop, `visibilitychange`, and unsupported-browser fallback toast.  
  Refs: AC-1..AC-5, EC-1..EC-4. Done when: `pnpm test:coverage` passes ≥ 90% on both modules.
- [x] **T2.2** Run `pnpm typecheck`, `pnpm lint`, `pnpm build && pnpm check:bundle`, zero-`useEffect` audit, and verify active consumption by both `features/chord-library` and `features/chord-sheets`.  
  Refs: AC-5, Constitution §3, §5. Done when: all automated gates pass cleanly.
- [ ] **T2.3** Record explicit user sign-off on `chord-audio` to promote status from `Implemented` to `Done`.  
  Refs: Constitution §4. Done when: user signs off and status is updated in `spec.md` and `specs/README.md`.
