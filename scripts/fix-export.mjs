/**
 * Repairs the static export when it was built on Windows.
 *
 * Next.js names each route's prefetch payload by joining its segment path with
 * dots: `concrete/mix/__next.concrete.mix.__PAGE__.txt`. The export step builds
 * that name with a forward-slash replace, which misses Windows backslashes, so
 * on Windows the file lands in nested folders instead:
 * `concrete/mix/__next.concrete/mix/__PAGE__.txt`.
 *
 * The client then gets a 404 for the name it asks for and falls back to a full
 * page load on every navigation. Inside the APK that is slow and loses state.
 * This script moves each nested file to the dotted name the client requests.
 * On macOS and Linux there is nothing nested, and it does nothing.
 */
import { readdir, rename, rm } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const OUT = "out";
let moved = 0;

async function filesUnder(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = join(dir, entry.name);
      return entry.isDirectory() ? filesUnder(path) : [path];
    }),
  );
  return nested.flat();
}

async function visit(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const path = join(dir, entry.name);

    if (entry.name.startsWith("__next.")) {
      for (const file of await filesUnder(path)) {
        const dotted = relative(dir, file).split(sep).join(".");
        await rename(file, join(dir, dotted));
        moved++;
      }
      await rm(path, { recursive: true });
    } else if (entry.name !== "_next") {
      await visit(path);
    }
  }
}

await visit(OUT);
console.log(
  moved > 0
    ? `fix-export: renamed ${moved} prefetch files to their dotted names`
    : "fix-export: nothing to fix",
);
