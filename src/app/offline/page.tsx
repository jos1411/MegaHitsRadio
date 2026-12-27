import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { absolute: "Sin conexión — MegaHitsRadio" },
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    // The site shell already provides <main>.
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 py-16 text-center text-foreground">
      <div className="w-full max-w-md rounded-xl border border-divider bg-surface p-6 sm:p-10">
        <p className="mb-5 text-xs font-semibold tracking-[0.16em] text-muted">MEGA HITS RADIO</p>
        <h1 className="text-2xl font-bold sm:text-3xl">Sin conexión</h1>
        <p className="mx-auto mt-3 max-w-sm break-words text-sm leading-6 text-muted">
          No tenés conexión a internet y la radio en vivo la necesita para sonar. Revisá tu Wi-Fi o tus datos móviles y
          volvé a intentar.
        </p>
        <a
          href="/"
          className="mt-7 inline-flex min-h-11 max-w-full items-center justify-center rounded-lg bg-white px-5 py-3 text-sm font-semibold text-black transition-colors hover:bg-neutral-200"
        >
          Reintentar
        </a>
      </div>
    </div>
  );
}
