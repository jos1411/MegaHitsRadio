# Listener web presentation

The public home is listener-first: MegaHitsRadio identity, a fallback artwork tile, live now-playing data, and the shared play/pause control. The home pairs the current artwork with the title, artist and listen button, then shows the player state, song time, share and sleep timer, the next song and up to five recently played songs (from the same now-playing data). Visual rules live in [design.md](design.md). The existing PlayerProvider and docked AudioPlayer remain mounted by the site shell so playback persists during client navigation; the shared AudioPlayer retains its Media Session integration. Programación remains the only secondary top-level destination.

The legacy `/servicios`, `/galeria`, and `/contacto` URLs redirect to `/` so direct visitors do not see commercial promotions. The commercial services, contact and gallery components and their placeholder data have been removed. The schedule remains driven by its existing data source; this presentation does not invent programming.

The "Programación" links stay hidden until the station publishes a current or upcoming program. The route always works; while empty it shows a friendly message and adds `noindex` from the client, although the static sitemap still lists it.

The sleep timer is judged on the clock and pauses through the normal listener pause. Share uses the system sheet and falls back to copying the link.

Brand metadata, manifest naming, and the SVG icon use MegaHitsRadio. No installability or offline-playback guarantee is made; the manifest is presentation metadata, not proof of a fully installable or offline-capable experience. No browser/device verification was run as part of this UI unit.

## Key Learnings

1. `SiteShell` owns the persistent `PlayerProvider` and docked player, so listener presentation can change without relocating the audio engine.
2. `useNowPlaying` supplies the track metadata and optional artwork used by both the home presentation and shared player.
3. Legacy commercial URLs now redirect to `/` rather than displaying promotional pages.
