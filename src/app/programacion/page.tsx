import type { Metadata } from "next";

import { ProgramacionView } from "@/features/schedule/ProgramacionView";

export const metadata: Metadata = { title: "Programación" };

export default function ProgramacionPage() {
  return (
    <section className="py-10 sm:py-14">
      <header className="mb-8 max-w-2xl sm:mb-10">
        <p className="mb-3 text-xs font-semibold tracking-[0.16em] text-muted">MEGA HITS RADIO</p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Programación</h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-muted">
          Consultá los horarios de los programas de Mega Hits Radio.
        </p>
      </header>
      <div className="flex min-w-0 flex-col gap-4">
        <ProgramacionView />
      </div>
    </section>
  );
}
