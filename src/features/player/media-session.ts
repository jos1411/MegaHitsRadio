/** Feature-detected wrappers around the Media Session API (lock screen, headsets). */
import type { NowPlayingData } from "@/lib/types";

import type { PlayerStatus } from "./stream-engine";

const FALLBACK_ARTWORK = {
  src: "/icons/icon-512.png",
  sizes: "512x512",
  type: "image/png",
};

function getSession(): MediaSession | null {
  if (typeof navigator === "undefined") return null;
  return navigator.mediaSession ?? null;
}

function setHandler(
  session: MediaSession,
  action: MediaSessionAction,
  handler: MediaSessionActionHandler | null,
) {
  try {
    session.setActionHandler(action, handler);
  } catch {
    // Browsers throw for actions they do not support.
  }
}

export function setMediaMetadata(track: NowPlayingData["track"]) {
  const session = getSession();
  if (!session || typeof MediaMetadata !== "function") return;
  session.metadata = new MediaMetadata({
    title: track.title,
    artist: track.artist,
    // The size and type of remote art are unknown, so none are claimed.
    artwork: track.artwork ? [{ src: track.artwork }] : [FALLBACK_ARTWORK],
  });
}

export function setMediaPlaybackState(status: PlayerStatus) {
  const session = getSession();
  if (!session) return;
  session.playbackState =
    status === "idle" ? "none" : status === "paused" ? "paused" : "playing";
}

export function bindMediaActions(actions: {
  play: () => void;
  pause: () => void;
}): () => void {
  const session = getSession();
  if (!session) return () => {};
  setHandler(session, "play", () => actions.play());
  setHandler(session, "pause", () => actions.pause());
  setHandler(session, "stop", () => actions.pause());
  // Radio is live — seeking is not supported.
  setHandler(session, "seekbackward", null);
  setHandler(session, "seekforward", null);
  return () => {
    setHandler(session, "play", null);
    setHandler(session, "pause", null);
    setHandler(session, "stop", null);
    session.playbackState = "none";
  };
}
