/**
 * Renders the app icon to the PNG sizes the web manifest and Android need.
 * Run once, or again after changing the mark: `npm run icons`.
 */
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import sharp from "sharp";

const YELLOW = "#ffd60a";
const INK = "#0a0a0a";
const BEAM = "M128 112h256v56H280v176h104v56H128v-56h104V168H128z";

/** Rounded tile, for places that show the icon as drawn. */
const tile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="96" fill="${YELLOW}"/>
  <path d="${BEAM}" fill="${INK}"/>
</svg>`;

/** Full bleed with the mark inside the safe zone, for launchers that crop to a shape. */
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${YELLOW}"/>
  <path d="${BEAM}" fill="${INK}" transform="translate(256 256) scale(0.72) translate(-256 -256)"/>
</svg>`;

/** Android adaptive icon foreground: transparent, mark within the inner 66%. */
const foreground = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <path d="${BEAM}" fill="${INK}" transform="translate(256 256) scale(0.56) translate(-256 -256)"/>
</svg>`;

async function render(svg, size, file) {
  await mkdir(dirname(file), { recursive: true });
  await sharp(Buffer.from(svg), { density: 300 }).resize(size, size).png().toFile(file);
  console.log(file);
}

await render(tile, 192, "public/icons/icon-192.png");
await render(tile, 512, "public/icons/icon-512.png");
await render(maskable, 512, "public/icons/icon-maskable-512.png");
await render(maskable, 180, "src/app/apple-icon.png");

/** Legacy round launcher icon (Android 7). */
const round = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <circle cx="256" cy="256" r="256" fill="${YELLOW}"/>
  <path d="${BEAM}" fill="${INK}" transform="translate(256 256) scale(0.66) translate(-256 -256)"/>
</svg>`;

/** Launch screen: the mark centred on the light theme background. */
function splash(width, height) {
  const size = Math.round(Math.min(width, height) * 0.3);
  const x = (width - size) / 2;
  const y = (height - size) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="#ffffff"/>
  <g transform="translate(${x} ${y}) scale(${size / 512})">
    <rect width="512" height="512" rx="96" fill="${YELLOW}"/>
    <path d="${BEAM}" fill="${INK}"/>
  </g>
</svg>`;
}

// Android launcher icons and launch screens, once the native project exists
// (`npx cap add android`). The adaptive icon background colour lives in
// android/app/src/main/res/values/ic_launcher_background.xml.
const res = "android/app/src/main/res";
if (existsSync(res)) {
  const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [name, scale] of Object.entries(densities)) {
    const dir = `${res}/mipmap-${name}`;
    await render(tile, Math.round(48 * scale), `${dir}/ic_launcher.png`);
    await render(round, Math.round(48 * scale), `${dir}/ic_launcher_round.png`);
    await render(foreground, Math.round(108 * scale), `${dir}/ic_launcher_foreground.png`);
  }

  const screens = { mdpi: [320, 480], hdpi: [480, 800], xhdpi: [720, 1280], xxhdpi: [960, 1600], xxxhdpi: [1280, 1920] };
  for (const [name, [short, long]] of Object.entries(screens)) {
    await renderSplash(short, long, `${res}/drawable-port-${name}/splash.png`);
    await renderSplash(long, short, `${res}/drawable-land-${name}/splash.png`);
  }
  await renderSplash(480, 320, `${res}/drawable/splash.png`);
}

async function renderSplash(width, height, file) {
  await mkdir(dirname(file), { recursive: true });
  await sharp(Buffer.from(splash(width, height)), { density: 300 })
    .resize(width, height)
    .png()
    .toFile(file);
  console.log(file);
}
