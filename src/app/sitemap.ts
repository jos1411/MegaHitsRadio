import type { MetadataRoute } from "next";

const siteUrl = "https://megahitsdiscomovil.com";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: `${siteUrl}/`,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${siteUrl}/programacion`,
      changeFrequency: "weekly",
      priority: 0.7,
    },
  ];
}
