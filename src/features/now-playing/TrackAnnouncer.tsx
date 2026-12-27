"use client";

import { useState } from 'react';

import { useSharedNowPlaying } from './NowPlayingContext';

/** Tells screen readers about a new song, once; the song on page load is not a change. */
export function TrackAnnouncer() {
  const { data } = useSharedNowPlaying();
  const title = data?.track.title.trim();
  const artist = data?.track.artist.trim();
  const key = title ? `${title}\n${artist}` : null;
  // `seen` absorbs a stale sample flipping back to the previous song.
  const [state, setState] = useState<{ current: string | null; seen: string[]; message: string }>({ current: null, seen: [], message: '' });

  if (key && key !== state.current) {
    const isNew = state.current !== null && !state.seen.includes(key);
    setState({
      current: key,
      seen: [...state.seen.filter((seen) => seen !== key), key].slice(-5),
      message: isNew ? (artist ? `Suena ${title}, de ${artist}` : `Suena ${title}`) : state.message,
    });
  }

  return (
    <div data-testid="track-announcer" aria-live="polite" aria-atomic="true" className="sr-only">
      {state.message ? <span key={state.message}>{state.message}</span> : null}
    </div>
  );
}
