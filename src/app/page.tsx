import type { Metadata } from "next";

import { Hero } from "@/features/site/Hero";

const socialImage = "https://megahitsdiscomovil.com/icons/megahits-social.png";

export const metadata: Metadata = {
  title: "MegaHitsRadio — Radio en vivo en Costa Rica",
  description:
    "Escuchá MegaHitsRadio en vivo desde Costa Rica y conocé la programación de MegaHits Discomóvil.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "es_CR",
    siteName: "MegaHitsRadio",
    title: "MegaHitsRadio — Radio en vivo en Costa Rica",
    description:
      "Escuchá MegaHitsRadio en vivo desde Costa Rica y conocé la programación de MegaHits Discomóvil.",
    url: "https://megahitsdiscomovil.com/",
    images: [socialImage],
  },
  twitter: {
    card: "summary_large_image",
    title: "MegaHitsRadio — Radio en vivo en Costa Rica",
    description:
      "Escuchá MegaHitsRadio en vivo desde Costa Rica y conocé la programación de MegaHits Discomóvil.",
    images: [socialImage],
  },
};

const siteUrl = "https://megahitsdiscomovil.com";
const stationId = `${siteUrl}/#station`;

const stationJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      name: "MegaHitsRadio",
      alternateName: "MegaHits Radio Costa Rica",
      url: "https://megahitsdiscomovil.com/",
      description:
        "MegaHitsRadio, radio en vivo de Costa Rica de MegaHits Discomóvil.",
    },
    {
      "@type": "RadioStation",
      "@id": stationId,
      name: "MegaHitsRadio",
      logo: `${siteUrl}/icons/icon-512.png`,
      image: socialImage,
      alternateName: ["MegaHits Radio Costa Rica", "MegaHits Discomóvil"],
      url: "https://megahitsdiscomovil.com/",
      description:
        "Radio en vivo de Costa Rica asociada a MegaHits Discomóvil.",
      areaServed: {
        "@type": "Country",
        name: "Costa Rica",
      },
    },
    {
      "@type": "BroadcastService",
      name: "MegaHitsRadio",
      broadcastDisplayName: "MegaHitsRadio",
      broadcaster: { "@id": stationId },
      url: `${siteUrl}/`,
      inLanguage: "es-CR",
      areaServed: { "@type": "Country", name: "Costa Rica" },
    },
  ],
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(stationJsonLd) }}
      />
      <Hero />
    </>
  );
}
