"use client";

import { useEffect, useState } from 'react';
import type { NowPlayingData } from '@/lib/types';

function timeLabel(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

export function SongTime({ data }: { data: NowPlayingData }) {
  const [seconds, setSeconds] = useState(data.elapsed);
  useEffect(() => {
    const start = Date.now();
    const tick = () => setSeconds(data.elapsed + (Date.now() - start) / 1000);
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [data.elapsed]);

  if (!Number.isFinite(data.duration) || !Number.isFinite(data.elapsed) || data.duration <= 0 || data.elapsed < 0 || data.elapsed > data.duration) return null;
  const elapsed = Math.min(Math.max(seconds, 0), data.duration);
  return (
    <div className="mx-auto mt-4 flex max-w-48 items-center gap-2 text-xs tabular-nums text-muted md:mx-0" aria-label="Tiempo de la canción, sin control de avance">
      <span>{timeLabel(elapsed)}</span>
      <span className="h-0.5 flex-1 rounded-full bg-white/10" aria-hidden="true">
        <span className="block h-full rounded-full bg-muted" style={{ width: `${elapsed / data.duration * 100}%` }} />
      </span>
      <span>{timeLabel(data.duration)}</span>
    </div>
  );
}
