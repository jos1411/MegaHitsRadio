// Derives the smaller icons from the official art in public/icons/icon-512.png.
// Never redraws the logo and never overwrites that source file.
// Run from the repository root: node scripts/generate-icons.mjs
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp"; // installed with Next.js

const SOURCE = "public/icons/icon-512.png";
const PNG = { palette: true, colours: 16, dither: 0, compressionLevel: 9, effort: 10 };

const source = readFileSync(SOURCE);
const resize = (size) => sharp(source).resize(size, size).png(PNG).toBuffer();

/** Centres the mark so its farthest pixel stays inside the maskable safe zone. */
async function maskable(size) {
  const { data, info } = await sharp(source).trim({ background: "#000000", threshold: 32 }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  let radius = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * channels] >= 32) {
        radius = Math.max(radius, Math.hypot(x + 0.5 - width / 2, y + 0.5 - height / 2));
      }
    }
  }
  // The safe zone is a circle of radius 40%; 38% leaves room for antialiasing.
  const scale = (size * 0.38) / radius;
  const mark = await sharp(data, { raw: { width, height, channels } })
    .resize(Math.round(width * scale), Math.round(height * scale))
    .png()
    .toBuffer();
  return sharp({ create: { width: size, height: size, channels: 3, background: "#000000" } })
    .composite([{ input: mark, gravity: "centre" }])
    .png(PNG)
    .toBuffer();
}

writeFileSync("public/icons/icon-192.png", await resize(192));
writeFileSync("public/icons/apple-touch-icon.png", await resize(180));
writeFileSync("public/icons/icon-maskable-512.png", await maskable(512));
// Favicon and 32 px header mark: 128 px covers high-density screens.
writeFileSync(
  "public/icons/icon.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><image width="512" height="512" href="data:image/png;base64,${(await resize(128)).toString("base64")}"/></svg>\n`,
);

console.log("Generated apple-touch-icon.png, icon-192.png, icon-maskable-512.png and icon.svg in public/icons");
