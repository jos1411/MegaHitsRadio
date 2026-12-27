// @vitest-environment node
import { getPathMatch } from "next/dist/shared/lib/router/utils/path-match";
import { describe, expect, it, vi } from "vitest";
import nextConfig from "../next.config.mjs";

vi.mock("@serwist/next", () => ({ default: () => (config: unknown) => config }));

type Rule = { source: string; headers: { key: string; value: string }[] };

/** The headers Next.js sets for a path: every matching rule applies and the last one wins. */
async function headersFor(path: string) {
  const { headers } = nextConfig as { headers?: () => Promise<Rule[]> };
  const result: Record<string, string> = {};
  for (const rule of (await headers?.()) ?? []) {
    if (!getPathMatch(rule.source)(path)) continue;
    for (const { key, value } of rule.headers) result[key.toLowerCase()] = value;
  }
  return result;
}

const pages = ["/", "/programacion", "/servicios", "/galeria", "/contacto", "/offline", "/no-such-page"];
const apiRoutes = ["/api/stream", "/api/art", "/api/now-playing", "/api/schedule"];

describe("security headers", () => {
  it.each([...pages, ...apiRoutes])("sends exactly the conservative set on %s", async (path) => {
    expect(await headersFor(path)).toEqual({
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
      "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=()",
      "x-frame-options": "SAMEORIGIN",
      "content-security-policy":
        "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'",
      "strict-transport-security": "max-age=2592000",
    });
  });

  it("does not restrict what loads, so audio, artwork, now-playing and analytics keep working", async () => {
    const csp = (await headersFor("/"))["content-security-policy"];
    expect(csp).toBeDefined();
    expect(csp).not.toMatch(/(default|script|style|connect|media|img|font|worker|manifest)-src/);
  });

  it("leaves the playback features of the browser allowed", async () => {
    const policy = (await headersFor("/"))["permissions-policy"];
    expect(policy).toBeDefined();
    expect(policy).not.toMatch(/autoplay|screen-wake-lock|web-share|encrypted-media/);
  });

  it("commits to HTTPS for 30 days, for this host only", async () => {
    const hsts = (await headersFor("/"))["strict-transport-security"];
    expect(hsts).toBe(`max-age=${30 * 24 * 60 * 60}`);
  });
});
