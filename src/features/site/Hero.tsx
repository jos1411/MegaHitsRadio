"use client";

import Link from 'next/link';
import { useSharedNowPlaying } from '@/features/now-playing/NowPlayingContext';
import { TrackCover } from '@/features/now-playing/TrackCover';
import { SongTime } from '@/features/now-playing/SongTime';
import { ListenButton } from './ListenButton';

export function Hero() {
  const { data, status } = useSharedNowPlaying();
  const title = data?.track.title.trim();
  const artist = data?.track.artist.trim();
  const upcoming = status === 'live' ? data?.nextTrack : null;

  return (
    <section id="listen" aria-label="Reproductor de radio" className="retro-listener mx-auto max-w-5xl py-8 sm:py-14">
      <div className="retro-deck gap-8 md:gap-12">
        <TrackCover title={title} artwork={data?.track.artwork} className="retro-cover aspect-square rounded-xl border border-border" />
        <div className="min-w-0 text-center md:text-left">
          <span className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-xs font-semibold tracking-wide text-muted">
            {status === 'live' ? <span aria-hidden="true" className="h-2 w-2 rounded-full bg-live" /> : null}{status === 'live' ? 'En vivo' : 'Radio por internet'}
          </span>
          <h1 className="mt-4 break-words text-[clamp(2rem,6vw,4.5rem)] font-bold leading-[1.02] tracking-tight">{title || 'Mega Hits Radio'}</h1>
          {artist ? <p className="mt-1 break-words text-base text-muted sm:text-lg">{artist}</p> : null}
          <div className="mt-6"><ListenButton /></div>
          {data && status === 'live' && !data.isLive ? <SongTime key={`${title}:${artist}:${data.duration}`} data={data} /> : null}
          {status === 'offline' || status === 'reconnecting' ? <p className="mt-3 text-sm text-muted">Información de canciones temporalmente no disponible.</p> : null}
        </div>
      </div>

      <div aria-hidden="true" data-testid="tuner-decoration" className="retro-tuner mx-auto my-5 sm:my-8" />
      {upcoming?.title ? (
        <section aria-label="Próxima canción" className="rounded-2xl border border-white/10 bg-surface px-4 py-3 sm:px-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">A continuación</h2>
          <p className="mt-1 break-words font-semibold">{upcoming.title}</p>
          {upcoming.artist ? <p className="break-words text-sm text-muted">{upcoming.artist}</p> : null}
        </section>
      ) : null}
      <Link href="/programacion" className="mt-2 inline-flex min-h-11 items-center rounded-md text-sm font-semibold text-muted underline-offset-4 hover:text-foreground hover:underline">
        Ver programación <span aria-hidden="true" className="ml-2">→</span>
      </Link>
    </section>
  );
}
