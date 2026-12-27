# Now-playing data

`useNowPlaying` (shared through `NowPlayingProvider`) polls from the browser. No
server connection is held per listener.

## Sources

1. `https://radio.megahitsdiscomovil.com/api/nowplaying_static/megahitsradio.json`,
   fetched with `credentials: "omit"` and no custom headers (no CORS preflight).
2. `GET /api/now-playing` (JSON), in the same cycle, when the first fails: network
   error, non-2xx status, timeout or malformed payload.

`/api/now-playing` keeps its SSE mode for already-open pages and the Android app.

`src/lib/now-playing.ts` validates both payloads. `normalizeNowPlaying` mirrors the
mapping in `src/app/api/now-playing/route.ts`, which still has its own copy; a test
in `__tests__/now-playing-normalize.test.ts` fails if their output diverges.
`history` (title, artist, artwork, `playedAt`) comes only from the direct source;
the last known list is kept while the fallback is in use.

## Timing

| Case | Next request |
|------|--------------|
| Page visible | 15 s |
| Page hidden | 60 s |
| Expected end of song | 2 s after it, once (not during a live DJ show) |
| Failed cycle | 2 s, doubling up to 60 s, with jitter (at least 60 s when hidden) |
| `online`, or page becomes visible | immediately |

Requests never overlap and each is aborted after 8 s. Polling never gives up.

## Status

- `connecting`: no result yet.
- `live`: the last cycle succeeded.
- `reconnecting`: recent failures; the last good data is kept.
- `offline`: the browser reports no network, or 4 cycles in a row failed.

## Elapsed time

The expected song end is computed from `duration - elapsed` on the client clock, so
client clock skew does not matter; `played_at` identifies the song. Consumers are
not re-rendered when only `elapsed` advances as expected: the field is updated in
place so a progress bar mounted later starts at the right point. A new object is
published when anything else changes or the estimate drifts (more than 5 s behind,
or 30 s ahead, of the received value).
