"use client";

import { useSyncExternalStore } from "react";

import { usePlayer } from "./PlayerContext";
import type { PlayerStatus as Status } from "./stream-engine";

/** `full` fills the status line; `short` fits the one-row dock. */
export function playerMessage(status: Status, blocked: boolean): { full: string; short: string } | null {
  if (status === "loading") return { full: "Conectando…", short: "Conectando…" };
  if (status === "buffering") return { full: "Cargando audio…", short: "Cargando audio…" };
  if (status === "reconnecting") return { full: "Reconectando…", short: "Reconectando…" };
  if (status === "offline") return { full: "Sin internet. Volvemos apenas haya conexión.", short: "Sin internet" };
  if (blocked) return { full: "Audio bloqueado. Tocá para escuchar.", short: "Tocá para escuchar" };
  return null;
}

function subscribeVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

/** One reserved line, so nothing moves when the state changes. */
export function PlayerStatus() {
  const { state } = usePlayer();
  const visible = useSyncExternalStore(subscribeVisibility, () => document.visibilityState !== "hidden", () => true);
  const message = playerMessage(state.status, state.blocked)?.full;

  return (
    <p data-testid="player-status" className="flex h-5 items-center justify-center whitespace-nowrap text-xs text-muted sm:text-sm md:justify-start">
      {message ? (
        <span key={message} className="mh-fade">{message}</span>
      ) : state.status === "playing" && visible ? (
        <span data-testid="equaliser" aria-hidden="true" className="mh-eq"><i /><i /><i /></span>
      ) : null}
    </p>
  );
}
