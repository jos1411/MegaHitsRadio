"use client";

import Link from 'next/link';
import { useSharedNowPlaying } from '@/features/now-playing/NowPlayingContext';
import { RecentTracks } from '@/features/now-playing/RecentTracks';
import { SongTime } from '@/features/now-playing/SongTime';
import { TrackCover } from '@/features/now-playing/TrackCover';
import { usePlayer } from '@/features/player/PlayerContext';
import { PlayerStatus } from '@/features/player/PlayerStatus';
import { SleepTimer } from '@/features/player/SleepTimer';
import { useHasSchedule } from '@/features/schedule/ScheduleAvailability';
import { djLabel } from './djLabel';
import { ListenButton } from './ListenButton';
import { ShareButton } from './ShareButton';

const titleClass = 'mh-fade line-clamp-2 w-full min-w-0 text-balance break-words font-bold leading-[1.12] tracking-tight';

export function Hero() {
  const { data, status } = useSharedNowPlaying();
  const { state } = usePlayer();
  const hasSchedule = useHasSchedule();
  const title = data?.track.title.trim();
  const artist = data?.track.artist.trim();
  const live = status === 'live';
  const upcoming = live ? data?.nextTrack : null;
  const metadataDown = (status === 'offline' || status === 'reconnecting') && state.status !== 'offline';

  return (
    <section id="listen" aria-label="Reproductor de radio" className="retro-listener mx-auto max-w-5xl">
      {/* Names the station for search engines; the visual headline is the song. */}
      <h1 className="sr-only">Mega Hits Radio</h1>
      <div className="retro-deck">
        <TrackCover priority title={title} artwork={data?.track.artwork} className="retro-cover aspect-square rounded-xl border border-divider" />
        <div className="min-w-0 text-center md:text-left">
          <p data-testid="on-air" className="flex h-5 items-center justify-center gap-2 text-xs font-semibold tracking-wide text-muted md:justify-start">
            {live && data?.isLive ? (
              <>
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-live" />
                <span className="truncate text-foreground">{djLabel(data.liveDJName)}</span>
              </>
            ) : live ? 'Al aire' : null}
          </p>
          {/* Two lines are always reserved, so the button never jumps between songs. */}
          <div className="mt-1 flex h-[2.3em] items-end justify-center text-[clamp(1.75rem,5vw,3.5rem)] md:justify-start">
            {title ? (
              <h2 key={title} title={title} className={titleClass}>{title}</h2>
            ) : (
              <p className={`${titleClass} font-[family-name:var(--font-space-grotesk)]`}>Mega Hits Radio</p>
            )}
          </div>
          <p className="mt-1 h-7 truncate text-base text-muted sm:text-lg">{artist}</p>
          <div className="mt-3 flex justify-center md:justify-start"><ListenButton /></div>
          <div className="mt-2"><PlayerStatus /></div>
          <div className="h-8 text-xs leading-4 text-muted">
            {data && live && !data.isLive ? <SongTime key={`${title}:${artist}:${data.duration}`} data={data} /> : null}
            {metadataDown ? <p>Información de canciones temporalmente no disponible.</p> : null}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2 md:justify-start">
            <ShareButton />
            <SleepTimer />
          </div>
        </div>
      </div>

      <div aria-hidden="true" data-testid="tuner-decoration" className="retro-tuner mx-auto my-5 sm:my-8" />
      {upcoming?.title ? (
        <section aria-label="Próxima canción" className="rounded-xl border border-divider bg-surface px-4 py-3 sm:px-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">A continuación</h2>
          <p className="mt-1 truncate font-semibold">{upcoming.title}</p>
          {upcoming.artist ? <p className="truncate text-sm text-muted">{upcoming.artist}</p> : null}
        </section>
      ) : null}
      <RecentTracks history={data?.history} />
      {hasSchedule ? (
        <Link href="/programacion" className="mt-2 inline-flex min-h-11 items-center rounded-md text-sm font-semibold text-muted underline-offset-4 hover:text-foreground hover:underline">
          Ver programación <span aria-hidden="true" className="ml-2">→</span>
        </Link>
      ) : null}
    </section>
  );
}
