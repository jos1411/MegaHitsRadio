# Static assets

## Fonts

`public/fonts/Inter.woff2` and `SpaceGrotesk.woff2` are subsets of the upstream
variable fonts (weight axis kept, plus Inter's optical size axis). Licences:
`Inter-OFL.txt`, `SpaceGrotesk-OFL.txt`. Characters outside the subset fall back
to the system fonts.

To rebuild from a full upstream font (needs `fonttools` with `brotli`):

```bash
pyftsubset INPUT.woff2 \
  --unicodes='U+0000-00FF,U+0100-017F,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2190-2199,U+2212,U+FEFF,U+FFFD' \
  --layout-features+=tnum --name-IDs='*' --flavor=woff2 --output-file=OUTPUT.woff2
```

They are loaded with `next/font/local` in `src/app/layout.tsx`.

## Logo and icons

`public/icons/icon-512.png` is the official mark and the source for
`node scripts/generate-icons.mjs` (`icon-192.png`, `icon-maskable-512.png`,
`icon.svg`). `megahits-logo.webp` and `megahits-social.png` are recompressed
official art. Never redraw or trace the logo.

## Caching

`public/_headers` sets the Cloudflare static asset cache policy. Unhashed files
(`/fonts/*`, `/icons/*`) are cached for a week, so rename a file when a change
must reach listeners immediately.
