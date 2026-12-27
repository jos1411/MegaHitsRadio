import type { TrackHistoryEntry } from '@/lib/types';

export function RecentTracks({ history }: { history?: TrackHistoryEntry[] }) {
  const songs = (history ?? []).filter((song) => song.title.trim()).slice(0, 5);
  if (songs.length === 0) return null;
  return (
    <section aria-label="Recién sonaron" className="mt-5 px-4 sm:px-5">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Recién sonaron</h2>
      <ul className="mt-1 divide-y divide-divider">
        {songs.map((song, index) => (
          <li key={`${song.playedAt}:${index}`} className="truncate py-2 text-sm">
            {song.title}
            {song.artist ? <span className="text-muted"> · {song.artist}</span> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
