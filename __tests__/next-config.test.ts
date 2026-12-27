import { describe, expect, it, vi } from "vitest";

const serwist = vi.hoisted(() => ({ options: undefined as Record<string, unknown> | undefined }));

vi.mock("@serwist/next", () => ({
  default: (options: Record<string, unknown>) => {
    serwist.options = options;
    return (config: unknown) => config;
  },
}));

describe("next.config", () => {
  it("never reloads the page when connectivity returns", async () => {
    await import("../next.config.mjs");
    expect(serwist.options?.reloadOnOnline).toBe(false);
  });

  it("keeps the service worker sources and strict mode", async () => {
    const { default: config } = await import("../next.config.mjs");
    expect(serwist.options).toMatchObject({ swSrc: "src/app/sw.ts", swDest: "public/sw.js" });
    expect(config).toMatchObject({ reactStrictMode: true });
  });
});
