"use client";

import { useEffect } from "react";

import type { NowPlayingData } from "@/lib/types";

import {
  bindMediaActions,
  setMediaMetadata,
  setMediaPlaybackState,
} from "./media-session";
import { usePlayer } from "./PlayerContext";
import { playerMessage } from "./PlayerStatus";
import { VolumeSlider } from "./VolumeSlider";

interface AudioPlayerProps {
  nowPlaying?: NowPlayingData | null;
  secondary?: boolean;
}

export function AudioPlayer({ nowPlaying = null, secondary = false }: AudioPlayerProps) {
  const { state, playStream, pauseStream } = usePlayer();

  const { status, blocked } = state;
  const isPlaying = status === "playing" || status === "buffering";
  const isConnecting =
    status === "loading" || status === "reconnecting" || status === "offline";
  const isBusy = isConnecting || status === "buffering";
  const message = playerMessage(status, blocked);
  const isActive = isPlaying || isConnecting;

  // Media Session: OS-level metadata, controls and state.
  useEffect(
    () => bindMediaActions({ play: playStream, pause: pauseStream }),
    [playStream, pauseStream],
  );

  useEffect(() => {
    if (nowPlaying) setMediaMetadata(nowPlaying.track);
  }, [nowPlaying]);

  useEffect(() => {
    setMediaPlaybackState(status);
  }, [status]);

  const toggle = () => {
    if (isActive) {
      pauseStream();
    } else {
      playStream();
    }
  };

  return (
    <div className="retro-audio-controls flex shrink-0 items-center gap-2 sm:gap-4">
      <button
        type="button"
        onClick={toggle}
        aria-label={isConnecting ? "Cancelar conexión" : isPlaying ? "Pausar" : "Escuchar en vivo"}
        aria-busy={isBusy}
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-transform duration-150 ease-out active:scale-95 ${secondary ? 'border border-control bg-surface text-foreground hover:border-foreground' : 'bg-foreground text-background'}`}
      >
        <svg key={String(isActive)} viewBox="0 0 24 24" fill="currentColor" className="mh-pop h-6 w-6" aria-hidden="true">
          {isActive ? <path d="M6 5h4v14H6zM14 5h4v14h-4z" /> : <path d="M8 5v14l11-7z" />}
        </svg>
      </button>

      {/* Persistent live region: screen readers miss one that appears with its text. */}
      <p className="sr-only" role="status">{message?.full}</p>

      <VolumeSlider />
    </div>
  );
}
