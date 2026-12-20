import type { Metadata } from "next";

import { ProgramacionView } from "@/features/schedule/ProgramacionView";

const socialImage = "https://megahitsdiscomovil.com/icons/megahits-social.png";

export const metadata: Metadata = {
  title: "Programación de MegaHits Radio Costa Rica",
  description:
    "Consultá los horarios de MegaHitsRadio, radio en vivo en Costa Rica, y sus programas de MegaHits Discomóvil.",
  alternates: { canonical: "/programacion" },
  openGraph: {
    type: "website",
    locale: "es_CR",
    siteName: "MegaHitsRadio",
    title: "Programación de MegaHits Radio Costa Rica",
    description:
      "Consultá los horarios de MegaHitsRadio, radio en vivo en Costa Rica, y sus programas de MegaHits Discomóvil.",
    url: "https://megahitsdiscomovil.com/programacion",
    images: [socialImage],
  },
  twitter: {
    card: "summary_large_image",
    title: "Programación de MegaHits Radio Costa Rica",
    description:
      "Consultá los horarios de MegaHitsRadio, radio en vivo en Costa Rica, y sus programas de MegaHits Discomóvil.",
    images: [socialImage],
  },
};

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
