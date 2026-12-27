"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  useSyncExternalStore,
  type Dispatch,
  type ReactNode,
} from "react";

import {
  createStreamEngine,
  type EngineSnapshot,
  type PlayerStatus,
} from "./stream-engine";

export type { PlayerStatus };

export interface PlayerState {
  status: PlayerStatus;
  volume: number;
  muted: boolean;
  isLive: boolean;
  /** The browser refused to start audio; ask the listener to tap again. */
  blocked: boolean;
}

export type PlayerAction =
  | { type: "PLAY" }
  | { type: "PAUSE" }
  | { type: "TOGGLE" }
  | { type: "SET_VOLUME"; volume: number }
  | { type: "TOGGLE_MUTE" }
  | { type: "SET_LIVE"; isLive: boolean };

const VOLUME_KEY = "lment:volume";

/** Playback status belongs to the stream engine; only preferences live here. */
type Settings = Pick<PlayerState, "volume" | "muted" | "isLive">;

function readSavedVolume(): number {
  try {
    const saved = window.localStorage.getItem(VOLUME_KEY);
    if (saved === null || saved.trim() === "") return initialState.volume;
    const volume = Number(saved);
    return Number.isFinite(volume) && volume >= 0 && volume <= 1
      ? volume
      : initialState.volume;
  } catch {
    return initialState.volume;
  }
}

const initialState: Settings = {
  volume: 0.8,
  muted: false,
  isLive: false,
};

const serverSnapshot: EngineSnapshot = { status: "idle", blocked: false };

function reducer(state: Settings, action: PlayerAction): Settings {
  switch (action.type) {
    case "SET_VOLUME":
      return { ...state, volume: action.volume };
    case "TOGGLE_MUTE":
      return { ...state, muted: !state.muted };
    case "SET_LIVE":
      return { ...state, isLive: action.isLive };
    default:
      return state;
  }
}

export interface PlayerContextValue {
  state: PlayerState;
  audioRef: { current: HTMLAudioElement | null };
  playStream: () => void;
  pauseStream: () => void;
  dispatch: Dispatch<PlayerAction>;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [settings, update] = useReducer(reducer, initialState, (state) => ({
    ...state,
    volume: readSavedVolume(),
  }));
  const [engine] = useState(() => createStreamEngine());
  const { status, blocked } = useSyncExternalStore(
    engine.subscribe,
    engine.getSnapshot,
    () => serverSnapshot,
  );
  const [audioRef] = useState(() => ({
    get current() {
      return engine.getAudio();
    },
  }));

  const playStream = useCallback(() => engine.play(), [engine]);
  const pauseStream = useCallback(() => engine.pause(), [engine]);

  const dispatch = useCallback(
    (action: PlayerAction) => {
      if (action.type === "PLAY") engine.play();
      else if (action.type === "PAUSE") engine.pause();
      else if (action.type === "TOGGLE") {
        const current = engine.getSnapshot().status;
        if (current === "idle" || current === "paused") engine.play();
        else engine.pause();
      } else update(action);
    },
    [engine],
  );

  // destroy() is reversible, so the strict-mode double mount is harmless.
  useEffect(() => () => engine.destroy(), [engine]);

  useEffect(() => {
    engine.setOutput(settings.volume, settings.muted);
  }, [engine, settings.volume, settings.muted]);

  useEffect(() => {
    try {
      window.localStorage.setItem(VOLUME_KEY, String(settings.volume));
    } catch {
      // Storage can be disabled or unavailable; playback remains usable.
    }
  }, [settings.volume]);

  const value = useMemo<PlayerContextValue>(
    () => ({
      state: { ...settings, status, blocked },
      audioRef,
      playStream,
      pauseStream,
      dispatch,
    }),
    [settings, status, blocked, audioRef, playStream, pauseStream, dispatch],
  );

  return (
    <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>
  );
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) {
    throw new Error("usePlayer must be used within a PlayerProvider");
  }
  return ctx;
}
