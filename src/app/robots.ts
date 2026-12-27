import type { MetadataRoute } from "next";

// Cloudflare's managed robots.txt adds its content signals on top of this file.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: "https://megahitsdiscomovil.com/sitemap.xml",
  };
}
