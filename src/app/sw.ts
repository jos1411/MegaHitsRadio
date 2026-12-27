/**
 * MegaHitsRadio service worker. See docs/service-worker.md.
 *
 * It does two things: shows /offline when a navigation cannot reach the network,
 * and keeps the files that page needs. Everything else, live audio and real-time
 * data above all, is left to the browser: the fetch handler returns without
 * calling respondWith.
 *
 * It is hand-written on purpose. @serwist/next only bundles it, injects the
 * precache manifest and registers it; no caching library runs here.
 */

interface ManifestEntry {
  url: string;
  revision?: string | null;
}

interface LifecycleEvent {
  waitUntil(promise: Promise<unknown>): void;
}

interface WorkerFetchEvent {
  request: Request;
  respondWith(response: Promise<Response>): void;
}

/** The parts of ServiceWorkerGlobalScope used here (the DOM lib lacks it). */
interface WorkerScope {
  __SW_MANIFEST?: (ManifestEntry | string)[];
  location: { origin: string };
  skipWaiting(): Promise<void>;
  addEventListener(type: "install" | "activate", listener: (event: LifecycleEvent) => void): void;
  addEventListener(type: "fetch", listener: (event: WorkerFetchEvent) => void): void;
}

declare const self: WorkerScope;

// The build searches the compiled worker for this exact expression and replaces
// it with the file list. It must appear once, so never read it through an alias.
const manifest = self.__SW_MANIFEST ?? [];

const OFFLINE_URL = "/offline";
const STATIC_PREFIX = "/_next/static/";

// The manifest changes with every build, so each deployment gets its own cache.
const CACHE_NAME = `mhr-offline-${hash(JSON.stringify(manifest))}`;

/** Files the offline page may use. Gallery and other public files are left out. */
const candidates = new Set(
  manifest
    .map((entry) => new URL(typeof entry === "string" ? entry : entry.url, self.location.origin).pathname)
    .filter((path) => path.startsWith(STATIC_PREFIX) || path.startsWith("/icons/"))
    // nomodule scripts: a browser that runs service workers never requests them.
    .filter((path) => !path.startsWith(`${STATIC_PREFIX}chunks/polyfills-`)),
);

/** djb2: short and stable, only used to name the cache. */
function hash(text: string): string {
  let value = 5381;
  for (let index = 0; index < text.length; index += 1) {
    value = (value * 33 + text.charCodeAt(index)) >>> 0;
  }
  return value.toString(36);
}

function isReferenced(path: string, html: string): boolean {
  // Flight data names chunks without "/_next/". Icons must be a quoted local
  // path, so absolute social-card URLs do not count.
  return path.startsWith(STATIC_PREFIX) ? html.includes(path.slice("/_next/".length)) : html.includes(`"${path}"`);
}

function assertCacheable(response: Response, url: string): void {
  if (!response.ok || response.redirected) {
    throw new Error(`Cannot precache ${url}: status ${response.status}`);
  }
}

/** Any failure rejects the install; the browser retries on a later visit. */
async function precache(): Promise<void> {
  const page = await fetch(OFFLINE_URL, { cache: "reload" });
  assertCacheable(page, OFFLINE_URL);
  const html = await page.clone().text();
  const cache = await caches.open(CACHE_NAME);
  await Promise.all(
    [...candidates]
      .filter((path) => isReferenced(path, html))
      .map(async (path) => {
        const asset = await fetch(path);
        assertCacheable(asset, path);
        await cache.put(path, asset);
      }),
  );
  await cache.put(OFFLINE_URL, page);
}

async function deleteOtherCaches(): Promise<void> {
  const names = await caches.keys();
  await Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name)));
}

async function fromCache(url: string): Promise<Response | undefined> {
  const cache = await caches.open(CACHE_NAME);
  // These files are identified by URL alone, whatever the response varies on.
  return cache.match(url, { ignoreVary: true });
}

async function navigation(request: Request): Promise<Response> {
  try {
    // Never cached: while online the listener always gets the current HTML.
    return await fetch(request);
  } catch {
    return (await fromCache(OFFLINE_URL)) ?? Response.error();
  }
}

async function asset(request: Request): Promise<Response> {
  // A broken or evicted cache must not break a file the network can deliver.
  const cached = await fromCache(request.url).catch(() => undefined);
  return cached ?? fetch(request);
}

self.addEventListener("install", (event) => {
  // Safe to take over at once: this worker holds no page state, never serves
  // stale HTML and only answers for exact URLs of its own build, so open pages
  // behave the same. It also lets a fix replace a faulty worker without waiting
  // for every tab to close. It does not call clients.claim() and never reloads
  // or messages a page.
  void self.skipWaiting();
  event.waitUntil(precache());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(deleteOtherCaches());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.headers.has("range")) return;
  if (request.destination === "audio" || request.destination === "video") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(navigation(request));
  } else if (candidates.has(url.pathname)) {
    event.respondWith(asset(request));
  }
});

export {};
