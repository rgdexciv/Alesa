/**
 * Renders the app icon to the PNG sizes the web manifest and Android need.
 * The source is assets/logo-tile.png: the yellow tile, 1024 px, transparent corners.
 * Run again after replacing that file: `npm run icons`.
 *
 * Each step below is its own sharp pipeline on purpose. sharp runs operations in a
 * fixed internal order, not the order they are chained, so mixing a resize with a
 * channel join or a composite in one pipeline misaligns the layers.
 */
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import sharp from "sharp";

const SOURCE = "assets/logo-tile.png";
/** The tile's own flat colour, sampled from the artwork. */
const YELLOW = "#fdc300";
/** The mark's farthest point from the tile centre, as a fraction of the tile width. */
const MARK_REACH = 0.418;
/** Centre of the tile that holds the whole mark and none of the tile's rim. */
const WINDOW = 0.86;

async function save(pipeline, file) {
  await mkdir(dirname(file), { recursive: true });
  await pipeline.png({ compressionLevel: 9 }).toFile(file);
  console.log(file);
}

/** The tile as drawn, rounded, with transparent corners. */
const tile = (size, file) => save(sharp(SOURCE).resize(size, size), file);

/** The mark on its own: the tile's centre with a feathered edge, as a PNG buffer. */
async function markWindow(size) {
  const source = 1024;
  const side = Math.round(source * WINDOW);
  const offset = Math.round((source - side) / 2);

  const pixels = await sharp(SOURCE)
    .extract({ left: offset, top: offset, width: side, height: side })
    .removeAlpha()
    .raw()
    .toBuffer();
  const feather = await sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}">
        <rect width="${side}" height="${side}" fill="#000"/>
        <rect x="14" y="14" width="${side - 28}" height="${side - 28}" rx="110" fill="#fff"/>
      </svg>`,
    ),
  )
    .blur(6)
    .extractChannel(0)
    .raw()
    .toBuffer();

  const rgba = Buffer.alloc(side * side * 4);
  for (let i = 0; i < side * side; i++) {
    rgba[i * 4] = pixels[i * 3];
    rgba[i * 4 + 1] = pixels[i * 3 + 1];
    rgba[i * 4 + 2] = pixels[i * 3 + 2];
    rgba[i * 4 + 3] = feather[i];
  }
  return sharp(rgba, { raw: { width: side, height: side, channels: 4 } })
    .resize(size, size)
    .png()
    .toBuffer();
}

/**
 * Full-bleed square for launchers that crop icons to their own shape: the mark on
 * the tile colour, edge to edge. `reach` is how far the mark may extend from the
 * centre, as a fraction of the icon width, so it stays inside the launcher's safe zone.
 */
async function fullBleed(size, reach = MARK_REACH) {
  const scale = Math.min(1, reach / MARK_REACH);
  const side = Math.round(size * WINDOW * scale);
  const offset = Math.round((size - side) / 2);
  return sharp({ create: { width: size, height: size, channels: 3, background: YELLOW } })
    .composite([{ input: await markWindow(side), left: offset, top: offset }])
    .png()
    .toBuffer();
}

async function round(size, file) {
  const circle = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/></svg>`,
  );
  await save(
    sharp(await fullBleed(size, 0.38)).composite([{ input: circle, blend: "dest-in" }]),
    file,
  );
}

/** Launch screen: the tile centred on the light theme background. */
async function splash(width, height, file) {
  const size = Math.round(Math.min(width, height) * 0.3);
  const mark = await sharp(SOURCE).resize(size, size).png().toBuffer();
  await save(
    sharp({ create: { width, height, channels: 3, background: "#ffffff" } }).composite([
      { input: mark, left: Math.round((width - size) / 2), top: Math.round((height - size) / 2) },
    ]),
    file,
  );
}

// Web: favicon, manifest icons, home-screen icons.
await tile(256, "src/app/icon.png");
await tile(192, "public/icons/icon-192.png");
await tile(512, "public/icons/icon-512.png");
// Maskable icons are cropped to a circle 80% wide; iOS rounds the corners itself.
await save(sharp(await fullBleed(512, 0.38)), "public/icons/icon-maskable-512.png");
await save(sharp(await fullBleed(180)), "src/app/apple-icon.png");

// Android launcher icons and launch screens, once the native project exists
// (`npx cap add android`). The adaptive icon background colour lives in
// android/app/src/main/res/values/ic_launcher_background.xml and should match YELLOW.
const res = "android/app/src/main/res";
if (existsSync(res)) {
  const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [name, scale] of Object.entries(densities)) {
    const dir = `${res}/mipmap-${name}`;
    await tile(Math.round(48 * scale), `${dir}/ic_launcher.png`);
    await round(Math.round(48 * scale), `${dir}/ic_launcher_round.png`);
    // Adaptive foreground: 108 dp canvas, of which only a 66 dp circle is always visible.
    await save(
      sharp(await fullBleed(Math.round(108 * scale), 0.3)),
      `${dir}/ic_launcher_foreground.png`,
    );
  }

  const screens = {
    mdpi: [320, 480],
    hdpi: [480, 800],
    xhdpi: [720, 1280],
    xxhdpi: [960, 1600],
    xxxhdpi: [1280, 1920],
  };
  for (const [name, [short, long]] of Object.entries(screens)) {
    await splash(short, long, `${res}/drawable-port-${name}/splash.png`);
    await splash(long, short, `${res}/drawable-land-${name}/splash.png`);
  }
  await splash(480, 320, `${res}/drawable/splash.png`);
}
