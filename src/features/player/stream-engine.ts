/**
 * Framework-free live stream controller. It is the single owner of the audio
 * element, the playback intent, the attempt counter, the watchdog and the retry
 * timer; UI code only sends commands and reads snapshots.
 */
export const DIRECT_STREAM_URL =
  "https://radio.megahitsdiscomovil.com/listen/megahitsradio/radio.mp3";
export const PROXY_STREAM_URL = "/api/stream";

/** Longest a connection that already played may go without progress. */
const STALL_GRACE_MS = 10_000;
/** Longer allowance for a connection that has not played yet. */
const CONNECT_GRACE_MS = 15_000;
const WATCHDOG_MS = 1_000;
/** `online`/visible leave an attempt alone if it moved (or began) this recently. */
const RESUME_SETTLE_MS = 3_000;
const INITIAL_RETRY_MS = 1_000;
const MAX_RETRY_MS = 30_000;
/** Playback must last this long before the backoff starts over. */
const STABLE_MS = 10_000;
const DIRECT_ATTEMPTS = 2;

export type PlayerStatus =
  | "idle"
  | "loading"
  | "playing"
  | "buffering"
  | "reconnecting"
  | "offline"
  | "paused";

export interface EngineSnapshot {
  status: PlayerStatus;
  /** The browser refused to start audio; the listener has to tap again. */
  blocked: boolean;
}

export interface StreamEngineOptions {
  createAudio?: () => HTMLAudioElement;
  random?: () => number;
}

type Source = "direct" | "proxy";

interface Attempt {
  source: Source;
  /** Time of the first progress, or null while still connecting. */
  establishedAt: number | null;
  lastTime: number;
  lastProgressAt: number;
  /** Set while a retry is pending; null while the attempt is alive. */
  retryAt: number | null;
}

const ELEMENT_EVENTS = [
  "playing",
  "timeupdate",
  "stalled",
  "waiting",
  "ended",
  "error",
  "pause",
  "play",
] as const;

