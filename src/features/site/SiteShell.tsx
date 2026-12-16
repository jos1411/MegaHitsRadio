"use client";

import type { ReactNode } from "react";

import { PlayerProvider } from "@/features/player/PlayerContext";
import { NowPlayingProvider } from "@/features/now-playing/NowPlayingContext";

import { DockedPlayer } from "./DockedPlayer";
import { Footer } from "./Footer";
import { Header } from "./Header";

export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <PlayerProvider>
      <NowPlayingProvider>
        <div className="flex min-h-screen flex-col bg-black text-white">
          <Header />
          <main className="retro-main mx-auto w-full max-w-5xl flex-1 px-4">
            {children}
          </main>
          <Footer />
          <DockedPlayer />
        </div>
      </NowPlayingProvider>
    </PlayerProvider>
  );
}
