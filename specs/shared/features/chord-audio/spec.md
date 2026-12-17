# Spec — Shared Web Audio Chord Synthesizer

**Module:** [`shared`](../../module.md)
**Feature:** `chord-audio`
**Status:** Implemented
**Legacy Origin:** `009-chord-library` (`FR-8`, `AC-8`, `EC-6`, `EC-7`, `EC-8`, `EC-10`)

---

## 1. Overview & Goal

Provide a zero-dependency, browser-native **Web Audio API chord & arpeggio synthesizer** (`chordAudio.ts` + `useChordAudio.ts`) in `app/src/shared/`, actively consumed by both `features/chord-library` and `features/chord-sheets` (`UsedChordsPanel`, `ChordLibraryPanel`, `ChordDiagramModal`):

- Synthesizes instrument-authentic chord audio directly from MIDI pitches derived by `chord-engine` (Guitarra capo-aware plucked timbre low-to-high; Piano warm 2-octave timbre with emphasized left-hand slash bass).
- Supports both **Acorde / Rasgueo** (`'strum'`) and **Arpegio** (`'arpeggio'`) playback modes.
- Guarantees safe mobile/iOS `AudioContext` lazy initialization & resumption, anti-clipping gain normalization, instant anti-click cancellation on re-trigger/stop/tab-backgrounding/unmount, screen-reader audio harmony, and graceful degradation when Web Audio is unavailable.

## 2. User Stories

- As a musician exploring `/chord-library`, I can click **Escuchar** or **Arpegio** on any chord position or inversion to hear how it sounds in Guitarra or Piano immediately without waiting for external sample downloads.
- As a guitarist or pianist working in `/chord-sheets` (Detail, Editor Write, or Editor Read), I can click the audio button on persistent chord cards or the chord modal to verify a voicing's real sounding pitch—including active Guitarra capo transposition.
- As a screen-reader user, triggering chord audio updates `aria-pressed` cleanly without competing live-region speech talking over the chord sound.

## 3. Functional Requirements

- **FR-1 (Exact MIDI pitch & frequency derivation):**
  - Reuses `getGuitarVoicingMidiNotes(voicing, capo)` (`GUITAR_OPEN_STRINGS_MIDI`, skipping muted `-1` strings, shifting by `+capo` semitones; Guitar slash fallbacks play their honest diagrammed base voicing) and `getPianoVoicingMidiNotes(voicing)` (`C3 = 48` anchor for two-hand slash chords, `C4 = 60` anchor for standard right-hand chords).
  - Converts MIDI note numbers to Hz via `440 * 2 ** ((midi - 69) / 12)`.
- **FR-2 (Lazy `AudioContext` initialization, async `resume()` & monotonic token safety):**
  - Creates a singleton `AudioContext` lazily strictly inside user-triggered playback handlers.
  - Whenever `ctx.state !== 'running'` (`'suspended'` or `'interrupted'` on iOS Safari), awaits `ctx.resume()` **before** reading `ctx.currentTime` and scheduling oscillators, guarding against stale async resumes via a monotonic playback token so rapid clicks or intervening stops never schedule ghost notes.
- **FR-3 (Instrument timbres, playback modes & anti-clipping):**
  - **Guitar timbre:** Plucked `triangle` + soft `sawtooth` harmonic routed through a sweeping low-pass `BiquadFilterNode` (`2800 Hz → 750 Hz`) with exponential decay (`~1.6s`), staggered `28ms` low-to-high (`'strum'`) or `145ms` (`'arpeggio'`).
  - **Piano timbre:** Warm `triangle` fundamental + decaying 2nd/3rd `sine` harmonics through a low-pass filter (`3200 Hz → 1100 Hz`), `8ms` attack, `~1.8s` decay, staggered `16ms` (`'strum'`) or `145ms` (`'arpeggio'`), reserving `MAX_MASTER_GAIN / 1.15` base headroom when a left-hand slash bass (`hands[0] === 'left'`) is present so its `+15%` warmth emphasis stays audibly distinct without exceeding `0.35`.
  - Normalizes per-voice gain by `1 / (Math.sqrt(notes.length) * 1.35)` (accounting for summed harmonic partials) beneath `masterGain = 0.35` to prevent clipping across 2-note to 6-string voicings.
- **FR-4 (Instant anti-click cancellation & deterministic lifecycle teardown):**
  - Ramps down (`15ms` anti-click) and disconnects active nodes after fade completion (`25ms`) before starting a new voice or toggling off the currently playing `playId`.
  - Recreates `AudioContext` automatically if `sharedAudioContext.state === 'closed'`, tracks created oscillators/nodes incrementally so mid-schedule exceptions immediately disconnect all partial nodes (`disconnectVoice`) without leaking oscillators, and treats a rejected `resume()` superseded by a newer click or `stopChordAudio()` as cleanly cancelled (never flashing the unsupported-browser toast).
  - Exposes `stopChordAudio()` invoked on: toggle-off, modal close, browser Back `POP`, instrument/capo/transpose change, tab backgrounding (module-level `document.addEventListener('visibilitychange', ...)` outside React), and route unmount (via stable React 19 ref-callback cleanup `useCallback(() => () => stopChordAudio(), [])`, zero `useEffect`).
