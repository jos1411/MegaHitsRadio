"use client";

import { usePlayer } from "@/features/player/PlayerContext";

/** The state itself is written in the status line; the button only says what a tap does. */
export function ListenButton() {
  const { state, playStream, pauseStream } = usePlayer();
  const { status } = state;
  const isActive = status !== "idle" && status !== "paused";
  const isWaiting = status === "loading" || status === "reconnecting" || status === "offline";
  const label = isWaiting ? "Cancelar" : isActive ? "Pausar" : "Escuchar en vivo";

  return (
    <button
      type="button"
      onClick={() => (isActive ? pauseStream() : playStream())}
      aria-busy={isWaiting || status === "buffering"}
      className="inline-flex min-h-12 min-w-56 items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-bold text-background transition-transform duration-150 ease-out active:scale-[0.97]"
    >
      <svg key={String(isActive)} viewBox="0 0 24 24" fill="currentColor" className="mh-pop h-5 w-5" aria-hidden="true">
        {isActive ? <path d="M6 5h4v14H6zM14 5h4v14h-4z" /> : <path d="M8 5v14l11-7z" />}
      </svg>
      {label}
    </button>
  );
}
