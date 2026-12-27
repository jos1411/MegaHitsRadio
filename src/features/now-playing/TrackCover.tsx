"use client";

import { useState } from 'react';

export const stationLogoUrl = '/icons/megahits-logo.webp';

export function TrackCover({ artwork, title, className, decorative = false, priority = false }: {
  artwork?: string | null;
  title?: string | null;
  className?: string;
  decorative?: boolean;
  /** Set only on the largest image of the page (the LCP element). */
  priority?: boolean;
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
      fetchPriority={priority ? 'high' : undefined}
      loading={priority ? 'eager' : undefined}
      decoding={priority ? 'async' : undefined}
      onError={cover ? () => setFailed(cover) : undefined}
      className={`object-cover transition-transform duration-300 motion-reduce:transition-none ${className ?? ''}`}
    />
  );
}
