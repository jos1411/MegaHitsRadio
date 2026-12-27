"use client";

import { usePlayer } from "@/features/player/PlayerContext";

export function ListenButton() {
  const { state, playStream, pauseStream } = usePlayer();
  const { status, blocked } = state;
  const isActive = status !== "idle" && status !== "paused";
  const statusLabels: Partial<Record<typeof status, string>> = {
    loading: "Conectando…",
    buffering: "Cargando audio…",
    reconnecting: "Reconectando…",
    offline: "Sin conexión…",
  };
  const label =
    statusLabels[status] ??
    (isActive ? "Pausar" : blocked ? "Tocá para escuchar" : "Escuchar en vivo");

  return (
    <button
      type="button"
      onClick={() => (isActive ? pauseStream() : playStream())}
      aria-pressed={status === "playing"}
      aria-busy={status in statusLabels}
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
      {label}
    </button>
  );
}
