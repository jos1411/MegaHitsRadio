"use client";

import { useEffect, useState } from 'react';

import { site } from '@/content/site';

export function ShareButton() {
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 2500);
    return () => clearTimeout(timer);
  }, [notice]);

  async function share() {
    const url = `${window.location.origin}/`;
    if (navigator.share) {
      try {
        await navigator.share({ title: site.name, text: site.tagline, url });
        return;
      } catch (error) {
        // The listener closed the sheet: nothing else should happen.
        if ((error as { name?: string } | null)?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setNotice('Enlace copiado');
    } catch {
      setNotice('No se pudo copiar el enlace');
    }
  }

  return (
    <span className="relative inline-flex">
      <button
        type="button"
        onClick={() => void share()}
        className="min-h-11 rounded-full border border-control px-4 text-sm text-muted transition-transform duration-150 hover:text-foreground active:scale-[0.97]"
      >
        Compartir
      </button>
      {/* Floats over the row above, so the confirmation moves nothing. */}
      <span role="status" className="pointer-events-none absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap">
        {notice ? <span className="mh-fade block rounded-md border border-control bg-elevated px-2 py-1 text-xs text-foreground">{notice}</span> : null}
      </span>
    </span>
  );
}
