import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AudioPlayer } from "@/features/player/AudioPlayer";
import { PlayerProvider, usePlayer } from "@/features/player/PlayerContext";
import { ListenButton } from "@/features/site/ListenButton";
import type { NowPlayingData } from "@/lib/types";

beforeEach(() => {
  Object.defineProperty(window.HTMLMediaElement.prototype, "play", {
    configurable: true, writable: true, value: vi.fn().mockResolvedValue(undefined),
  });
  Object.defineProperty(window.HTMLMediaElement.prototype, "pause", {
    configurable: true, writable: true, value: vi.fn(),
  });
  Object.defineProperty(window.HTMLMediaElement.prototype, "load", {
    configurable: true, writable: true, value: vi.fn(),
  });
  window.localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "mediaSession");
  vi.restoreAllMocks();
});

describe("AudioPlayer", () => {
  it("starts idle (no autoplay), plays on click, and toggles to paused", async () => {
    render(<PlayerProvider><AudioPlayer /></PlayerProvider>);
    const control = () => screen.getAllByRole("button")[0];
    expect(control()).toBeInTheDocument();
    fireEvent.click(control());
    await waitFor(() => expect(control().getAttribute("aria-label")).not.toMatch(/Escuchar|Play/));
    fireEvent.click(control());
    expect(control().getAttribute("aria-label")).toMatch(/Escuchar|Play/);
  });

  it("returns to a tappable state, without retrying, when autoplay is not allowed", async () => {
    const play = vi.fn().mockRejectedValue(new DOMException("blocked", "NotAllowedError"));
    Object.defineProperty(window.HTMLMediaElement.prototype, "play", {
      configurable: true, writable: true, value: play,
    });
    render(<PlayerProvider><AudioPlayer /></PlayerProvider>);
    fireEvent.click(screen.getAllByRole("button")[0]);
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Tocá para escuchar"));
    expect(screen.getAllByRole("button")[0]).toBeEnabled();
    expect(screen.getAllByRole("button")[0]).toHaveAccessibleName("Escuchar en vivo");
    fireEvent.click(screen.getAllByRole("button")[0]);
    expect(play).toHaveBeenCalledTimes(2);
  });

  it("labels the reconnecting and offline states in Spanish", async () => {
    vi.useFakeTimers();
    const { audio } = renderWithHarness(<><AudioPlayer /><ListenButton /></>);
    emit(audio(), "error");
    expect(screen.getByRole("status")).toHaveTextContent("Reconectando…");
    expect(screen.getByRole("button", { name: "Cancelar conexión" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeInTheDocument();
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    emit(window, "offline");
    expect(screen.getByRole("status")).toHaveTextContent("Sin internet. Volvemos apenas haya conexión.");
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.getAllByRole("button", { name: "Escuchar en vivo" })).toHaveLength(2);
  });
});

function emit(target: EventTarget, type: string) {
  act(() => {
    target.dispatchEvent(new Event(type));
  });
}

/** Renders children next to a harness, starts playback and returns the engine-owned element. */
function renderWithHarness(children: React.ReactNode = null, strict = false) {
  const probe: { audioRef?: { current: HTMLAudioElement | null } } = {};
  const capture = (ref: { current: HTMLAudioElement | null }) => { probe.audioRef = ref; };
  function Probe() {
    const context = usePlayer();
    capture(context.audioRef);
    return <>
      <button onClick={context.playStream}>probe-play</button>
      <span data-testid="status">{context.state.status}</span>
    </>;
  }
  const tree = <PlayerProvider><Probe />{children}</PlayerProvider>;
  const view = render(strict ? <StrictMode>{tree}</StrictMode> : tree);
  fireEvent.click(screen.getByRole("button", { name: "probe-play" }));
  return { ...view, audio: () => probe.audioRef?.current as HTMLAudioElement };
}

const status = () => screen.getByTestId("status").textContent;

describe("player lifecycle", () => {
  it("works after the strict-mode double mount and cleans up on unmount", async () => {
    vi.useFakeTimers();
    const AudioSpy = vi.spyOn(window, "Audio");
    const play = vi.spyOn(window.HTMLMediaElement.prototype, "play");
    const { audio, unmount } = renderWithHarness(null, true);
    expect(AudioSpy).toHaveBeenCalledTimes(1);
    expect(play).toHaveBeenCalledTimes(1);
    const element = audio();
    emit(element, "playing");
    expect(status()).toBe("playing");
    emit(element, "ended");
    expect(status()).toBe("reconnecting");
    // jsdom delivers its `storage` event on a 0 ms timer; let it go first.
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(2); // watchdog and pending retry
    const remove = vi.spyOn(window, "removeEventListener");
    unmount();
    expect(remove.mock.calls.map(([type]) => type)).toEqual(expect.arrayContaining(["online", "offline"]));
    expect(vi.getTimerCount()).toBe(0);
    expect(element.getAttribute("src")).toBeNull();
    element.dispatchEvent(new Event("error"));
    await vi.advanceTimersByTimeAsync(60000);
    expect(play).toHaveBeenCalledTimes(1);
  });

  it("does not swap the source on a brief stalled event", async () => {
    vi.useFakeTimers();
    const play = vi.spyOn(window.HTMLMediaElement.prototype, "play");
    const { audio } = renderWithHarness();
    const source = audio().src;
    emit(audio(), "playing");
    emit(audio(), "stalled");
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(audio().src).toBe(source);
    expect(play).toHaveBeenCalledTimes(1);
    expect(status()).toBe("playing");
    await act(() => vi.advanceTimersByTimeAsync(7000));
    expect(status()).toBe("reconnecting");
  });

  it("never sets crossorigin and starts on the direct station URL", () => {
    const { audio } = renderWithHarness();
    expect(audio().src).toMatch(/^https:\/\/radio\.megahitsdiscomovil\.com\/listen\/megahitsradio\/radio\.mp3\?t=\d+$/);
    expect(audio().hasAttribute("crossorigin")).toBe(false);
  });
});

function stubMediaSession(unsupported: string[] = []) {
  const handlers = new Map<string, (() => void) | null>();
  const mediaSession = {
    metadata: null as null | { title: string; artist?: string; artwork: unknown[] },
    playbackState: "none",
    setActionHandler: vi.fn((action: string, handler: (() => void) | null) => {
      if (unsupported.includes(action)) throw new TypeError("unsupported");
      handlers.set(action, handler);
    }),
  };
  Object.defineProperty(navigator, "mediaSession", { configurable: true, value: mediaSession });
  vi.stubGlobal("MediaMetadata", class {
    constructor(init: object) { Object.assign(this, init); }
  });
  return { mediaSession, handlers };
}

const song: NowPlayingData = {
  track: { title: "Tema", artist: "Banda", artwork: "" },
  isLive: false, liveDJName: null, listeners: 1, elapsed: 0, duration: 1,
};

describe("Media Session", () => {
  it("publishes metadata, handlers and playbackState", () => {
    const { mediaSession, handlers } = stubMediaSession();
    const play = vi.spyOn(window.HTMLMediaElement.prototype, "play");
    const { audio, unmount } = renderWithHarness(<AudioPlayer nowPlaying={song} />);
    expect(mediaSession.metadata).toMatchObject({
      title: "Tema",
      artist: "Banda",
      artwork: [{ src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }],
    });
    expect(mediaSession.playbackState).toBe("playing");
    emit(audio(), "playing");
    act(() => handlers.get("play")?.());
    expect(play).toHaveBeenCalledTimes(1);
    act(() => handlers.get("pause")?.());
    expect(status()).toBe("paused");
    expect(mediaSession.playbackState).toBe("paused");
    act(() => handlers.get("play")?.());
    expect(play).toHaveBeenCalledTimes(2);
    expect(mediaSession.playbackState).toBe("playing");
    act(() => handlers.get("stop")?.());
    expect(status()).toBe("paused");
    unmount();
    expect([handlers.get("play"), handlers.get("pause"), handlers.get("stop")]).toEqual([null, null, null]);
    expect(mediaSession.playbackState).toBe("none");
  });

  it("does not claim a type or size for remote artwork", () => {
    const { mediaSession } = stubMediaSession();
    render(<PlayerProvider><AudioPlayer nowPlaying={{ ...song, track: { ...song.track, artwork: "https://example.test/a" } }} /></PlayerProvider>);
    expect(mediaSession.metadata?.artwork).toEqual([{ src: "https://example.test/a" }]);
    expect(mediaSession.playbackState).toBe("none");
  });

  it("tolerates unsupported actions and a missing MediaMetadata", () => {
    const { handlers } = stubMediaSession(["stop", "seekbackward"]);
    vi.stubGlobal("MediaMetadata", undefined);
    expect(() => renderWithHarness(<AudioPlayer nowPlaying={song} />)).not.toThrow();
    expect(handlers.get("play")).toBeTypeOf("function");
    expect(handlers.get("pause")).toBeTypeOf("function");
  });
});

function VolumeHarness() {
  const { state, dispatch, audioRef, playStream, pauseStream } = usePlayer();
  return <div>
    <button onClick={() => dispatch({ type: "SET_VOLUME", volume: 0.25 })}>set</button>
    <button onClick={playStream}>play</button>
    <button onClick={pauseStream}>pause</button>
    <button onClick={() => audioRef.current?.dispatchEvent(new Event("stalled"))}>stalled</button>
    <button onClick={() => audioRef.current?.dispatchEvent(new Event("waiting"))}>waiting</button>
    <button onClick={() => audioRef.current?.dispatchEvent(new Event("playing"))}>playing</button>
    <span data-testid="volume">{state.volume}</span>
    <span data-testid="audio-volume">{audioRef.current?.volume ?? "none"}</span>
  </div>;
}

describe("PlayerContext", () => {
  it("persists volume to localStorage", () => {
    render(<PlayerProvider><VolumeHarness /></PlayerProvider>);
    fireEvent.click(screen.getByRole("button", { name: "set" }));
    expect(screen.getByTestId("volume")).toHaveTextContent("0.25");
    expect(window.localStorage.getItem("lment:volume")).toBe("0.25");
  });

  it("rehydrates saved volume and leaves the stream idle until user action", () => {
    window.localStorage.setItem("lment:volume", "0.35");
    const play = vi.spyOn(window.HTMLMediaElement.prototype, "play");
    render(<PlayerProvider><VolumeHarness /></PlayerProvider>);
    expect(screen.getByTestId("volume")).toHaveTextContent("0.35");
    expect(play).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "play" }));
    expect(screen.getByTestId("audio-volume")).toHaveTextContent("0.35");
  });

  it.each(["not-a-number", "2", "-0.1"]) ("ignores invalid persisted volume %s", (saved) => {
    window.localStorage.setItem("lment:volume", saved);
    render(<PlayerProvider><VolumeHarness /></PlayerProvider>);
    expect(screen.getByTestId("volume")).toHaveTextContent("0.8");
  });

  it("tolerates unavailable storage", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("unavailable"); });
    expect(() => render(<PlayerProvider><VolumeHarness /></PlayerProvider>)).not.toThrow();
    expect(screen.getByTestId("volume")).toHaveTextContent("0.8");
  });
});
