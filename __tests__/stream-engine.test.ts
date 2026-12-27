import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createStreamEngine,
  DIRECT_STREAM_URL,
  PROXY_STREAM_URL,
} from "@/features/player/stream-engine";

class FakeAudio extends EventTarget {
  preload = "";
  volume = 1;
  muted = false;
  currentTime = 0;
  paused = true;
  ended = false;
  error: unknown = null;
  crossOrigin: string | null = null;
  url = "";
  sources: string[] = [];
  loads = 0;
  playResult: () => Promise<void> = () => Promise.resolve();
  play = vi.fn(() => {
    this.paused = false;
    return this.playResult();
  });
  pause = vi.fn(() => {
    this.paused = true;
  });
  set src(value: string) {
    this.url = value;
    this.sources.push(value);
    this.currentTime = 0;
    this.ended = false;
  }
  get src() {
    return this.url;
  }
  removeAttribute(name: string) {
    if (name === "src") this.url = "";
  }
  load() {
    this.loads += 1;
  }
  emit(type: string) {
    this.dispatchEvent(new Event(type));
  }
  /** Advances media time the way a healthy element does. */
  async flow(seconds: number) {
    for (let i = 0; i < seconds * 4; i += 1) {
      await vi.advanceTimersByTimeAsync(250);
      this.currentTime += 0.25;
      this.emit("timeupdate");
    }
  }
}

let online = true;
let visibility: DocumentVisibilityState = "visible";

function setup(random = () => 1) {
  // Built up front so tests can hold it; the engine only sees it on demand.
  const first = new FakeAudio();
  const created: FakeAudio[] = [];
  const engine = createStreamEngine({
    createAudio: () => {
      const audio = created.length === 0 ? first : new FakeAudio();
      created.push(audio);
      return audio as unknown as HTMLAudioElement;
    },
    random,
  });
  return {
    engine,
    created,
    audio: first,
    status: () => engine.getSnapshot().status,
  };
}

async function playing() {
  const context = setup();
  context.engine.play();
  context.audio.emit("playing");
  await context.audio.flow(1);
  return context;
}

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
/** Expected delay before retry number `index` (0-based) with no jitter reduction. */
const backoff = (index: number) => Math.min(1_000 * 2 ** index, 30_000);
const goOnline = (value: boolean) => {
  online = value;
  window.dispatchEvent(new Event(value ? "online" : "offline"));
};
const setVisibility = (value: DocumentVisibilityState) => {
  visibility = value;
  document.dispatchEvent(new Event("visibilitychange"));
};
const rejection = (name: string) => () =>
  Promise.reject(new DOMException("nope", name));

