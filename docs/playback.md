# Playback behavior

`src/features/player/stream-engine.ts` is the single owner of the audio element, the listener's intent, the attempt counter, one watchdog and one retry timer. `PlayerContext` only forwards commands and mirrors the engine's snapshot; `media-session.ts` wraps the Media Session API.

## Start and volume

The `HTMLAudioElement` is created only on an explicit play action; mounting never starts playback. The element never gets a `crossorigin` attribute. Volume is restored from `lment:volume` when it is a finite value from 0 through 1; missing, invalid, or inaccessible storage falls back to 0.8, and storage failures do not prevent playback. iOS ignores `audio.volume` (hardware buttons apply there).

## States

`idle`, `loading` (first connection), `playing`, `buffering`, `reconnecting`, `offline`, `paused`. A `blocked` flag accompanies `paused` when the browser refused to start audio (`NotAllowedError`): the UI asks the listener to tap ("Tocá para escuchar") and nothing retries. `AbortError` and rejections from superseded attempts are ignored.

## Sources

Every attempt adds a `?t=` cache buster and therefore joins the live edge.

1. Direct: `https://radio.megahitsdiscomovil.com/listen/megahitsradio/radio.mp3`.
2. After 2 consecutive direct attempts that never played: `/api/stream`, then alternating with direct.
3. A connection that had played retries its own source first.
4. A fresh play (after a pause) always starts direct.

## Recovery

- Progress is judged by `currentTime` against the wall clock, on a 1 s watchdog and on media events, so throttled timers in background tabs or locked phones reach the same verdict.
- Audio that keeps progressing is never interrupted, whatever events it emits. A connection that had played is dropped after about 10 s without progress; a new one gets about 15 s. If the old source resumes while a retry is pending, the retry is cancelled.
- `error` and `ended` are drops and schedule a retry at once.
- Retries are unlimited while the listener wants audio: 1 s doubling up to 30 s, with jitter between half and the full delay. The backoff starts over after 10 s of stable playback.
- While `navigator.onLine` is false the state is `offline`, with a slow 30 s retry because `onLine` can be wrong.
- `online` and becoming visible retry immediately when a retry is pending, or when the current attempt has neither progressed nor started in the last 3 s. Otherwise audio is left alone.
- The page is never reloaded on reconnection (`reloadOnOnline: false` in `next.config.mjs`).

## Pause and resume

A user pause cancels every timer and network listener and releases the connection (`src` removed, then `load()`). A pause from outside (call, headphones, OS) does the same and shows `paused`; the player does not fight it. If the system resumes the element itself, or the listener presses play, a fresh live source is loaded. Unmounting releases everything.

## Media Session

`play`, `pause` and `stop` handlers, track metadata and `playbackState` are kept in sync where supported. Without track artwork, `/icons/icon-512.png` is used; no size or MIME type is claimed for remote art.

## Not validated

Behavior is covered by simulated media elements. Real devices (iOS lock screen, Android background, network handover) have not been verified. The service worker must not intercept the direct stream origin; see the service worker task.
