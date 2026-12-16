"use client";

import useSWR from "swr";

import type { ScheduleEntry } from "@/lib/types";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export function Schedule() {
  const { data, error, isLoading } = useSWR<ScheduleEntry[]>(
    "/api/schedule",
    fetcher,
  );

  if (isLoading) {
    return (
      <section className="rounded-xl border border-divider bg-surface p-4 sm:p-5">
        <p className="text-sm text-muted">Cargando programación…</p>
      </section>
    );
  }

  if (error || !data) {
    return (
      <section className="rounded-xl border border-divider bg-surface p-4 sm:p-5">
        <p className="text-sm text-muted">Programación no disponible.</p>
      </section>
    );
  }

  if (data.length === 0) {
    return (
      <section className="rounded-xl border border-divider bg-surface p-4 sm:p-5">
        <h2 className="mb-3 text-sm font-semibold text-muted">Próximamente</h2>
        <p className="text-sm text-muted">Cola vacía</p>
      </section>
    );
  }

  const upcoming = data.slice(0, 3);

  return (
    <section className="rounded-xl border border-divider bg-surface p-4 sm:p-5">
      <h2 className="mb-3 text-sm font-semibold text-muted">Próximamente</h2>
      <ul className="space-y-3">
        {upcoming.map((entry, index) => (
          <li key={`${entry.title}-${index}`} className="flex items-start gap-3">
            <span
              className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-muted"
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1">
              <span className="block break-words text-sm font-medium">
                {entry.title}
              </span>
              <span className="block break-words text-xs text-muted">
                {entry.artist}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
