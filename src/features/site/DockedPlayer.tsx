"use client";

import { AudioPlayer } from "@/features/player/AudioPlayer";
import { useSharedNowPlaying } from "@/features/now-playing/NowPlayingContext";
import { TrackCover } from "@/features/now-playing/TrackCover";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { site } from "@/content/site";

export function DockedPlayer() {
  const { data } = useSharedNowPlaying();
  const isListen = usePathname() === "/";
  const dockRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const dock = dockRef.current;
    const shell = dock?.parentElement;
    if (!dock || !shell || typeof ResizeObserver !== 'function') return;
    const update = () => shell.style.setProperty('--retro-dock-height', `${dock.offsetHeight}px`);
    const observer = new ResizeObserver(update);
    update();
    observer.observe(dock);
    return () => { observer.disconnect(); shell.style.removeProperty('--retro-dock-height'); };
  }, []);

  const subtitle = data
    ? data.isLive && data.liveDJName
      ? `${data.liveDJName} en vivo`
      : data.track.artist
    : null;

  return (
    <aside ref={dockRef} aria-label="Reproductor persistente" className="retro-dock glass fixed inset-x-0 bottom-0 z-50 border-t border-white/10 pb-[env(safe-area-inset-bottom)] shadow-material">
      <div className="retro-dock-inner mx-auto flex max-w-5xl flex-wrap items-center gap-2 px-4 py-2">
        <TrackCover artwork={data?.track.artwork} decorative className="h-10 w-10 shrink-0 rounded-md" />
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm font-semibold">
            {data?.track.title.trim() || site.name}
          </p>
          {subtitle ? <p className="break-words text-xs text-muted">{subtitle}</p> : null}
        </div>
        <span className="hidden shrink-0 text-xs tabular-nums text-muted sm:block">
          {data ? `${data.listeners} oyentes` : ""}
        </span>
        <AudioPlayer nowPlaying={data} secondary={isListen} />
      </div>
    </aside>
  );
}
