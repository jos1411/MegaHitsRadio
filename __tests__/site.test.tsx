import { describe, expect, it, vi } from "vitest";

import ContactoPage from "@/app/contacto/page";
import GaleriaPage from "@/app/galeria/page";
import ServiciosPage from "@/app/servicios/page";
import { site } from "@/content/site";

vi.mock("next/font/local", () => ({ default: () => ({ variable: "" }) }));

describe("content/site", () => {
  it("publishes no placeholder contact data", () => {
    expect(JSON.stringify(site)).not.toMatch(/50600000000|contacto@lment\.com|\.com\/@?lment\b|\/gallery\//);
  });
});

describe("retired commercial pages", () => {
  it.each([
    ["/contacto", ContactoPage],
    ["/galeria", GaleriaPage],
    ["/servicios", ServiciosPage],
  ])("redirects %s permanently to the listener home", (_path, Page) => {
    expect(() => Page()).toThrowError(
      expect.objectContaining({ digest: expect.stringMatching(/^NEXT_REDIRECT;replace;\/;308;/) }),
    );
  });
});

describe("viewport", () => {
  it("covers the safe areas with the black theme colour", async () => {
    const { metadata, viewport } = await import("@/app/layout");
    expect(viewport).toMatchObject({ themeColor: "#000000", viewportFit: "cover" });
    expect(metadata).not.toHaveProperty("themeColor");
  });
});
