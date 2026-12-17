# Plan — Shared Web Audio Chord Synthesizer

**Module:** [`shared`](../../module.md)
**Feature:** `chord-audio`
**Spec:** [`spec.md`](./spec.md)

---

## 1. Architecture & Boundaries

- Lives strictly inside `app/src/shared/` (`utils/chordAudio.ts` + `hooks/useChordAudio.ts`), consuming only `shared/utils/chordCatalog.ts` MIDI pitch helpers and `sonner` for the unsupported-audio fallback toast.
- Zero React effects (`useEffect`, `useLayoutEffect`, `useInsertionEffect`, `useEffectEvent`): React components subscribe via `useSyncExternalStore` and tear down on unmount using React 19 ref-callback cleanups; tab backgrounding is wired at module level in `chordAudio.ts`.
- Consumed by **2 domain features** (`features/chord-library` and `features/chord-sheets`), satisfying `react-shared`'s Promotion Gate.

## 2. File Layout

### Shared Audio Engine & Hook (`app/src/shared/`)
- `app/src/shared/utils/chordAudio.ts` — Pure Web Audio API synthesizer (`midiToFrequency`, `playChordVoicing`, `stopChordAudio`, `subscribeChordAudio`, `getChordAudioSnapshot`, lazy singleton `AudioContext`, monotonic playback token, `15ms` anti-click ramp, RMS master gain ceiling `<= 0.35`, module-level `visibilitychange` listener).
- `app/src/shared/hooks/useChordAudio.ts` — `useSyncExternalStore` React hook exposing `{ playingId, isSupported, togglePlay, stop }` and firing deduplicated `toast.info('El audio no está disponible en este navegador.', { id: 'chord-audio-unsupported' })` on failure.

### Tests (`app/tests/shared/`)
- `app/tests/shared/chordAudio.test.ts` — Frequency math, `strum` vs `arpeggio` stagger, `await resume()` sequencing on `'suspended'`/`'interrupted'`, stale-token cancellation, gain normalization, `15ms` ramp-down, `visibilitychange` auto-stop, and unsupported `AudioContext` fallback.
- `app/tests/shared/useChordAudio.test.tsx` — `useSyncExternalStore` state synchronization, toggle-to-stop, and deduplicated fallback toast.

## 3. Key Technical Decisions

| ID | Decision | Rationale | Spec Ref |
| :--- | :--- | :--- | :--- |
| D1 | Zero-dependency native Web Audio API synthesis (plucked guitar + warm piano timbres) | Zero bundle/network cost, instant playback, exact capo pitch shifting, and full support for arbitrary two-hand Piano slash chords. | FR-1, FR-3 |
| D2 | Lazy singleton `AudioContext` + `await ctx.resume()` guarded by a monotonic token | Satisfies browser autoplay policies (including iOS Safari `'interrupted'` state) and eliminates ghost notes if the user stops or clicks another chord mid-resume. | FR-2, AC-2, EC-1 |
| D3 | External subscription store + `useSyncExternalStore` + module-level `visibilitychange` + caller ref-callback teardown | Enforces 100% zero-`useEffect` compliance while guaranteeing audio stops cleanly on tab switch, modal close, browser Back, and route unmount. | FR-4, FR-5, EC-2, EC-4 |
| D4 | `aria-pressed` only with zero `aria-live` playback speech | Keeps screen readers from talking over the synthesized musical chord while remaining fully accessible. | FR-5, §4 |

## 4. Verification Strategy

- `cd app && pnpm typecheck && pnpm lint`
- `cd app && pnpm exec vitest run --coverage tests/shared/chordAudio.test.ts tests/shared/useChordAudio.test.tsx`
- `cd app && pnpm build && pnpm check:bundle`
