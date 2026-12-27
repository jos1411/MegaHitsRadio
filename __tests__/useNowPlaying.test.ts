import { act, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useNowPlaying } from "@/features/now-playing/useNowPlaying";

const DIRECT = "https://radio.megahitsdiscomovil.com/api/nowplaying_static/megahitsradio.json";
const FALLBACK = "/api/now-playing";

type Reply = () => Promise<Response>;

const json = (body: unknown, status = 200): Reply => () =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));
const fail: Reply = () => Promise.reject(new TypeError("network"));
const hang: Reply = () => new Promise<Response>(() => {});

interface Song {
  title?: string;
  elapsed?: number;
  duration?: number;
  playedAt?: number;
  listeners?: number;
  history?: unknown[];
}

function azura({ title = "One", elapsed = 0, duration = 600, playedAt = 1000, listeners = 1, history = [] }: Song = {}) {
  return {
    now_playing: { song: { title, artist: "A", art: "" }, elapsed, duration, played_at: playedAt },
    listeners: { total: listeners },
    live: { is_live: false, streamer_name: "" },
    song_history: history,
  };
}

function bff(title: string, elapsed = 0) {
  return {
    nextTrack: null,
    track: { title, artist: "A", artwork: "" },
    elapsed,
    duration: 600,
    isLive: false,
    liveDJName: null,
    listeners: 1,
  };
}

let direct: Reply;
let fallback: Reply;
let calls: { url: string; init: RequestInit; at: number }[];
let visibility: DocumentVisibilityState;
let online: boolean;

const fetchMock = vi.fn((input: string, init: RequestInit) => {
  calls.push({ url: input, init, at: Date.now() });
  const reply = input === DIRECT ? direct : fallback;
  return new Promise<Response>((resolve, reject) => {
    init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    reply().then(resolve, reject);
  });
});

const directCalls = () => calls.filter((call) => call.url === DIRECT).length;
const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

function setVisibility(next: DocumentVisibilityState) {
  visibility = next;
  return act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);
  });
}

function setOnline(next: boolean) {
  online = next;
  return act(async () => {
    window.dispatchEvent(new Event(next ? "online" : "offline"));
    await vi.advanceTimersByTimeAsync(0);
  });
}

async function mount(strict = false) {
  let renders = 0;
  const hook = renderHook(() => {
    renders += 1;
    return useNowPlaying();
  }, strict ? { wrapper: StrictMode } : undefined);
  await advance(0);
  return { ...hook, renders: () => renders };
}

