"use client";

import { useEffect, useState } from 'react';

export const stationLogoUrl = '/icons/megahits-logo.webp';

export function TrackCover({ artwork, title, className, decorative = false, priority = false }: {
  artwork?: string | null;
  title?: string | null;
  className?: string;
  decorative?: boolean;
  /** Set only on the largest image of the page (the LCP element). */
  priority?: boolean;
}) {
  const target = artwork || stationLogoUrl;
  const [frame, setFrame] = useState<{ src: string; previous: string | null }>({ src: target, previous: null });

  // The new art is downloaded first, so a song change never flashes an empty box.
  useEffect(() => {
    const show = (src: string) => setFrame((current) => (current.src === src ? current : { src, previous: current.src }));
    const loader = new Image();
    loader.onload = () => show(target);
    loader.onerror = () => show(stationLogoUrl);
    loader.src = target;
    return () => { loader.onload = loader.onerror = null; };
  }, [target]);

  const isArt = frame.src !== stationLogoUrl;
  return (
    <span className={`relative block overflow-hidden ${className ?? ''}`}>
      {frame.previous ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={frame.previous} alt="" aria-hidden="true" width={512} height={512} className="absolute inset-0 h-full w-full object-cover" />
      ) : null}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={frame.previous ?? 'first'}
        src={frame.src}
        alt={decorative ? '' : isArt && title ? `Carátula de ${title}` : isArt ? 'Carátula de la canción actual' : 'Logo de Mega Hits Radio'}
        width={512}
        height={512}
        fetchPriority={priority ? 'high' : undefined}
        loading={priority ? 'eager' : undefined}
        decoding={priority ? 'async' : undefined}
        onError={isArt ? () => setFrame({ src: stationLogoUrl, previous: null }) : undefined}
        className={`relative h-full w-full object-cover ${frame.previous ? 'mh-fade' : ''}`}
      />
    </span>
  );
}
