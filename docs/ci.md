# Continuous integration

`.github/workflows/ci.yml` runs on every pull request and on pushes to `main`
and `feat/**`. It only verifies the code: it has no deploy step, uses no
secrets, and has read-only repository access (`contents: read`). A newer run on
the same ref cancels the older one. The job times out after 15 minutes.

## Steps

On Node.js 22.22.2 or newer within major 22 (the README requires 22.12+, but the
`jsdom` test dependency needs 22.22.2+):

```sh
npm ci
npx tsc --noEmit
npm run lint
npm test
npm run cf:build
```

`cf:build` produces the OpenNext bundle that Cloudflare Workers serves (see
[`cloudflare-deployment.md`](cloudflare-deployment.md)). A final step fails if
the string `AZURACAST_API_KEY` appears in any file under `.open-next/assets`,
the publicly served directory. It checks for the variable name, not for a key
value: CI holds no key.

The build needs no environment variables. The API routes are `force-dynamic`,
so the build does not contact the AzuraCast origin. Do not add secrets to this
workflow or print environment values: the repository and its logs are public.

Playwright end-to-end tests (`npm run test:e2e`) are not part of CI.

## Updating actions

Actions are pinned to full commit SHAs, with the release tag in a comment.
To update one, look up the tag's commit and replace both:

```sh
curl -s https://api.github.com/repos/actions/checkout/git/ref/tags/<tag>
```

If the returned object type is `tag` (annotated), follow its URL to get the
commit SHA.