describe("useNowPlaying", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(5_000_000);
    calls = [];
    visibility = "visible";
    online = true;
    direct = json(azura());
    fallback = fail;
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
    vi.spyOn(navigator, "onLine", "get").mockImplementation(() => online);
    vi.spyOn(Math, "random").mockReturnValue(1);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fetchMock.mockClear();
    vi.useRealTimers();
  });

  it("fetches the direct endpoint without credentials or headers and reports live", async () => {
    const { result } = await mount();

    expect(calls.map((call) => call.url)).toEqual([DIRECT]);
    expect(calls[0].init.credentials).toBe("omit");
    expect(calls[0].init.headers).toBeUndefined();
    expect(result.current.data?.track.title).toBe("One");
    expect(result.current.data?.history).toEqual([]);
    expect(result.current.status).toBe("live");
  });

  it.each<[string, Reply]>([
    ["network error", fail],
    ["HTTP error", json({}, 500)],
    ["malformed payload", json({ now_playing: null })],
  ])("falls back to the app route in the same cycle on %s", async (_name, reply) => {
    direct = reply;
    fallback = json(bff("Backup"));
    const { result } = await mount();

    expect(calls.map((call) => call.url)).toEqual([DIRECT, FALLBACK]);
    expect(calls[1].init.credentials).toBe("omit");
    expect(result.current.data?.track.title).toBe("Backup");
    expect(result.current.status).toBe("live");
  });

  it("keeps the last good data on malformed data and recovers", async () => {
    const { result } = await mount();
    direct = json({ nope: true });
    fallback = json({ error: "unavailable" });
    await advance(15_000);

    expect(result.current.data?.track.title).toBe("One");
    expect(result.current.status).toBe("reconnecting");

    direct = json(azura({ title: "Two", playedAt: 2000 }));
    await advance(2_000);
    expect(result.current.data?.track.title).toBe("Two");
    expect(result.current.status).toBe("live");
  });

  it("goes offline after several failures, never gives up, caps the backoff and recovers", async () => {
    direct = fail;
    const { result } = await mount();
    expect(result.current.status).toBe("reconnecting");

    await advance(2_000 + 4_000);
    expect(result.current.status).toBe("reconnecting");
    await advance(8_000);
    expect(result.current.status).toBe("offline");

    await advance(600_000);
    const times = calls.filter((call) => call.url === DIRECT).map((call) => call.at);
    const gaps = times.slice(1).map((time, index) => time - times[index]);
    expect(gaps.slice(0, 6)).toEqual([2_000, 4_000, 8_000, 16_000, 32_000, 60_000]);
    expect(Math.max(...gaps)).toBe(60_000);
    expect(Date.now() - times[times.length - 1]).toBeLessThanOrEqual(60_000);

    direct = json(azura());
    await advance(60_000);
    expect(result.current.status).toBe("live");
  });

  it("adds jitter to the backoff", async () => {
    vi.mocked(Math.random).mockReturnValue(0);
    direct = fail;
    await mount();
    await advance(999);
    expect(directCalls()).toBe(1);
    await advance(1);
    expect(directCalls()).toBe(2);
  });

  it("reports offline with the browser and refreshes at once when back online", async () => {
    const { result } = await mount();
    await setOnline(false);
    expect(result.current.status).toBe("offline");
    expect(result.current.data?.track.title).toBe("One");

    const before = directCalls();
    await setOnline(true);
    expect(directCalls()).toBe(before + 1);
    expect(result.current.status).toBe("live");
  });

  it("reports offline on a failure while the browser is offline", async () => {
    online = false;
    direct = fail;
    const { result } = await mount();
    expect(result.current.status).toBe("offline");
  });

  it("polls every 15 s while visible and every 60 s while hidden", async () => {
    await mount();
    await advance(14_999);
    expect(directCalls()).toBe(1);
    await advance(1);
    expect(directCalls()).toBe(2);

    await setVisibility("hidden");
    expect(directCalls()).toBe(2);
    await advance(59_999);
    expect(directCalls()).toBe(2);
    await advance(1);
    expect(directCalls()).toBe(3);

    await setVisibility("visible");
    expect(directCalls()).toBe(4);
  });

  it("refreshes once, 2 s after the song ends, despite client clock skew", async () => {
    // played_at (1000 s) is unrelated to the client clock (5000 s).
    direct = json(azura({ elapsed: 195, duration: 200 }));
    await mount();

    await advance(6_999);
    expect(directCalls()).toBe(1);
    await advance(1);
    expect(directCalls()).toBe(2);

    await advance(14_999);
    expect(directCalls()).toBe(2);
    await advance(1);
    expect(directCalls()).toBe(3);
  });

  it("never overlaps requests and aborts each after 8 s", async () => {
    direct = hang;
    fallback = hang;
    const { result } = await mount();
    await setOnline(true);
    await setVisibility("visible");
    await advance(7_999);
    expect(calls).toHaveLength(1);

    await advance(1);
    expect(calls.map((call) => call.url)).toEqual([DIRECT, FALLBACK]);
    expect(calls[0].init.signal?.aborted).toBe(true);

    direct = json(azura());
    await advance(8_000);
    // The refresh requested while busy runs right after the cycle ends.
    expect(calls.map((call) => call.url)).toEqual([DIRECT, FALLBACK, DIRECT]);
    expect(result.current.status).toBe("live");
  });

  it("does not re-render when nothing changed and keeps elapsed current", async () => {
    let elapsed = 100;
    direct = () => json(azura({ elapsed }))();
    const { result, renders } = await mount();
    const first = result.current;
    const rendered = renders();

    elapsed = 115;
    await advance(15_000);
    // A browser-cached body repeats an older elapsed value.
    await advance(15_000);

    expect(renders()).toBe(rendered);
    expect(result.current).toBe(first);
    // SongTime seeds itself from data.elapsed when it mounts.
    expect(result.current.data?.elapsed).toBe(130);
  });

  it("publishes a new elapsed when the estimate drifted", async () => {
    direct = json(azura({ elapsed: 100 }));
    const { result } = await mount();
    direct = json(azura({ elapsed: 135 }));
    const first = result.current.data;
    await advance(15_000);
    expect(result.current.data).not.toBe(first);
    expect(result.current.data?.elapsed).toBe(135);
  });

  it("publishes other changes with the current elapsed, never past the duration", async () => {
    direct = json(azura({ elapsed: 100, duration: 120 }));
    const { result } = await mount();
    direct = json(azura({ elapsed: 100, duration: 120, listeners: 2 }));
    await advance(15_000);
    expect(result.current.data?.listeners).toBe(2);
    expect(result.current.data?.elapsed).toBe(115);
    await advance(15_000);
    expect(result.current.data?.elapsed).toBe(120);
  });

  it("keeps history and the progress estimate when the fallback takes over", async () => {
    const history = [{ played_at: 900, song: { title: "Old", artist: "B", art: "" } }];
    direct = json(azura({ elapsed: 100, history }));
    const { result, renders } = await mount();
    const rendered = renders();

    direct = fail;
    fallback = json(bff("One", 115));
    await advance(15_000);

    expect(renders()).toBe(rendered);
    expect(result.current.data?.history).toEqual([{ title: "Old", artist: "B", artwork: "", playedAt: 900 }]);
  });

  it("stops requests, timers and listeners on unmount", async () => {
    direct = hang;
    const { unmount } = await mount();
    unmount();

    expect(calls[0].init.signal?.aborted).toBe(true);
    await advance(0);
    await setOnline(true);
    await setVisibility("visible");
    await advance(300_000);
    expect(calls).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("runs a single polling loop under strict mode", async () => {
    const { result } = await mount(true);
    expect(calls.filter((call) => !call.init.signal?.aborted)).toHaveLength(1);
    expect(calls.every((call) => call.url === DIRECT)).toBe(true);
    expect(result.current.status).toBe("live");

    const before = calls.length;
    await advance(15_000);
    expect(calls).toHaveLength(before + 1);
  });
});
