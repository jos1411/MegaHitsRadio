# Web stability upgrade

Listener web only, branch `feat/web-stability` from `de8e021`. Stability first: working playback must never regress.
Delivery: small commits, one production rollout per wave (wave 1: T1, T2, T4, T5a; wave 2: T3, T5b; wave 3: T6). Baseline: 64 tests, tsc and lint green.

## Specs

- S1. "recuerda estabilidad y calida de audio sobre todo"
- S2. "recuerda pero todo estable no quiero romper lo que sirva solo quiero mejorar"
- S3. "analicis a detalle de toda la web y que se puede mejorar incluido en lo visual"
- S4. "quiero ya tener una web muy estbale"

Agreed plan (accepted by the user in L3), as observable rules:

- S5. Returning network connectivity never reloads the page. Today `@serwist/next` injects `addEventListener("online", () => location.reload())` because `reloadOnOnline` defaults to true.
- S6. A brief `waiting` or `stalled` event never replaces the audio source while audio still progresses or can resume by itself. The player reconnects only after playback has made no progress for a bounded grace period (about 10 s), on a media `error`, or on `ended`.
- S7. While the listener wants audio, reconnection never gives up: capped exponential delay with jitter, immediate attempt on `online` and when the page becomes visible. A user pause cancels everything. Superseded attempts and `AbortError` never change the visible state.
- S8. An external pause (call, headphones, OS) shows as paused and does not fight the system. Resuming always joins the live edge. Pausing releases the network connection.
- S9. Media Session: metadata, artwork, play, pause and stop handlers, `playbackState` in sync.
- S10. Audio connects straight to `https://radio.megahitsdiscomovil.com/listen/megahitsradio/radio.mp3`; `/api/stream` stays as automatic fallback when direct attempts fail.
- S11. Now-playing data comes from `https://radio.megahitsdiscomovil.com/api/nowplaying_static/megahitsradio.json` (verified: 200, `Access-Control-Allow-Origin: *`, `max-age=10`), fetched directly by the browser, with `/api/now-playing` JSON as fallback. No per-listener server polling loop. Polls never give up, slow down while hidden, and refresh near the expected end of the song.
- S12. Hashed static assets are cached as immutable. Logo, icons and fonts are light. Unreachable components and placeholder contact data are removed.
- S13. The service worker installs, never intercepts audio or real-time routes, serves an offline page for navigation, and precaches only what is needed.
- S14. HTML responses carry safe security headers that do not block direct audio, artwork, now-playing, or Cloudflare analytics.
- S15. Visible Spanish player states, compact mobile dock with 44 px or larger targets, recently played, share, sleep timer, useful schedule or hidden when empty, accessible labels in Spanish. The approved monochrome identity stays.
- S17. "recuerda mejorar tambien animaciones leves y tambien lo visual aunque ni idea me gusta lo sensillo como lo temnemos pero simepre se puede mejroar": keep the current simple look; add only light motion (transform and opacity, short, no layout shift, nothing that competes with audio) and honour `prefers-reduced-motion`.
- S16. Every pull request and push runs typecheck, lint, unit tests and the production build on GitHub Actions.

## Tasks

- [ ] T1 | S1,S2,S5-S10 | resilient player engine, direct audio, no page reload | worker | Risk: item 4 (asynchronous event ordering) | commit pending
- [ ] T2 | S1,S2,S11 | direct now-playing with fallback | worker | Risk: item 4 (timers) | commit pending
- [ ] T3 | S12 | light assets, immutable cache, dead code removal | worker | Risk: item 5 (dependency removal) | commit pending
- [ ] T4 | S16 | CI workflow | worker | Risk: item 5 | commit pending
- [ ] T5a | S13 | service worker repair, moved to wave 1: direct audio must not ship without it | worker | Risk: item 3 (changes request handling for every page) | commit pending
- [ ] T5b | S14 | security headers (after T1 and T3) | worker | Risk: items 2, 5 | commit pending
- [ ] T6 | S3,S15,S17 | visual, light motion and usability pass (after T1-T3) | worker | Risk: pending | commit pending
- [ ] T7 | S1,S2,S4 | independent verification, browser proof and rollout per wave | verifier, parent | commit pending

## Log

- L1. "Hola antes que nada me gustaia que te encargues de subir a github lo que se pueda subir en un repo privado ademas vamos a hacer una gran actualizacion para mejorar rendimiento asi que quiero que hagas un analicis a detalle de toda la web y que se puede mejorar incluido en lo visual , recuerda estabilidad y calida de audio sobre todo pero quiero que esta web y app sean lo mejor posible asi que primero se mejora la web y luego la radio, puedes analizar repos famosos de github en busca de skils para apoyarte de ser nesesario confio en vos arma un muy buen plan profecional"
- L2. "quiero ya tener una web muy estbale y una app estable aunqeu de momento andan genial incluye mejoras ya que siempre se puede meorar pero recuerda todo estable no quiero romper lo que sirva solo quiero mejorar"
- L3. "me parece bien tu plan encargate confio en vos"
- L5. "recuerda mejorar tambien animaciones leves y tambien lo visual aunque ni idea me gusta lo sensillo como lo temnemos pero simepre se puede mejroar confio en vos"
- L6. The first T1-T4 writers were interrupted by a host restart before writing anything except a partial T4 (`.github/`, `docs/ci.md`); relaunched.
- L7. T1 release blocker: `defaultCache` in `src/app/sw.ts` has a cross-origin NetworkFirst rule that would match the direct audio URL and try to cache an endless stream. Direct audio is not released before T5a.
- L4. Evidence before changes: 5 minutes of audio with 0 disconnects, direct and proxied; Lighthouse mobile 65, LCP 5.6 s, TBT 460 ms; the reload-on-online handler and the failing service worker were confirmed in production.