export function createStreamEngine({
  createAudio = () => new Audio(),
  random = Math.random,
}: StreamEngineOptions = {}) {
  let audio: HTMLAudioElement | null = null;
  let snapshot: EngineSnapshot = { status: "idle", blocked: false };
  const subscribers = new Set<() => void>();
  let volume = 1;
  let muted = false;
  let wanted = false;
  let attemptId = 0;
  let attempt: Attempt | null = null;
  let source: Source = "direct";
  let directFailures = 0;
  let retries = 0;
  let watchdog: ReturnType<typeof setInterval> | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  function publish(status: PlayerStatus, blocked = false) {
    if (snapshot.status === status && snapshot.blocked === blocked) return;
    snapshot = { status, blocked };
    subscribers.forEach((listener) => listener());
  }

  const isOffline = () => navigator.onLine === false;

  function clearRetry() {
    if (retryTimer !== null) clearTimeout(retryTimer);
    retryTimer = null;
  }

  function startAttempt(status: "loading" | "reconnecting") {
    clearRetry();
    const element = ensureAudio();
    const id = ++attemptId;
    const base = source === "direct" ? DIRECT_STREAM_URL : PROXY_STREAM_URL;
    element.src = `${base}?t=${Date.now()}`;
    attempt = {
      source,
      establishedAt: null,
      lastTime: element.currentTime,
      lastProgressAt: Date.now(),
      retryAt: null,
    };
    publish(isOffline() ? "offline" : status);

    let started: Promise<void> | undefined;
    try {
      started = element.play();
    } catch (error) {
      started = Promise.reject(error);
    }
    Promise.resolve(started).catch((error: unknown) => {
      if (id !== attemptId || !wanted) return;
      const name = (error as { name?: string } | null)?.name;
      if (name === "AbortError") return;
      if (name === "NotAllowedError") stop("paused", true);
      else fail();
    });
  }

  function markProgress() {
    if (!attempt) return;
    const now = Date.now();
    attempt.establishedAt ??= now;
    attempt.lastProgressAt = now;
    attempt.retryAt = null;
    clearRetry();
    if (now - attempt.establishedAt >= STABLE_MS) retries = 0;
    if (attempt.source === "direct") directFailures = 0;
    publish("playing");
  }

  /** Records media time and reports whether it advanced since the last look. */
  function observe(): boolean {
    if (!wanted || !attempt || !audio) return false;
    const time = audio.currentTime;
    const advanced = time > attempt.lastTime;
    attempt.lastTime = time;
    if (advanced) markProgress();
    return advanced;
  }

  /** Judged on the clock, so throttled or late timers reach the same verdict. */
  function evaluate() {
    if (!wanted || !attempt || observe()) return;
    const now = Date.now();
    if (attempt.retryAt !== null) {
      if (now >= attempt.retryAt) startAttempt("reconnecting");
      return;
    }
    const grace =
      attempt.establishedAt === null ? CONNECT_GRACE_MS : STALL_GRACE_MS;
    if (now - attempt.lastProgressAt >= grace) fail();
  }

  function fail() {
    if (!wanted || !attempt || attempt.retryAt !== null) return;
    // A connection that had played retries the same source first.
    if (attempt.establishedAt === null) {
      if (attempt.source === "direct") {
        directFailures += 1;
        source = directFailures < DIRECT_ATTEMPTS ? "direct" : "proxy";
      } else {
        source = "direct";
      }
    }
    const offline = isOffline();
    const ceiling = Math.min(INITIAL_RETRY_MS * 2 ** retries, MAX_RETRY_MS);
    // onLine can be wrong, so keep trying slowly even while it says offline.
    const delay = offline
      ? MAX_RETRY_MS
      : Math.round(ceiling * (0.5 + random() * 0.5));
    retries += 1;
    attempt.retryAt = Date.now() + delay;
    retryTimer = setTimeout(() => startAttempt("reconnecting"), delay);
    publish(offline ? "offline" : "reconnecting");
  }

  /** The network or the page came back: skip the wait unless audio is moving. */
  function recover() {
    if (!wanted || !attempt || observe()) return;
    const pending = attempt.retryAt !== null;
    const connected = attempt.establishedAt !== null;
    const status = pending || connected ? "reconnecting" : "loading";
    if (pending || Date.now() - attempt.lastProgressAt >= RESUME_SETTLE_MS) {
      retries = 0;
      startAttempt(status);
    } else if (snapshot.status === "offline") {
      publish(status);
    }
  }

  function onOnline() {
    recover();
  }

  function onOffline() {
    if (!attempt) return;
    if (attempt.retryAt !== null || attempt.establishedAt === null) {
      publish("offline");
    }
  }

  function onVisibility() {
    if (document.visibilityState === "visible") recover();
  }

  function onElementEvent(event: Event) {
    const element = audio;
    if (!element) return;
    switch (event.type) {
      case "playing":
        if (wanted) markProgress();
        break;
      case "timeupdate":
      case "stalled":
        evaluate();
        break;
      case "waiting":
        evaluate();
        if (snapshot.status === "playing") publish("buffering");
        break;
      case "ended":
      case "error":
        fail();
        break;
      case "pause":
        // Our own pause clears `wanted`; a source swap has already called
        // play() again; end of stream and media errors are drops, not pauses.
        if (wanted && element.paused && !element.ended && !element.error) {
          stop("paused");
        }
        break;
      case "play":
        // The system resumed the element after an outside pause.
        if (!wanted && snapshot.status === "paused" && !element.paused) play();
        break;
    }
  }

  function ensureAudio(): HTMLAudioElement {
    if (audio) return audio;
    // No crossorigin: the station is played as plain media.
    const element = createAudio();
    element.preload = "none";
    element.volume = volume;
    element.muted = muted;
    ELEMENT_EVENTS.forEach((type) =>
      element.addEventListener(type, onElementEvent),
    );
    audio = element;
    return element;
  }

  /** Drops the connection so nothing keeps downloading. */
  function release() {
    if (!audio) return;
    audio.pause();
    audio.removeAttribute("src");
    try {
      audio.load();
    } catch {
      // Not implemented by every environment; the source is already gone.
    }
  }

  function stop(status: "idle" | "paused", blocked = false) {
    wanted = false;
    attemptId += 1;
    attempt = null;
    clearRetry();
    if (watchdog !== null) clearInterval(watchdog);
    watchdog = null;
    window.removeEventListener("online", onOnline);
    window.removeEventListener("offline", onOffline);
    document.removeEventListener("visibilitychange", onVisibility);
    release();
    publish(status, blocked);
  }

  /** Starts listening at the live edge; a no-op while audio is already on its way. */
  function play() {
    if (wanted) {
      if (attempt && attempt.retryAt !== null) {
        retries = 0;
        startAttempt("reconnecting");
      }
      return;
    }
    wanted = true;
    source = "direct";
    directFailures = 0;
    retries = 0;
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisibility);
    watchdog = setInterval(evaluate, WATCHDOG_MS);
    startAttempt("loading");
  }

  return {
    play,
    pause: () => stop("paused"),
    /** Releases everything. A later play() starts from scratch. */
    destroy() {
      stop("idle");
      const element = audio;
      if (!element) return;
      ELEMENT_EVENTS.forEach((type) =>
        element.removeEventListener(type, onElementEvent),
      );
      audio = null;
    },
    subscribe(listener: () => void) {
      subscribers.add(listener);
      return () => {
        subscribers.delete(listener);
      };
    },
    getSnapshot: () => snapshot,
    setOutput(nextVolume: number, nextMuted: boolean) {
      volume = nextVolume;
      muted = nextMuted;
      if (audio) {
        audio.volume = volume;
        audio.muted = muted;
      }
    },
    getAudio: () => audio,
  };
}

export type StreamEngine = ReturnType<typeof createStreamEngine>;
