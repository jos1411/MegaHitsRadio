# Retro radio release checklist

Review `feat/radio-retro-web` before merging. This branch does not deploy or change AzuraCast. The existing Worker is `megahitsradio`; the production Git branch is `main`.

## Before merging

- Run `npm ci`, `npm test`, `npx --no-install tsc --noEmit` and `npm run lint`.
- Run `npm run cf:build`, then `npm run cf:preview` and exercise the generated Worker. `next start` alone does not check the deployed runtime. Verify the home, Programming, now-playing API, logo and live stream.
- In a browser, start listening, change volume, open Programming, return, and pause. Confirm both controls use the same uninterrupted session, and test on a phone with text enlarged. The live show schedule currently has no entries. That is independent of the upcoming-song metadata; do not seed fictional programming.
- Keep the existing Cloudflare settings: `npm run cf:build`, `npm run cf:deploy`, root `/`, production branch `main`. A reviewed merge to `main` will normally trigger Workers Builds automatically. Do not trigger the deploy hook twice; never share its URL.

## After an authorized deployment

- Check the new build and deployment status. On both public domains, check that the page, logo, now-playing API and stream load and that playback survives the route transition.
- If the homepage or API returns 500, compare the runtime against the exact locally tested Worker and use the last known healthy deployment to restore service. A successful build alone does not prove a healthy deployment.
- Android remains separate. The APK built for review is test-signed. Do not offer it as a public download, and do not add a download link until a release-signed build is verified.
