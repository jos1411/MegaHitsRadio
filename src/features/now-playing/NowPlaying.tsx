"use client";

import { useEffect, useState } from "react";

import { LiveIndicator } from "@/features/player/LiveIndicator";
import type { NowPlayingData } from "@/lib/types";

import type { NowPlayingStatus } from "./useNowPlaying";

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${minutes}:${secs.toString().padStart(2, "0")}`;
}

interface NowPlayingProps {
  data: NowPlayingData | null;
  status: NowPlayingStatus;
}

export function NowPlaying({ data, status }: NowPlayingProps) {
  const [elapsed, setElapsed] = useState(0);
  const [failedArtwork, setFailedArtwork] = useState<string | null>(null);

  const trackKey = data ? `${data.track.title}\u0000${data.track.artist}` : null;

  useEffect(() => {
    if (!data) return;
    setElapsed(data.elapsed);
    const id = setInterval(() => {
      setElapsed((prev) => {
        const cap = data.duration > 0 ? data.duration : Number.POSITIVE_INFINITY;
        return Math.min(prev + 1, cap);
      });
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackKey]);

  if (!data) {
    return (
      <section
        aria-label="Ahora en MegaHitsRadio"
        aria-live="polite"
        className="min-h-24 rounded-xl border border-white/5 bg-surface p-4 shadow-chip"
      >
        <p className="text-sm text-muted">
          {status === "offline"
            ? "La señal no está disponible. Volveremos a intentarlo."
            : status === "reconnecting"
              ? "Se perdió la conexión. Reconectando…"
              : "Buscando lo que suena…"}
        </p>
      </section>
    );
  }

  const offline = status === "offline" || status === "reconnecting";
  const artwork = data.track.artwork;
  const hasArtwork = Boolean(artwork && artwork !== failedArtwork);

  return (
    <section
      aria-label="Ahora en MegaHitsRadio"
      className="flex min-h-24 items-center gap-4 rounded-xl border border-white/5 bg-surface p-4 shadow-chip"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={hasArtwork ? artwork : "/icons/megahits-logo.webp"}
        alt={hasArtwork ? `Carátula de ${data.track.title}` : "Carátula no disponible"}
        onError={hasArtwork ? () => setFailedArtwork(artwork) : undefined}
        width={80}
        height={80}
        className="h-16 w-16 shrink-0 rounded-lg object-cover sm:h-20 sm:w-20"
      />

      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">Sonando ahora</p>
        <p className="break-words text-lg font-semibold">{data.track.title}</p>
        {data.track.artist && <p className="break-words text-sm text-muted">{data.track.artist}</p>}
        <p className="mt-1 text-xs tabular-nums text-muted">
          {formatTime(elapsed)} / {formatTime(data.duration)}
        </p>
      </div>

      <div className="flex flex-col items-end gap-2">
        <LiveIndicator isLive={data.isLive} />
        {offline && (
          <span className="text-xs text-muted" role="status">
            Conexión perdida
          </span>
        )}
      </div>
    </section>
  );
}
