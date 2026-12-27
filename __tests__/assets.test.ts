// @vitest-environment node
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "..");
const publicFile = (file: string) => path.join(root, "public", file);
const size = (file: string) => statSync(publicFile(file)).size;

/** Luminance of every pixel of an 8-bit (or indexed), non-interlaced PNG. */
function readPng(data: Buffer) {
  const width = data.readUInt32BE(16);
  const height = data.readUInt32BE(20);
  const depth = data[24];
  const colorType = data[25];
  const idat: Buffer[] = [];
  let palette: Buffer = Buffer.alloc(0);
  for (let at = 8; at < data.length; at += data.readUInt32BE(at) + 12) {
    const type = data.toString("ascii", at + 4, at + 8);
    const body = data.subarray(at + 8, at + 8 + data.readUInt32BE(at));
    if (type === "IDAT") idat.push(body);
    if (type === "PLTE") palette = body;
  }
  const channels = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as Record<number, number>)[colorType];
  const stride = Math.ceil((width * channels * depth) / 8);
  const step = Math.max(1, (channels * depth) / 8);
  const raw = inflateSync(Buffer.concat(idat));
  const rows = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const a = x >= step ? rows[y * stride + x - step] : 0;
      const b = y ? rows[(y - 1) * stride + x] : 0;
      const c = y && x >= step ? rows[(y - 1) * stride + x - step] : 0;
      const p = a + b - c;
      const paeth = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c;
      const predicted = [0, a, b, (a + b) >> 1, paeth][filter];
      rows[y * stride + x] = (raw[y * (stride + 1) + 1 + x] + predicted) & 255;
    }
  }
  const luminance = (x: number, y: number) => {
    if (depth < 8) {
      const bits = x * depth;
      const value = (rows[y * stride + (bits >> 3)] >> (8 - depth - (bits % 8))) & ((1 << depth) - 1);
      return colorType === 3 ? palette[value * 3] : (value * 255) / ((1 << depth) - 1);
    }
    const value = rows[y * stride + x * channels];
    return colorType === 3 ? palette[value * 3] : value;
  };
  return { width, height, luminance };
}

/** The maskable icon must keep the whole mark, centred, inside the 80% safe circle. */
function expectSafeZone(png: Buffer) {
  const { width, height, luminance } = readPng(png);
  expect([width, height]).toEqual([512, 512]);
  let left = width, right = 0, top = height, bottom = 0, farthest = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (luminance(x, y) < 64) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      farthest = Math.max(farthest, Math.hypot(x + 0.5 - 256, y + 0.5 - 256));
    }
  }
  expect(farthest).toBeLessThanOrEqual(0.4 * 512);
  expect(farthest).toBeGreaterThan(0.33 * 512);
  expect(Math.abs((left + right + 1) / 2 - 256)).toBeLessThanOrEqual(3);
  expect(Math.abs((top + bottom + 1) / 2 - 256)).toBeLessThanOrEqual(3);
  expect(luminance(0, 0)).toBeLessThan(8);
}

