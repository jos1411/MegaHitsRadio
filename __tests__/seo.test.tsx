import { describe, expect, it, vi } from "vitest";
import { metadata as rootMetadata } from "@/app/layout";
import { metadata as homeMetadata } from "@/app/page";
import { metadata as scheduleMetadata } from "@/app/programacion/page";
import { metadata as offlineMetadata } from "@/app/offline/page";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";
import HomePage from "@/app/page";
import RootLayout from "@/app/layout";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { isValidElement, type ReactElement, type ReactNode } from "react";

vi.mock("next/font/local", () => ({ default: () => ({ variable: "" }) }));

describe("brand SEO metadata", () => {
  it("uses production metadata defaults without a shared canonical", () => {
    expect(rootMetadata.metadataBase?.toString()).toBe("https://megahitsdiscomovil.com/");
    expect(rootMetadata.alternates?.canonical).toBeUndefined();
    expect(rootMetadata.openGraph).toBeUndefined();
    expect(rootMetadata.twitter?.images).toContain("https://megahitsdiscomovil.com/icons/megahits-social.png");
  });

  it("defines complete page-level social metadata with route-specific URLs", () => {
    expect(homeMetadata.title).toBe("MegaHitsRadio — Radio en vivo en Costa Rica");
    expect(homeMetadata.openGraph).toMatchObject({
      type: "website",
      locale: "es_CR",
      siteName: "MegaHitsRadio",
      url: "https://megahitsdiscomovil.com/",
      images: ["https://megahitsdiscomovil.com/icons/megahits-social.png"],
    });
    expect(homeMetadata.twitter).toMatchObject({
      card: "summary_large_image",
      title: "MegaHitsRadio — Radio en vivo en Costa Rica",
      images: ["https://megahitsdiscomovil.com/icons/megahits-social.png"],
    });
    expect(scheduleMetadata.openGraph).toMatchObject({
      type: "website",
      locale: "es_CR",
      siteName: "MegaHitsRadio",
      url: "https://megahitsdiscomovil.com/programacion",
      images: ["https://megahitsdiscomovil.com/icons/megahits-social.png"],
    });
    expect(scheduleMetadata.twitter).toMatchObject({
      card: "summary_large_image",
      title: "Programación de MegaHits Radio Costa Rica",
      images: ["https://megahitsdiscomovil.com/icons/megahits-social.png"],
    });
  });

  it("sets canonical, descriptive metadata, and brand identity for public pages", () => {
    expect(homeMetadata.alternates?.canonical).toBe("/");
    expect(homeMetadata.title).toContain("MegaHitsRadio");
    expect(homeMetadata.description).toContain("Costa Rica");
    expect(scheduleMetadata.alternates?.canonical).toBe("/programacion");
    expect(scheduleMetadata.description).toContain("MegaHitsRadio");
    expect(offlineMetadata.robots).toEqual({ index: false, follow: false });
    expect(offlineMetadata.title).toEqual({ absolute: "Sin conexión — MegaHitsRadio" });
  });

  it("publishes the public routes in the sitemap", () => {
    expect(sitemap().map(({ url }) => url)).toEqual([
      "https://megahitsdiscomovil.com/",
      "https://megahitsdiscomovil.com/programacion",
    ]);
  });

  it("describes the station and its broadcast in JSON-LD", () => {
    const [script] = (HomePage().props as { children: ReactElement<{ dangerouslySetInnerHTML: { __html: string } }>[] }).children;
    const graph = JSON.parse(script.props.dangerouslySetInnerHTML.__html)["@graph"];
    const station = graph.find((node: { "@type": string }) => node["@type"] === "RadioStation");
    expect(station.logo).toBe("https://megahitsdiscomovil.com/icons/icon-512.png");
    expect(station.image).toBe("https://megahitsdiscomovil.com/icons/megahits-social.png");
    expect(graph.find((node: { "@type": string }) => node["@type"] === "BroadcastService"))
      .toMatchObject({ name: "MegaHitsRadio", broadcaster: { "@id": station["@id"] } });
  });

  it("allows crawling and points to the sitemap", () => {
    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/" },
      sitemap: "https://megahitsdiscomovil.com/sitemap.xml",
    });
  });

  it("links a 180 px apple-touch-icon built from the official art", () => {
    const links: unknown[] = [];
    const walk = (node: ReactNode): void => {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!isValidElement<{ rel?: string; href?: string; children?: ReactNode }>(node)) return;
      if (node.props.rel === "apple-touch-icon") links.push(node.props.href);
      walk(node.props.children);
    };
    walk(RootLayout({ children: null }));
    expect(links).toEqual(["/icons/apple-touch-icon.png"]);
    const file = path.resolve(__dirname, "../public/icons/apple-touch-icon.png");
    expect(existsSync(file)).toBe(true);
    const png = readFileSync(file);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([180, 180]);
  });
});
