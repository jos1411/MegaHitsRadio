"use client";

import { useEffect, useState } from 'react';

import { formatStationProgram, isOnAir, parseStationProgramming, stationScheduleUrl, type StationProgram } from './stationProgramming';

type ScheduleState = { kind: 'loading' | 'error' } | { kind: 'ready'; programs: StationProgram[] };

export function ProgramacionView() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<ScheduleState>({ kind: 'loading' });
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => controller.abort(), 8000);
    void fetch(stationScheduleUrl, { signal: controller.signal, cache: 'no-store' })
      .then((response) => {
        if (!response.ok) throw new Error('Schedule unavailable');
        return response.json();
      })
      .then(parseStationProgramming)
      .then((programs) => { if (active) setState({ kind: 'ready', programs }); })
      .catch(() => { if (active) setState({ kind: 'error' }); })
      .finally(() => clearTimeout(timeout));
    const clock = setInterval(() => setNow(Date.now()), 15000);
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timeout);
      clearInterval(clock);
    };
  }, [attempt]);

  return (
    <>
      <p className="text-sm leading-6 text-muted">Horarios en hora de Costa Rica.</p>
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
      {state.kind === 'ready' && (state.programs.length === 0 ? (
        <div className="rounded-xl border border-divider bg-surface p-5">
          <p className="font-semibold">No hay programas anunciados.</p>
          <p className="mt-1 text-sm text-muted">Podés volver a Escuchar para seguir la emisión.</p>
        </div>
      ) : (
        <ul className="divide-y divide-divider rounded-xl border border-divider bg-surface px-4 sm:px-6">
          {state.programs.map((program) => {
            const active = isOnAir(program, now);
            return (
              <li key={program.key} className="grid min-w-0 gap-2 py-4 sm:grid-cols-[minmax(12rem,1fr)_2fr] sm:gap-4">
                <time className="break-words text-sm tabular-nums text-muted" dateTime={new Date(program.start).toISOString()}>{formatStationProgram(program)}</time>
                <div className="min-w-0 break-words">
                  {active ? <p className="mb-1 inline-flex items-center gap-2 text-xs font-semibold text-live"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-live" />Al aire</p> : null}
                  <h2 className="font-semibold">{program.title}</h2>
                  {program.description && program.description !== program.title ? <p className="text-sm text-muted">{program.description}</p> : null}
                </div>
              </li>
            );
          })}
        </ul>
      ))}
    </>
  );
}
