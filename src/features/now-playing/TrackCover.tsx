"use client";

import { useState } from 'react';

export const stationLogoUrl = '/icons/megahits-logo.webp';

export function TrackCover({ artwork, title, className, decorative = false }: {
  artwork?: string | null;
  title?: string | null;
  className?: string;
  decorative?: boolean;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const cover = artwork && artwork !== failed ? artwork : null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={cover ?? stationLogoUrl}
      alt={decorative ? '' : cover && title ? `Carátula de ${title}` : cover ? 'Carátula de la canción actual' : 'Logo de Mega Hits Radio'}
      width={512}
      height={512}
      onError={cover ? () => setFailed(cover) : undefined}
      className={`object-cover transition-transform duration-300 motion-reduce:transition-none ${className ?? ''}`}
    />
  );
}
