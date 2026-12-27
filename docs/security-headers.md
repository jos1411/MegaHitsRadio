# Security headers

`headers()` in `next.config.mjs` sends the same set on every page and API route (`/:path*`).
Playback comes first: no header here limits where the page loads audio, data, images or scripts from.

| Header | Value | Reason |
| --- | --- | --- |
| `X-Content-Type-Options` | `nosniff` | The browser keeps the declared content type. |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Other origins receive the origin only, never the path. |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=()` | The site uses none of these. Autoplay, screen wake lock, web share and encrypted media are not restricted. |
| `X-Frame-Options` | `SAMEORIGIN` | Other sites cannot frame the page (older browsers). |
| `Content-Security-Policy` | `object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'` | See below. |
| `Strict-Transport-Security` | `max-age=2592000` | HTTPS only for 30 days. |

## Content Security Policy

Only directives that cannot break the page are enforced. There is deliberately no `default-src`,
`script-src`, `style-src`, `connect-src` or `media-src`:

- Next.js inlines scripts, so a `script-src` needs nonces or hashes.
- Cloudflare injects its analytics beacon into the page.
- Audio and now-playing data come from another origin (`radio.megahitsdiscomovil.com`).

A mistake in any of those would silence the player. Add one only after testing it in
`Content-Security-Policy-Report-Only` on the deployed site.

## Strict Transport Security

There is no `includeSubDomains` and no `preload`: `radio.megahitsdiscomovil.com` is served by another
machine, and this site must not decide its transport policy. The short max-age keeps a mistake
recoverable.

## Framing

Another website cannot embed the player in a frame. Allowing one means changing both
`frame-ancestors` and `X-Frame-Options`.

## What the Worker does not serve

On Cloudflare, OpenNext applies `headers()` inside the Worker, to pages and API routes. It does not
change the `Cache-Control` or `Content-Type` of the API routes.

Files under `public/` and `/_next/static/` are served by Workers static assets without running the
Worker, so `headers()` never reaches them. Their headers belong in `public/_headers`.

## Check after a deployment

```sh
curl -sI https://<site>/ | grep -iE 'content-security|strict-transport|nosniff|referrer|permissions|frame'
```

Then play the radio and confirm the browser console reports no blocked resource.
