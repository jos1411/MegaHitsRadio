import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

import { SiteShell } from "@/features/site/SiteShell";

const siteUrl = "https://megahitsdiscomovil.com";
const socialImage = `${siteUrl}/icons/megahits-social.png`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "MegaHitsRadio — Radio en vivo en Costa Rica",
    template: "%s",
  },
  description:
    "Escuchá MegaHitsRadio, radio en vivo en Costa Rica, y descubrí la programación de MegaHits Discomóvil.",
  twitter: {
    card: "summary_large_image",
    images: [socialImage],
  },
  themeColor: "#000000",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className="dark">
      <head>
        <link rel="manifest" href="/manifest.json" />
        <link rel="icon" type="image/svg+xml" href="/icons/icon.svg" />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <SiteShell>{children}</SiteShell>
      </body>
    </html>
  );
}