describe("static asset weight", () => {
  it.each([
    ["fonts/Inter.woff2", 100_000],
    ["fonts/SpaceGrotesk.woff2", 32_000],
    ["icons/icon.svg", 8_000],
    ["icons/megahits-logo.webp", 30_000],
    ["icons/icon-192.png", 10_000],
    ["icons/icon-512.png", 40_000],
    ["icons/icon-maskable-512.png", 40_000],
    ["icons/megahits-social.png", 80_000],
  ])("keeps %s light", (file, budget) => {
    expect(size(file)).toBeLessThanOrEqual(budget);
  });

  it("ships the font licences next to the fonts", () => {
    expect(size("fonts/Inter-OFL.txt")).toBeGreaterThan(0);
    expect(size("fonts/SpaceGrotesk-OFL.txt")).toBeGreaterThan(0);
  });

  it("keeps every manifest icon at its declared size", () => {
    const manifest = JSON.parse(readFileSync(publicFile("manifest.json"), "utf8"));
    for (const icon of manifest.icons) {
      const { width, height } = readPng(readFileSync(publicFile(icon.src)));
      expect(`${width}x${height}`).toBe(icon.sizes);
    }
  });

  it("centres the maskable icon inside the safe zone", () => {
    expectSafeZone(readFileSync(publicFile("icons/icon-maskable-512.png")));
  });

  it("generates the icons from the official art without overwriting it", () => {
    const scratch = mkdtempSync(path.join(tmpdir(), "icons-"));
    try {
      const icons = path.join(scratch, "public/icons");
      mkdirSync(icons, { recursive: true });
      const official = readFileSync(publicFile("icons/icon-512.png"));
      copyFileSync(publicFile("icons/icon-512.png"), path.join(icons, "icon-512.png"));
      execFileSync(process.execPath, [path.join(root, "scripts/generate-icons.mjs")], { cwd: scratch });

      expect(readFileSync(path.join(icons, "icon-512.png")).equals(official)).toBe(true);
      expectSafeZone(readFileSync(path.join(icons, "icon-maskable-512.png")));
      const small = readPng(readFileSync(path.join(icons, "icon-192.png")));
      const art = readPng(official);
      let difference = 0;
      for (let y = 0; y < 192; y++) {
        for (let x = 0; x < 192; x++) {
          difference += Math.abs(small.luminance(x, y) - art.luminance(Math.floor((x * 8) / 3 + 1), Math.floor((y * 8) / 3 + 1)));
        }
      }
      expect(difference / (192 * 192)).toBeLessThan(12);
      expect(statSync(path.join(icons, "icon.svg")).size).toBeLessThanOrEqual(8_000);
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  }, 30_000);
});

/** Cloudflare static assets `_headers`: a URL pattern followed by indented headers. */
function headerRules() {
  const rules: Record<string, Record<string, string>> = {};
  let current = "";
  for (const line of readFileSync(publicFile("_headers"), "utf8").split("\n")) {
    if (!line.trim() || line.startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      current = line.trim();
      rules[current] = {};
      continue;
    }
    const [name, ...value] = line.trim().split(":");
    rules[current][name] = value.join(":").trim();
  }
  return rules;
}

/** Every header the rules matching `url` set on it. */
function headersFor(url: string) {
  const entries = Object.entries(headerRules())
    .filter(([pattern]) => new RegExp(`^${pattern.split("*").map((part) => part.replace(/[.]/g, "\\.")).join(".*")}$`).test(url))
    .flatMap(([, headers]) => Object.entries(headers));
  // Cloudflare joins repeated values, so matching rules must not set the same header.
  const names = entries.map(([name]) => name.toLowerCase());
  expect(new Set(names).size).toBe(names.length);
  return Object.fromEntries(entries);
}

const cacheControl = (url: string) => headersFor(url)["Cache-Control"];

describe("asset cache headers", () => {
  it("caches hashed build output as immutable", () => {
    expect(cacheControl("/_next/static/chunks/main-abc.js")).toBe("public, max-age=31536000, immutable");
    expect(cacheControl("/_next/static/media/inter-abc.woff2")).toBe("public, max-age=31536000, immutable");
  });

  it.each(["/fonts/Inter.woff2", "/icons/icon.svg", "/icons/icon-192.png", "/icons/megahits-logo.webp"])(
    "caches %s for a long time without marking it immutable",
    (url) => {
      expect(cacheControl(url)).toBe("public, max-age=604800, stale-while-revalidate=2592000");
    },
  );

  it.each(["/_next/static/chunks/main-abc.js", "/fonts/Inter.woff2", "/icons/icon.svg", "/sw.js", "/manifest.json", "/_next/static/css/a.css"])(
    "sends the security headers on the static file %s, which bypasses the Worker",
    (url) => {
      expect(headersFor(url)).toMatchObject({
        "X-Content-Type-Options": "nosniff",
        "Strict-Transport-Security": "max-age=2592000",
      });
    },
  );

  it.each(["/sw.js", "/manifest.json"])("keeps %s revalidated", (url) => {
    expect(cacheControl(url)).toBe("public, max-age=0, must-revalidate");
  });
});
