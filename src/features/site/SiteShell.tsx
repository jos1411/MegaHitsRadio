"use client";

import type { ReactNode } from "react";

import { PlayerProvider } from "@/features/player/PlayerContext";
import { NowPlayingProvider } from "@/features/now-playing/NowPlayingContext";
import { TrackAnnouncer } from "@/features/now-playing/TrackAnnouncer";
import { SleepTimerProvider } from "@/features/player/SleepTimer";
import { ScheduleProvider } from "@/features/schedule/ScheduleAvailability";

import { DockedPlayer } from "./DockedPlayer";
import { Footer } from "./Footer";
import { Header } from "./Header";

export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <PlayerProvider>
      <NowPlayingProvider>
        <SleepTimerProvider>
          <ScheduleProvider>
            <div className="flex min-h-screen flex-col bg-black text-white">
              <a href="#contenido" className="sr-only rounded-md bg-white text-sm font-semibold text-black focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:px-4 focus:py-3">
                Saltar al contenido
              </a>
              <Header />
              <main id="contenido" tabIndex={-1} className="retro-main mx-auto w-full max-w-5xl flex-1 px-4 focus:outline-none">
                {children}
              </main>
              <Footer />
              <DockedPlayer />
              <TrackAnnouncer />
            </div>
          </ScheduleProvider>
        </SleepTimerProvider>
      </NowPlayingProvider>
    </PlayerProvider>
  );
}
