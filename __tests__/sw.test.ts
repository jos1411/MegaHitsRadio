// @vitest-environment node
import { readFileSync } from "node:fs";
import ts from "typescript";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ORIGIN = "https://megahitsdiscomovil.com";
const RADIO = "https://radio.megahitsdiscomovil.com";

const OFFLINE_HTML = [
  '<link rel="preload" href="/_next/static/media/inter.woff2" as="font">',
  '<link rel="stylesheet" href="/_next/static/css/app.css">',
  '<meta property="og:image" content="https://megahitsdiscomovil.com/icons/megahits-social.png">',
  '<img src="/icons/megahits-logo.webp">',
  '<script src="/_next/static/chunks/webpack-1.js"></script>',
  '<script>self.__next_f.push(["static/chunks/app/layout-2.js"])</script>',
  '<script src="/_next/static/chunks/polyfills-4.js" noModule=""></script>',
  "<h1>Sin conexión</h1>",
].join("");

const NEEDED = [
  "/_next/static/media/inter.woff2",
  "/_next/static/css/app.css",
  "/_next/static/chunks/webpack-1.js",
  "/_next/static/chunks/app/layout-2.js",
  "/icons/megahits-logo.webp",
];

const MANIFEST = [
  ...NEEDED.map((url) => ({ url, revision: null })),
  { url: "/_next/static/chunks/app/galeria/page-3.js", revision: null },
  { url: "/_next/static/chunks/polyfills-4.js", revision: "d" },
  { url: "/gallery/foto-1.webp", revision: "a" },
  { url: "/icons/megahits-social.png", revision: "b" },
  { url: "/manifest.json", revision: "c" },
];

type Listener = (event: unknown) => void;

const absolute = (input: string | { url: string }) =>
  new URL(typeof input === "string" ? input : input.url, ORIGIN).href;

/** Minimal CacheStorage: named maps keyed by absolute URL. */
function createCaches() {
  const stores = new Map<string, Map<string, Response>>();
  const storage = {
    async open(name: string) {
      const store = stores.get(name) ?? new Map<string, Response>();
      stores.set(name, store);
      return {
        match: async (input: string | { url: string }) => store.get(absolute(input))?.clone(),
        put: async (input: string | { url: string }, response: Response) => {
          store.set(absolute(input), response);
        },
      };
    },
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  };
  return { stores, storage };
}

let listeners: Map<string, Listener[]>;
let cacheStorage: ReturnType<typeof createCaches>;
let network: ReturnType<typeof vi.fn>;
let skipWaiting: ReturnType<typeof vi.fn>;
let claim: ReturnType<typeof vi.fn>;

const serveOnline = async (input: string | { url: string }) =>
  absolute(input) === `${ORIGIN}/offline`
    ? new Response(OFFLINE_HTML, { status: 200 })
    : new Response(`network:${new URL(absolute(input)).pathname}`, { status: 200 });

async function loadWorker(manifest: unknown = MANIFEST) {
  vi.resetModules();
  const scope = {
    __SW_MANIFEST: manifest,
    location: new URL(`${ORIGIN}/sw.js`),
    registration: { scope: `${ORIGIN}/` },
    clients: { claim },
    skipWaiting,
    caches: cacheStorage.storage,
    addEventListener: (type: string, listener: Listener) => {
      listeners.set(type, [...(listeners.get(type) ?? []), listener]);
    },
  };
  vi.stubGlobal("self", scope);
  vi.stubGlobal("location", scope.location);
  vi.stubGlobal("registration", scope.registration);
  vi.stubGlobal("caches", cacheStorage.storage);
  vi.stubGlobal("fetch", network);
  await import("../src/app/sw");
}

/** Dispatches a lifecycle event and waits for everything passed to waitUntil. */
async function lifecycle(type: "install" | "activate") {
  const pending: Promise<unknown>[] = [];
  const event = { type, waitUntil: (promise: Promise<unknown>) => pending.push(promise) };
  for (const listener of listeners.get(type) ?? []) listener(event);
  await Promise.all(pending);
}

