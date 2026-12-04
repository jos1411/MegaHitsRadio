"use client";

import { usePlayer } from "@/features/player/PlayerContext";

export function ListenButton() {
  const { state, playStream, pauseStream } = usePlayer();
  const isActive =
    state.status === "playing" ||
    state.status === "loading" ||
    state.status === "reconnecting";

  return (
    <button
      type="button"
      onClick={() => (isActive ? pauseStream() : playStream())}
      aria-pressed={state.status === "playing"}
      aria-busy={state.status === "loading" || state.status === "reconnecting"}
      className="inline-flex items-center gap-2 rounded-full min-h-12 bg-accent px-6 py-3 text-sm font-bold text-background transition duration-150 hover:bg-accent-hover active:scale-[0.97]"
    >
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        className="h-5 w-5"
        aria-hidden="true"
      >
        {isActive ? (
          <path d="M6 5h4v14H6zM14 5h4v14h-4z" />
        ) : (
          <path d="M8 5v14l11-7z" />
        )}
      </svg>
      {state.status === "loading"
        ? "Conectando…"
        : state.status === "reconnecting"
          ? "Reconectando…"
          : state.status === "unavailable"
          ? "Reintentar escucha"
          : isActive
            ? "Pausar"
            : "Escuchar en vivo"}
    </button>
  );
}
