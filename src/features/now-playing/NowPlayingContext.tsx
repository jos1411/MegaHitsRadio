"use client";

import { createContext, useContext, type ReactNode } from 'react';
import { useNowPlaying } from './useNowPlaying';

const NowPlayingContext = createContext<ReturnType<typeof useNowPlaying> | null>(null);

export function NowPlayingProvider({ children }: { children: ReactNode }) {
  const state = useNowPlaying();
  return <NowPlayingContext.Provider value={state}>{children}</NowPlayingContext.Provider>;
}

export function useSharedNowPlaying() {
  const state = useContext(NowPlayingContext);
  if (!state) throw new Error('Expected a persistent NowPlayingProvider');
  return state;
}
