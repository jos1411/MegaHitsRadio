import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

import { SiteShell } from "@/features/site/SiteShell";

export const metadata: Metadata = {
  title: {
    default: "MegaHitsRadio — Radio en vivo",
    template: "%s — MegaHitsRadio",
  },
  description: "Escuchá MegaHitsRadio en directo y conocé qué está sonando.",
  openGraph: {
    images: ["/icons/megahits-social.png"],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/icons/megahits-social.png"],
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