interface RequestInfo {
  method?: string;
  mode?: string;
  destination?: string;
  headers?: Record<string, string>;
}

/** Dispatches a fetch event; `response` is undefined when respondWith was not called. */
function dispatchFetch(url: string, info: RequestInfo = {}) {
  const request = {
    url: new URL(url, ORIGIN).href,
    method: info.method ?? "GET",
    mode: info.mode ?? "no-cors",
    destination: info.destination ?? "",
    headers: new Headers(info.headers),
  };
  let response: Promise<Response> | undefined;
  const respondWith = vi.fn((value: Response | Promise<Response>) => {
    response = Promise.resolve(value);
  });
  const event = { type: "fetch", request, respondWith, waitUntil: () => {} };
  for (const listener of listeners.get("fetch") ?? []) listener(event);
  return { request, respondWith, response };
}

const navigate = (path: string) => dispatchFetch(path, { mode: "navigate", destination: "document" });

const cachedPaths = () =>
  [...cacheStorage.stores.values()].flatMap((store) => [...store.keys()].map((url) => new URL(url).pathname));

beforeEach(() => {
  listeners = new Map();
  cacheStorage = createCaches();
  network = vi.fn(serveOnline);
  skipWaiting = vi.fn(async () => {});
  claim = vi.fn(async () => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("service worker", () => {
  it("evaluates in a worker scope and registers its lifecycle and fetch handlers", async () => {
    await expect(loadWorker()).resolves.toBeUndefined();
    expect([...listeners.keys()].sort()).toEqual(["activate", "fetch", "install"]);
  });

  it("evaluates without a precache manifest", async () => {
    await expect(loadWorker(undefined)).resolves.toBeUndefined();
  });

  it("takes over immediately but never claims open pages", async () => {
    await loadWorker();
    await lifecycle("install");
    await lifecycle("activate");
    expect(skipWaiting).toHaveBeenCalled();
    expect(claim).not.toHaveBeenCalled();
  });

  it.each<[string, string, RequestInfo]>([
    ["direct audio", `${RADIO}/listen/megahitsradio/radio.mp3`, { destination: "audio" }],
    ["direct audio fetched by script", `${RADIO}/listen/megahitsradio/radio.mp3`, {}],
    ["proxied audio", "/api/stream", { destination: "audio" }],
    ["proxied audio with a cache buster", "/api/stream?t=1", {}],
    ["proxied audio opened as a page", "/api/stream", { mode: "navigate", destination: "document" }],
    ["direct now-playing", `${RADIO}/api/nowplaying_static/megahitsradio.json`, { mode: "cors" }],
    ["proxied now-playing", "/api/now-playing", {}],
    ["direct artwork", `${RADIO}/api/station/megahitsradio/art/1.jpg`, { destination: "image" }],
    ["proxied artwork", "/api/artwork?id=1", { destination: "image" }],
    ["range request", "/_next/static/chunks/webpack-1.js", { headers: { range: "bytes=0-" } }],
    ["same-origin audio element", "/jingle.mp3", { destination: "audio" }],
    ["same-origin video element", "/promo.mp4", { destination: "video" }],
    ["POST", "/contacto", { method: "POST", mode: "navigate" }],
    ["HEAD", "/_next/static/chunks/webpack-1.js", { method: "HEAD" }],
    ["cross-origin script", "https://static.cloudflareinsights.com/beacon.min.js", { destination: "script" }],
    ["cross-origin navigation", "https://example.com/", { mode: "navigate", destination: "iframe" }],
    ["cross-origin path that looks precached", `${RADIO}/_next/static/css/app.css`, {}],
    ["chunk from another deployment", "/_next/static/chunks/old-9.js", { destination: "script" }],
    ["unprecached public image", "/gallery/foto-1.webp", { destination: "image" }],
    ["client-side route data", "/programacion?_rsc=1", { headers: { RSC: "1" } }],
  ])("leaves %s to the browser", async (_name, url, info) => {
    await loadWorker();
    await lifecycle("install");
    network.mockClear();

    const { respondWith } = dispatchFetch(url, info);

    expect(respondWith).not.toHaveBeenCalled();
    expect(network).not.toHaveBeenCalled();
  });

  it("precaches only the offline page and what it references", async () => {
    await loadWorker();
    await lifecycle("install");
    expect(cachedPaths().sort()).toEqual(["/offline", ...NEEDED].sort());
  });

  it.each([
    ["an error status", () => new Response("bad", { status: 503 })],
    ["a redirect", () => Object.defineProperty(new Response("x"), "redirected", { value: true })],
  ])("does not install when the offline page answers with %s", async (_name, answer) => {
    network.mockImplementation(async () => answer());
    await loadWorker();
    await expect(lifecycle("install")).rejects.toThrow();
  });

  it("does not install when a needed asset cannot be fetched", async () => {
    network.mockImplementation(async (input: string | { url: string }) =>
      absolute(input).endsWith("app.css") ? new Response("", { status: 404 }) : serveOnline(input),
    );
    await loadWorker();
    await expect(lifecycle("install")).rejects.toThrow();
  });

  it("returns network HTML for a navigation while online", async () => {
    await loadWorker();
    await lifecycle("install");

    const { request, response } = navigate("/programacion");

    await expect((await response!).text()).resolves.toBe("network:/programacion");
    expect(network).toHaveBeenLastCalledWith(request);
    expect(cachedPaths()).not.toContain("/programacion");
  });

  it("passes server errors through instead of showing the offline page", async () => {
    await loadWorker();
    await lifecycle("install");
    network.mockResolvedValue(new Response("boom", { status: 502 }));

    const response = await navigate("/").response!;

    expect(response.status).toBe(502);
    await expect(response.text()).resolves.toBe("boom");
  });

  it("returns the offline page when a navigation cannot reach the network", async () => {
    await loadWorker();
    await lifecycle("install");
    network.mockRejectedValue(new TypeError("offline"));

    const response = await navigate("/programacion").response!;

    await expect(response.text()).resolves.toBe(OFFLINE_HTML);
  });

  it("serves precached assets from the cache", async () => {
    await loadWorker();
    await lifecycle("install");
    network.mockRejectedValue(new TypeError("offline"));

    const response = await dispatchFetch("/_next/static/css/app.css", { destination: "style" }).response!;

    await expect(response.text()).resolves.toBe("network:/_next/static/css/app.css");
  });

  it("falls back to the network for a manifest asset that was not cached", async () => {
    await loadWorker();
    await lifecycle("install");

    const response = await dispatchFetch("/_next/static/chunks/app/galeria/page-3.js").response!;

    await expect(response.text()).resolves.toBe("network:/_next/static/chunks/app/galeria/page-3.js");
  });

  it("drops the caches of earlier deployments on activate", async () => {
    await cacheStorage.storage.open("images");
    await cacheStorage.storage.open("cross-origin");

    await loadWorker(MANIFEST);
    await lifecycle("install");
    await lifecycle("activate");
    const [first, ...others] = await cacheStorage.storage.keys();
    expect(others).toEqual([]);

    listeners = new Map();
    await loadWorker([...MANIFEST, { url: "/_next/static/next-build/_buildManifest.js", revision: null }]);
    await lifecycle("install");
    await lifecycle("activate");
    const second = await cacheStorage.storage.keys();
    expect(second).toHaveLength(1);
    expect(second[0]).not.toBe(first);
  });
});

// @serwist/webpack-plugin searches the compiled worker for the literal injection
// point and fails the production build unless it appears exactly once.
describe("manifest injection point", () => {
  const injectionPoints = (source: string) => {
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.ESNext, removeComments: true },
    });
    return outputText.match(/self\.__SW_MANIFEST/g) ?? [];
  };

  it("appears exactly once in the compiled worker", () => {
    expect(injectionPoints(readFileSync("src/app/sw.ts", "utf8"))).toHaveLength(1);
  });

  it("appears exactly once in the documented recovery worker", () => {
    const snippet = /```ts\n([\s\S]*?)```/.exec(readFileSync("docs/service-worker.md", "utf8"));
    expect(injectionPoints(snippet?.[1] ?? "")).toHaveLength(1);
  });
});