beforeEach(() => {
  vi.useFakeTimers();
  online = true;
  visibility = "visible";
  vi.spyOn(navigator, "onLine", "get").mockImplementation(() => online);
  vi.spyOn(document, "visibilityState", "get").mockImplementation(
    () => visibility,
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("start", () => {
  it("creates nothing until play, then connects straight to the station", () => {
    const context = setup();
    expect(context.created).toHaveLength(0);
    context.engine.setOutput(0.3, true);
    context.engine.play();
    expect(context.status()).toBe("loading");
    expect(context.audio.sources).toHaveLength(1);
    expect(context.audio.src.startsWith(`${DIRECT_STREAM_URL}?t=`)).toBe(true);
    expect(context.audio.play).toHaveBeenCalledTimes(1);
    expect(context.audio.volume).toBe(0.3);
    expect(context.audio.muted).toBe(true);
    expect(context.audio.crossOrigin).toBeNull();
    context.engine.setOutput(0.6, false);
    expect(context.audio.volume).toBe(0.6);
  });

  it("does not restart healthy audio when play is called again", async () => {
    const { engine, audio, status } = await playing();
    engine.play();
    expect(audio.sources).toHaveLength(1);
    expect(status()).toBe("playing");
  });

  it("tolerates a slow start of several seconds", async () => {
    const { engine, audio, status } = setup();
    engine.play();
    await wait(1_100);
    audio.emit("waiting");
    audio.emit("stalled");
    await wait(12_900);
    expect(audio.sources).toHaveLength(1);
    expect(status()).toBe("loading");
    audio.emit("playing");
    expect(status()).toBe("playing");
  });

  it("gives up on a first connection after about 15 s", async () => {
    const { engine, audio, status } = setup();
    engine.play();
    await wait(16_000);
    expect(status()).toBe("reconnecting");
    await wait(1_000);
    expect(audio.sources).toHaveLength(2);
  });
});

describe("stalls", () => {
  it("keeps the source through a short stall", async () => {
    const { audio, status } = await playing();
    audio.emit("stalled");
    audio.emit("waiting");
    expect(status()).toBe("buffering");
    await wait(7_000);
    await audio.flow(2);
    expect(status()).toBe("playing");
    await audio.flow(30);
    expect(audio.sources).toHaveLength(1);
  });

  it("never interrupts audio that keeps progressing after stalled", async () => {
    const { audio, status } = await playing();
    audio.emit("stalled");
    await audio.flow(30);
    expect(audio.sources).toHaveLength(1);
    expect(status()).toBe("playing");
  });

  it("reconnects after about 10 s without progress", async () => {
    const { audio, status } = await playing();
    audio.emit("stalled");
    await wait(8_000);
    expect(audio.sources).toHaveLength(1);
    await wait(3_000);
    expect(status()).toBe("reconnecting");
    await wait(1_000);
    expect(audio.sources).toHaveLength(2);
    expect(audio.src.startsWith(DIRECT_STREAM_URL)).toBe(true);
    expect(audio.play).toHaveBeenCalledTimes(2);
  });

  it("cancels the pending retry if the old source resumes by itself", async () => {
    const live = await playing();
    await wait(10_000);
    expect(live.status()).toBe("reconnecting");
    live.audio.currentTime += 0.5;
    live.audio.emit("timeupdate");
    expect(live.status()).toBe("playing");
    await live.audio.flow(5);
    expect(live.audio.sources).toHaveLength(1);
  });

  it("judges elapsed time by the clock when timers were throttled", async () => {
    const { audio, status } = await playing();
    vi.setSystemTime(Date.now() + 60_000);
    audio.emit("stalled");
    expect(status()).toBe("reconnecting");
  });

  it("keeps progressing audio after a long throttled gap", async () => {
    const { audio, status } = await playing();
    vi.setSystemTime(Date.now() + 60_000);
    audio.currentTime += 60;
    audio.emit("stalled");
    expect(status()).toBe("playing");
    expect(audio.sources).toHaveLength(1);
  });
});

describe("drops and retries", () => {
  it.each(["ended", "error"])("reconnects on %s", async (type) => {
    const { audio, status } = await playing();
    if (type === "ended") {
      audio.ended = true;
      audio.paused = true;
      audio.emit("pause");
    }
    audio.emit(type);
    expect(status()).toBe("reconnecting");
    await wait(1_000);
    expect(audio.sources).toHaveLength(2);
    audio.emit("playing");
    expect(status()).toBe("playing");
  });

  it("keeps retrying past 20 failures with a capped delay", async () => {
    const { engine, audio, status } = setup();
    engine.play();
    for (let i = 0; i < 25; i += 1) {
      audio.emit("error");
      audio.emit("error");
      expect(status()).toBe("reconnecting");
      const before = audio.sources.length;
      await wait(backoff(i));
      expect(audio.sources.length).toBe(before + 1);
    }
  });

  it("backs off exponentially up to 30 s", async () => {
    const { engine, audio } = setup();
    engine.play();
    for (const delay of [1, 2, 4, 8, 16, 30, 30]) {
      const before = audio.sources.length;
      audio.emit("error");
      await wait(delay * 1000 - 1);
      expect(audio.sources.length).toBe(before);
      await wait(1);
      expect(audio.sources.length).toBe(before + 1);
    }
  });

  it("jitters the delay down to half", async () => {
    const { engine, audio } = setup(() => 0);
    engine.play();
    audio.emit("error");
    await wait(499);
    expect(audio.sources).toHaveLength(1);
    await wait(1);
    expect(audio.sources).toHaveLength(2);
  });

  it("starts the backoff over after stable playback", async () => {
    const { engine, audio } = setup();
    engine.play();
    for (let i = 0; i < 4; i += 1) {
      audio.emit("error");
      await wait(backoff(i));
    }
    audio.emit("playing");
    await audio.flow(15);
    const before = audio.sources.length;
    audio.emit("error");
    await wait(1_000);
    expect(audio.sources.length).toBe(before + 1);
  });

  it("goes direct, direct, proxy, then alternates; a fresh play is direct", async () => {
    const { engine, audio } = setup();
    engine.play();
    for (let i = 0; i < 5; i += 1) {
      audio.emit("error");
      await wait(backoff(i));
    }
    const kinds = () =>
      audio.sources.map((url) =>
        url.startsWith(`${PROXY_STREAM_URL}?t=`) ? "proxy" : "direct",
      );
    expect(kinds()).toEqual([
      "direct",
      "direct",
      "proxy",
      "direct",
      "proxy",
      "direct",
    ]);
    engine.pause();
    engine.play();
    expect(audio.src.startsWith(DIRECT_STREAM_URL)).toBe(true);
  });

  it("stays on a working proxy when it drops", async () => {
    const { engine, audio } = setup();
    engine.play();
    for (let i = 0; i < 2; i += 1) {
      audio.emit("error");
      await wait(backoff(i));
    }
    audio.emit("playing");
    await audio.flow(15);
    audio.emit("ended");
    await wait(1_000);
    expect(audio.src.startsWith(PROXY_STREAM_URL)).toBe(true);
  });
});

describe("user pause", () => {
  async function expectSilent(context: ReturnType<typeof setup>) {
    const { audio, status } = context;
    const sources = audio.sources.length;
    expect(status()).toBe("paused");
    expect(audio.src).toBe("");
    expect(audio.loads).toBeGreaterThan(0);
    for (const type of ["pause", "emptied", "error", "stalled", "waiting"]) {
      audio.emit(type);
    }
    goOnline(true);
    setVisibility("visible");
    await wait(120_000);
    expect(status()).toBe("paused");
    expect(audio.sources).toHaveLength(sources);
    expect(vi.getTimerCount()).toBe(0);
  }

  it("cancels while connecting, ignoring the late rejection", async () => {
    const context = setup();
    let reject: (reason: unknown) => void = () => {};
    context.engine.play();
    context.audio.playResult = () =>
      new Promise<void>((_, no) => {
        reject = no;
      });
    context.engine.pause();
    context.engine.play();
    context.engine.pause();
    reject(new Error("late"));
    await expectSilent(context);
  });

  it("cancels while buffering", async () => {
    const context = await playing();
    context.audio.emit("waiting");
    context.engine.pause();
    await expectSilent(context);
  });

  it("cancels while reconnecting", async () => {
    const context = await playing();
    context.audio.emit("error");
    context.engine.pause();
    await expectSilent(context);
  });

  it("resumes on a fresh source at the live edge", async () => {
    const { engine, audio } = await playing();
    const first = audio.src;
    engine.pause();
    await wait(5_000);
    engine.play();
    expect(audio.src).not.toBe(first);
    expect(audio.src.startsWith(DIRECT_STREAM_URL)).toBe(true);
  });
});

describe("play() rejection", () => {
  it("ignores AbortError", async () => {
    const { engine, audio, status } = setup();
    engine.play();
    audio.emit("error");
    audio.playResult = rejection("AbortError");
    await wait(1_000);
    expect(audio.sources).toHaveLength(2);
    expect(status()).toBe("reconnecting");
    await wait(10_000);
    expect(audio.sources).toHaveLength(2);
  });

  it("returns to a tappable paused state on NotAllowedError without retrying", async () => {
    const context = setup();
    context.engine.play();
    context.audio.playResult = rejection("NotAllowedError");
    context.audio.emit("error");
    await wait(1_000);
    expect(context.engine.getSnapshot()).toEqual({
      status: "paused",
      blocked: true,
    });
    await wait(120_000);
    expect(context.audio.sources).toHaveLength(2);
    expect(vi.getTimerCount()).toBe(0);
    context.audio.playResult = () => Promise.resolve();
    context.engine.play();
    expect(context.engine.getSnapshot()).toEqual({
      status: "loading",
      blocked: false,
    });
  });

  it("treats any other rejection as a failed attempt", async () => {
    const context = setup();
    context.engine.play();
    context.audio.playResult = rejection("NotSupportedError");
    context.audio.emit("error");
    await wait(1_000);
    expect(context.status()).toBe("reconnecting");
    context.audio.playResult = () => Promise.resolve();
    await wait(2_000);
    expect(context.audio.sources).toHaveLength(3);
  });
});

describe("external pause and resume", () => {
  it("shows paused, releases the connection and does not fight", async () => {
    const { audio, status } = await playing();
    audio.paused = true;
    audio.emit("pause");
    expect(status()).toBe("paused");
    expect(audio.src).toBe("");
    await wait(60_000);
    expect(audio.sources).toHaveLength(1);
    expect(audio.play).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("ignores the queued pause event of its own source swap", async () => {
    const { audio, status } = await playing();
    audio.emit("error");
    await wait(1_000);
    audio.emit("pause");
    expect(status()).toBe("reconnecting");
  });

  it("joins live when the system resumes the element", async () => {
    const { audio, status } = await playing();
    audio.paused = true;
    audio.emit("pause");
    audio.paused = false;
    audio.emit("play");
    expect(status()).toBe("loading");
    expect(audio.sources).toHaveLength(2);
  });
});

describe("network and visibility", () => {
  it("leaves healthy audio alone on online and visible", async () => {
    const { audio, status } = await playing();
    goOnline(false);
    expect(status()).toBe("playing");
    await audio.flow(3);
    goOnline(true);
    setVisibility("hidden");
    await audio.flow(3);
    setVisibility("visible");
    expect(audio.sources).toHaveLength(1);
    expect(status()).toBe("playing");
  });

  it.each([
    ["online", () => goOnline(true)],
    ["visible", () => setVisibility("visible")],
  ])("retries immediately on %s while broken", async (_name, trigger) => {
    const { engine, audio } = setup();
    engine.play();
    for (let i = 0; i < 6; i += 1) {
      audio.emit("error");
      await wait(backoff(i));
    }
    audio.emit("error");
    const before = audio.sources.length;
    trigger();
    expect(audio.sources).toHaveLength(before + 1);
  });

  it("retries a long-buffering connection immediately on online", async () => {
    const { audio } = await playing();
    await wait(5_000);
    goOnline(true);
    expect(audio.sources).toHaveLength(2);
  });

  it("shows offline, keeps a slow retry and recovers on online", async () => {
    const { audio, status } = await playing();
    goOnline(false);
    audio.emit("error");
    expect(status()).toBe("offline");
    await wait(29_000);
    expect(audio.sources).toHaveLength(1);
    await wait(1_000);
    expect(audio.sources).toHaveLength(2);
    expect(status()).toBe("offline");
    audio.emit("error");
    goOnline(true);
    expect(audio.sources).toHaveLength(3);
    expect(status()).toBe("reconnecting");
  });

  it("plays even when onLine wrongly says false", () => {
    online = false;
    const { engine, audio, status } = setup();
    engine.play();
    expect(audio.play).toHaveBeenCalledTimes(1);
    expect(status()).toBe("offline");
    audio.emit("playing");
    expect(status()).toBe("playing");
  });
});

describe("destroy", () => {
  it("leaves no timers or listeners and stays reusable", async () => {
    const counts = new Map<string, number>();
    for (const [name, target] of [
      ["window", window],
      ["document", document],
      ["audio", FakeAudio.prototype],
    ] as [string, EventTarget][]) {
      const add = target.addEventListener;
      const remove = target.removeEventListener;
      vi.spyOn(target, "addEventListener").mockImplementation(function (
        this: EventTarget,
        ...args: Parameters<EventTarget["addEventListener"]>
      ) {
        counts.set(name, (counts.get(name) ?? 0) + 1);
        add.apply(this, args);
      });
      vi.spyOn(target, "removeEventListener").mockImplementation(function (
        this: EventTarget,
        ...args: Parameters<EventTarget["removeEventListener"]>
      ) {
        counts.set(name, (counts.get(name) ?? 0) - 1);
        remove.apply(this, args);
      });
    }
    const context = await playing();
    context.audio.emit("error");
    expect(counts.get("window")).toBeGreaterThan(0);
    context.engine.destroy();
    expect(Object.fromEntries(counts)).toEqual({ window: 0, document: 0, audio: 0 });
    expect(vi.getTimerCount()).toBe(0);
    expect(context.audio.src).toBe("");
    expect(context.status()).toBe("idle");
    context.engine.play();
    expect(context.created).toHaveLength(2);
    expect(context.status()).toBe("loading");
  });

  it("notifies subscribers until they unsubscribe", () => {
    const { engine } = setup();
    const listener = vi.fn();
    const unsubscribe = engine.subscribe(listener);
    engine.play();
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    engine.pause();
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
