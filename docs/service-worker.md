# Service worker

Source: `src/app/sw.ts`. `@serwist/next` bundles it to `public/sw.js` (generated, not committed), injects the precache manifest and registers it from the page. The worker itself uses no caching library. It is disabled in development.

## What it does

| Request | Behaviour |
| --- | --- |
| Other origins (radio host, artwork, analytics), `/api/*`, audio or video, `Range`, non-GET | Not intercepted |
| Navigation | Network. Only if the network fails, the cached `/offline` page |
| Files used by `/offline` (hashed `/_next/static`, `/icons`) | Cache, then network |
| Everything else | Not intercepted |

"Not intercepted" means the fetch handler returns without calling `respondWith`, so the browser behaves as if there were no worker. Live audio must always be in this group. `__tests__/sw.test.ts` enforces it.

There is no runtime caching. HTTP caching of static files is set in `public/_headers`.

## Install and updates

- Install downloads `/offline` and the files it references. If any of them fails, the install fails and the browser retries on a later visit. The site keeps working without the worker.
- Each build has its own cache (`mhr-offline-<manifest hash>`). Activation deletes every other cache of the origin, so any new cache added to the site must be excluded there.
- `skipWaiting` is used: a new worker takes over without waiting for tabs to close. This is safe because the worker never serves stale HTML, holds no page state and only answers for its own build's files. It also makes fixes arrive fast.
- `clients.claim` is not used: a first install does not take control of pages that are already open.
- The worker never reloads or messages pages, so an update cannot interrupt playback. Keep it that way.

## Recovery: removing a faulty worker

If a worker misbehaves in production, do not just delete `/sw.js` or set `disable: true`: browsers that already have the worker may keep running it. Ship a worker that removes itself **at the same URL**:

1. Replace the whole content of `src/app/sw.ts` with:

   ```ts
   // Recovery worker: removes itself and its caches. It intercepts nothing.
   const worker = self as unknown as {
     __SW_MANIFEST?: unknown;
     registration: { unregister(): Promise<boolean> };
     skipWaiting(): Promise<void>;
     addEventListener(type: string, listener: (event: { waitUntil(promise: Promise<unknown>): void }) => void): void;
   };

   // The bundler requires this reference exactly once.
   void worker.__SW_MANIFEST;

   worker.addEventListener("install", () => void worker.skipWaiting());
   worker.addEventListener("activate", (event) => {
     event.waitUntil(
       caches
         .keys()
         .then((names) => Promise.all(names.map((name) => caches.delete(name))))
         .then(() => worker.registration.unregister()),
     );
   });

   export {};
   ```

2. Replace `__tests__/sw.test.ts` expectations accordingly, build and deploy. Keep `disable` off so `/sw.js` is still generated.
3. Do not reload clients. Open pages keep playing; each browser picks up the recovery worker on its next visit (browsers revalidate `/sw.js`, and `public/_headers` forbids caching it).
4. Keep the recovery worker deployed until returning listeners have had time to receive it (weeks). Pages register it again on each visit and it removes itself again; that is harmless.

## Checking a release

In the browser: DevTools → Application → Service workers shows `/sw.js` activated with no errors. Start playback and confirm in the Network panel that the stream is not served by the service worker. Switch to offline and navigate: the offline page appears.
