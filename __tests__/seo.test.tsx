import { describe, expect, it, vi } from "vitest";
import { metadata as rootMetadata } from "@/app/layout";
import { metadata as homeMetadata } from "@/app/page";
import { metadata as scheduleMetadata } from "@/app/programacion/page";
import { metadata as offlineMetadata } from "@/app/offline/page";
import sitemap from "@/app/sitemap";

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
});
