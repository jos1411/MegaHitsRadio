"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { dayLabel, formatStationProgram, isOnAir, parseStationProgramming, stationScheduleUrl, type StationProgram } from './stationProgramming';

type ScheduleState = { kind: 'loading' | 'error' } | { kind: 'ready'; programs: StationProgram[] };

const TICK_MS = 15_000;
const STALE_MS = 5 * 60_000;

export function ProgramacionView() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<ScheduleState>({ kind: 'loading' });
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    let busy = false;
    let loadedAt = 0;
    let controller: AbortController | undefined;

    async function load() {
      if (busy) return;
      busy = true;
      loadedAt = Date.now();
      controller = new AbortController();
      const current = controller;
      const timeout = setTimeout(() => current.abort(), 8000);
      try {
        const response = await fetch(stationScheduleUrl, { signal: current.signal, cache: 'no-store' });
        if (!response.ok) throw new Error('Schedule unavailable');
        const programs = parseStationProgramming(await response.json());
        if (active) setState({ kind: 'ready', programs });
      } catch {
        // A failed refresh keeps the list the listener is already reading.
        if (active) setState((previous) => (previous.kind === 'ready' ? previous : { kind: 'error' }));
      } finally {
        clearTimeout(timeout);
        busy = false;
      }
    }

    function tick() {
      if (document.visibilityState === 'hidden') return;
      setNow(Date.now());
      if (Date.now() - loadedAt >= STALE_MS) void load();
    }

    void load();
    const clock = setInterval(tick, TICK_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      active = false;
      controller?.abort();
      clearInterval(clock);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [attempt]);

  const upcoming = state.kind === 'ready' ? state.programs.filter((program) => program.end > now) : [];
  const next = upcoming.find((program) => program.start > now);
  const days = new Map<string, StationProgram[]>();
  for (const program of upcoming) {
    const label = dayLabel(program, now);
    days.set(label, [...(days.get(label) ?? []), program]);
  }

  return (
    <>
      {state.kind === 'loading' ? <p role="status" className="rounded-xl border border-divider bg-surface p-5 text-sm text-muted">Cargando programación…</p> : null}
      {state.kind === 'error' ? (
        <div role="status" className="rounded-xl border border-divider bg-surface p-5">
          <p>No pudimos cargar la programación.</p>
          <button className="mt-3 inline-flex min-h-11 max-w-full items-center rounded-lg border border-divider bg-white px-4 py-2 font-semibold text-black underline-offset-4 transition-colors hover:bg-neutral-200" type="button" onClick={() => {
            setState({ kind: 'loading' });
            setAttempt((value) => value + 1);
          }}>Reintentar</button>
        </div>
      ) : null}
      {state.kind === 'ready' && upcoming.length === 0 ? (
        <div className="rounded-xl border border-divider bg-surface p-5">
          {/* Nothing to list is not worth indexing; React hoists this into <head>. */}
          <meta name="robots" content="noindex" />
          <p className="font-semibold">No hay programas anunciados.</p>
          <p className="mt-1 text-sm text-muted">La música no para: la radio sigue sonando las 24 horas.</p>
          <Link href="/" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-semibold text-black hover:bg-neutral-200">Escuchar la radio</Link>
        </div>
      ) : null}
      {upcoming.length > 0 ? <p className="text-sm leading-6 text-muted">Horarios en hora de Costa Rica.</p> : null}
      {[...days].map(([label, programs]) => (
        <section key={label} aria-label={label}>
          <h2 className="mb-2 text-sm font-semibold text-muted">{label}</h2>
          <ul className="divide-y divide-divider overflow-hidden rounded-xl border border-divider bg-surface">
            {programs.map((program) => {
              const active = isOnAir(program, now);
              return (
                <li key={program.key} aria-current={active ? 'true' : undefined} className={`grid min-w-0 gap-1 px-4 py-4 sm:grid-cols-[10rem_1fr] sm:gap-4 sm:px-6 ${active ? 'bg-elevated' : ''}`}>
                  <time className="text-sm tabular-nums text-muted" dateTime={new Date(program.start).toISOString()}>{formatStationProgram(program)}</time>
                  <div className="min-w-0 break-words">
                    {active ? <p className="mb-1 flex items-center gap-2 text-xs font-semibold text-live"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-live" />Al aire</p> : null}
                    {program === next ? <p className="mb-1 text-xs font-semibold text-foreground">Sigue</p> : null}
                    <h3 className="font-semibold">{program.title}</h3>
                    {program.description && program.description !== program.title ? <p className="text-sm text-muted">{program.description}</p> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
