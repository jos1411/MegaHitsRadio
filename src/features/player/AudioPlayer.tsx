"use client";

import { useEffect } from "react";

import type { NowPlayingData } from "@/lib/types";

import {
  bindMediaActions,
  setMediaMetadata,
  setMediaPlaybackState,
} from "./media-session";
import { usePlayer } from "./PlayerContext";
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

  const statusLabel =
    status === "reconnecting"
      ? "Reconectando…"
      : status === "offline"
        ? "Sin conexión. Reintentando…"
        : status === "loading"
          ? "Conectando…"
          : status === "buffering"
            ? "Cargando audio…"
            : blocked
              ? "Tocá para escuchar"
              : null;

  return (
    <div className="retro-audio-controls flex min-w-0 items-center gap-2 sm:gap-4">
      <button
        type="button"
        onClick={toggle}
        aria-label={isConnecting ? "Cancelar conexión" : isPlaying ? "Pausar" : "Escuchar en vivo"}
        aria-busy={isBusy}
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition duration-150 hover:scale-[1.03] active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${secondary ? 'border border-divider bg-surface text-foreground hover:border-foreground' : 'bg-foreground text-background hover:bg-foreground/90'}`}
      >
        {isActive ? (
          <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            className="h-6 w-6"
            aria-hidden="true"
          >
            <path d="M6 5h4v14H6zM14 5h4v14h-4z" />
          </svg>
        ) : (
          <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            className="h-6 w-6"
            aria-hidden="true"
          >
            <path d="M8 5v14l11-7z" />
          </svg>
        )}
      </button>

      {statusLabel && (
        <p className="sr-only" role="status">
          {statusLabel}
        </p>
      )}

      <div className="ml-auto">
        <VolumeSlider />
      </div>
    </div>
  );
}