- **FR-5 (Zero-`useEffect` React hook & graceful fallback — `useChordAudio.ts`):**
  - Exposes `subscribeChordAudio` / `getChordAudioSnapshot` (`{ playingId: string | null }`) wrapped with `useSyncExternalStore`.
  - Communicates playback state visually and via `aria-pressed` only—never emitting competing `aria-live` speech while audio plays.
  - If the requested voicing resolves to `0` MIDI notes (empty or all-muted), `useChordAudio` stops active audio and exits silently as a no-op without displaying the browser-unsupported toast.
  - If `AudioContext` is unsupported or `resume()` rejects, fails safely without throwing, clears `playingId`, and shows deduplicated Spanish Sonner info toast `toast.info('El audio no está disponible en este navegador.', { id: 'chord-audio-unsupported' })`.

## 4. Non-Functional Requirements

- **Zero dependencies & Performance (`Constitution §6`):** Native browser Web Audio API only (no SoundFonts, MP3 packs, or external audio packages; zero bundle bloat toward `< 200 kB` gzipped budget); non-blocking trigger response (`INP < 200ms`, `CLS < 0.1`).
- **Accessibility:** Silent `aria-pressed` state (zero `aria-live` overlap during musical playback); `prefers-reduced-motion` honored on active button visuals.
- **Engineering:** Zero `useEffect` hooks; strictly inside `app/src/shared/`; ≥ 90% unit test coverage with mocked `AudioContext`.

## 5. UI/UX & Canonical Spanish Copy

- **Unsupported browser toast (`chord-audio-unsupported`):** `"El audio no está disponible en este navegador."`
- **Button states (consumed by callers):** `"Escuchar"`, `"Arpegio"`, `"Detener"`

## 6. Acceptance Criteria

- **AC-1:** Triggering `'strum'` or `'arpeggio'` plays accurate MIDI frequencies for both Guitarra (respecting active `capo`) and Piano (including 2-octave slash voicings) with gain bounded `<= 0.35`.
- **AC-2:** Triggering playback on a `'suspended'` or `'interrupted'` `AudioContext` awaits `resume()` before scheduling and aborts cleanly if a newer play or `stopChordAudio()` superseded the monotonic token.
- **AC-3:** Re-clicking the active play trigger, triggering another chord, hiding the browser tab (`visibilitychange`), or invoking `stopChordAudio()` ramps down prior audio within `15ms` and resets `playingId` to `null`.
- **AC-4:** Missing `AudioContext` or rejected `resume()` catches safely, resets `playingId`, and displays the deduplicated Spanish fallback toast.
- **AC-5:** Actively consumed by both `features/chord-library` and `features/chord-sheets` (never enabled inside `ChordPreviewHoverCard` or `/chord-sheets/:id/play`).

## 7. Edge Cases

- **EC-1:** Rapid consecutive clicks across different chords cancel stale async `resume()` promises and never stack overlapping voices.
- **EC-2:** Tab switch (`document.visibilityState === 'hidden'`) immediately silences playback outside React.
- **EC-3:** Empty/all-muted voicing array exits cleanly as a silent no-op without allocating oscillators and without firing `chord-audio-unsupported`.
- **EC-4:** Browser Back (`POP`) closing a modal or leaving a route executes ref-callback `stopChordAudio()` cleanup cleanly.
- **EC-5:** Rapid double-tap on the same chord while `ctx.resume()` is still pending supersedes the first monotonic token cleanly without scheduling duplicate overlapping voices.
- **EC-6:** Hiding the browser tab (`visibilitychange` → `document.hidden === true`) while `ctx.resume()` is still awaiting increments the playback token so the stale resume aborts silently without scheduling oscillators.
- **EC-7:** Browser/OS reclamation placing `AudioContext` in `'closed'` state automatically allocates a fresh `AudioContext` on the next play; a superseded rejected `resume()` exits silently without showing `chord-audio-unsupported`.

## 8. Test Plan

- **Unit & integration (Vitest):** `tests/shared/chordAudio.test.ts` (MIDI→Hz accuracy, Guitar capo-shifted strum/arpeggio, Piano 3-harmonic & slash-bass gain ceiling `≤ 0.35`, `15ms` anti-click ramp, suspended/interrupted `resume()` + monotonic token cancellation, `visibilitychange`, missing/rejected `AudioContext`) and `tests/shared/useChordAudio.test.tsx` (`useSyncExternalStore` sync, toggle-off, unsupported toast, and silent no-op on empty/all-muted voicings; `≥ 90%` coverage).
- **Consumer integration (Vitest):** `tests/features/chord-sheets/chordSheetsAudio.test.tsx`, `tests/features/chord-sheets/ChordSheetPlaybackPage.test.tsx`, and `tests/features/chord-library/{ChordLibraryPage,ChordDetailDialog}.test.tsx` verifying `aria-pressed` (zero competing `aria-live`), unmount teardown, and zero audio controls inside `/play`.

## 9. Out of Scope

- External sample packs, SoundFonts, or Web MIDI hardware I/O.
- Audio playback inside live stage Playback Viewer (`/chord-sheets/:id/play`, strictly silent visual teleprompter) or ephemeral `ChordPreviewHoverCard`.
