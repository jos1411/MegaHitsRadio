import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";

import "./globals.css";

import { SiteShell } from "@/features/site/SiteShell";

// Subsets of the variable fonts (see docs/assets.md). next/font serves them from
// hashed URLs, preloads them and adds a metric-matched Arial fallback.
const inter = localFont({
  src: "../../public/fonts/Inter.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-inter",
  fallback: ["system-ui", "sans-serif"],
});

const spaceGrotesk = localFont({
  src: "../../public/fonts/SpaceGrotesk.woff2",
  weight: "300 700",
  display: "swap",
  variable: "--font-space-grotesk",
  fallback: ["system-ui", "sans-serif"],
});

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
};

export const viewport: Viewport = {
  themeColor: "#000000",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={`dark ${inter.variable} ${spaceGrotesk.variable}`}>
      <head>
        <link rel="manifest" href="/manifest.json" />
        <link rel="icon" type="image/svg+xml" href="/icons/icon.svg" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <SiteShell>{children}</SiteShell>
      </body>
    </html>
  );
}
