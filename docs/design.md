# Listener web design

Monochrome, simple, the cover as the hero. No gradients, glass, glow or decoration.
Improve by removing noise.

## Tokens

Defined in `src/app/globals.css` (`--mh-*`) and `tailwind.config.ts`; keep both in sync.

| Token | Value | Use |
| --- | --- | --- |
| `background` | `#000000` | page |
| `surface` | `#121212` | dock, cards |
| `elevated` | `#1C1C1C` | on-air row, share confirmation |
| `foreground` / `accent` | `#FFFFFF` | text, primary button, focus ring |
| `muted` | `#A3A3A3` | secondary text |
| `divider` | `#262626` | decorative separators only |
| `control` | `#6B6B6B` | control outlines (3:1 or more) |
| `live` | `#EF4444` | live meaning and errors only |

Type: Space Grotesk for headings, Inter for everything else. Targets are 44 px or more
(play buttons 48 px).

## Layout rules

- Nothing moves when a song or player state changes: badge, two title lines, artist,
  status line and song time all have reserved space.
- The dock is one row. A player state takes the artist's line.
- Volume appears from 640 px with a fine pointer, or whenever the player is silent.

## Motion

CSS only, `transform` and `opacity`, 150-300 ms, `ease-out`.

| Class | What | Duration |
| --- | --- | --- |
| `mh-fade` | new cover, title, status text | 250 ms |
| `mh-pop` | play/pause icon | 150 ms |
| `active:scale-*` | button press | 150 ms |
| `mh-eq` | three bars, the only loop | only while playing in a visible tab |

The next cover is downloaded before it replaces the current one.
`prefers-reduced-motion` switches all of it off.
