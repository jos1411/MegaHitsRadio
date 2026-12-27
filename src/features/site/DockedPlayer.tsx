"use client";

import { AudioPlayer } from "@/features/player/AudioPlayer";
import { useSharedNowPlaying } from "@/features/now-playing/NowPlayingContext";
import { TrackCover } from "@/features/now-playing/TrackCover";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { usePlayer } from "@/features/player/PlayerContext";
import { playerMessage } from "@/features/player/PlayerStatus";
import { djLabel } from "./djLabel";

import { site } from "@/content/site";

export function DockedPlayer() {
  const { data } = useSharedNowPlaying();
  const { state } = usePlayer();
  const isListen = usePathname() === "/";
  const dockRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const dock = dockRef.current;
    // On the root, where both the main padding and the scroll padding read it.
    const root = document.documentElement;
    if (!dock || typeof ResizeObserver !== 'function') return;
    const update = () => root.style.setProperty('--retro-dock-height', `${dock.offsetHeight}px`);
    const observer = new ResizeObserver(update);
    update();
    observer.observe(dock);
    return () => { observer.disconnect(); root.style.removeProperty('--retro-dock-height'); };
  }, []);

  // The player state takes the artist's line, so the one-row dock never grows.
  const subtitle =
    playerMessage(state.status, state.blocked)?.short ??
    (data?.isLive && data.liveDJName ? djLabel(data.liveDJName) : data?.track.artist.trim() || site.tagline);

  return (
    <aside ref={dockRef} aria-label="Reproductor persistente" className="retro-dock fixed inset-x-0 bottom-0 z-50 border-t border-divider bg-surface pb-[env(safe-area-inset-bottom)]">
      <div className="retro-dock-inner mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 sm:gap-4">
        <TrackCover artwork={data?.track.artwork} decorative className="h-12 w-12 shrink-0 rounded-md border border-divider" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">
            {data?.track.title.trim() || site.name}
          </p>
          <p className="truncate text-xs text-muted">{subtitle}</p>
        </div>
        <AudioPlayer nowPlaying={data} secondary={isListen} />
      </div>
    </aside>
  );
}
